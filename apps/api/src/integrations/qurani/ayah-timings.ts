/**
 * Where each ayah starts and ends in a whole-surah recording, so a listener sees the ayah being
 * recited. Qurani.ai publishes no timestamps, so the recording is aligned against our verified
 * words with the same aligner Auto Sync uses (snaps ayah boundaries to real pauses), once per
 * reciter and surah, then cached (memory + MySQL content_cache).
 *
 * Reciters with per-ayah files do not need this: they are played ayah by ayah (exact).
 */
import fs from 'node:fs';
import path from 'node:path';
import type mysql from 'mysql2/promise';
import type { DiscoverAyahTimings, DiscoverWordTimings } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { probeMediaDurationMs } from '../../lib/audio-probe.js';
import { PER_AYAH_AUDIO } from './audio-catalog.js';
import { findPauses, frameLevels, segmentByPausesScored, speechSpan, type Pause } from './pause-segmenter.js';
import { fitWordsToSegmentBounds, requestAlignment } from '../../modules/alignment/local-aligner.js';
import { LOCAL_STORAGE_ROOT, resolveLocalObjectPath } from '../../providers/object-storage/r2.js';
import { MysqlContentCache } from './content-cache.store.js';
import { ALLOWED_MEDIA_HOSTS } from './qurani.schemas.js';
import { DiscoverInputError, getAudioManifest, listReciters } from './qurani.service.js';

/** Our own verified full-Quran recording (served by GET /quran/surahs/:n/audio). */
export const LIBRARY_RECITER = 'library';
const VERSION = 'v4';
/** Word timings: v6 times a separate Bismillah on its own and leaves an unrecited one untimed. */
const WORD_VERSION = 'v8';
const TTL_MS = 180 * 24 * 3600 * 1000;
/** Longer recordings are timed by ayah length only (decoding is ~4 s per 15 min of audio). */
const MAX_ALIGN_MS = 180 * 60 * 1000;

const memory = new Map<string, DiscoverAyahTimings>();
const inflight = new Map<string, Promise<DiscoverAyahTimings>>();
const persistent = new MysqlContentCache('ayah-timings');

/** Ayah bounds from word timings: each ayah runs from its first word to the next ayah's first word. */
export function ayahBoundsFromWords(
  words: Array<{ ayah: number; startMs: number; endMs: number }>,
  durationMs: number,
): DiscoverAyahTimings['ayahs'] {
  const firstStart = new Map<number, number>();
  for (const w of words) if (!firstStart.has(w.ayah)) firstStart.set(w.ayah, w.startMs);
  const ayahs = [...firstStart.keys()].sort((a, b) => a - b);
  return ayahs.map((ayah, i) => ({
    ayah,
    startMs: i === 0 ? 0 : firstStart.get(ayah)!,
    endMs: i === ayahs.length - 1 ? durationMs : firstStart.get(ayahs[i + 1])!,
  }));
}

/** Ayah bounds proportional to letter count (fallback when the audio cannot be analysed). */
export function ayahBoundsByLength(lengths: Array<{ ayah: number; letters: number }>, durationMs: number): DiscoverAyahTimings['ayahs'] {
  const total = lengths.reduce((a, b) => a + Math.max(1, b.letters), 0);
  let cursor = 0;
  return lengths.map((l, i) => {
    const startMs = Math.round((cursor / total) * durationMs);
    cursor += Math.max(1, l.letters);
    return { ayah: l.ayah, startMs, endMs: i === lengths.length - 1 ? durationMs : Math.round((cursor / total) * durationMs) };
  });
}

async function canonicalWords(pool: mysql.Pool, surah: number) {
  const [eds] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id FROM quran_editions WHERE is_approved = TRUE AND is_active = TRUE ORDER BY is_demo_sample ASC, name ASC LIMIT 1`,
  );
  if (eds.length === 0) return { editionId: null, words: [] as mysql.RowDataPacket[] };
  const editionId = String(eds[0].id);
  const [words] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT qw.id, qw.token_canonical, qa.ayah_number
     FROM quran_ayahs qa INNER JOIN quran_words qw ON qw.ayah_id = qa.id
     WHERE qa.edition_id = ? AND qa.surah_number = ?
     ORDER BY qa.ayah_number ASC, qw.word_position ASC`,
    [editionId, surah],
  );
  return { editionId, words };
}

let basmalaLetterCount: number | null = null;
/** Length of the Bismillah (Al-Fatihah 1:1) measured like the ayah lengths (our verified tokens). */
async function basmalaLetters(pool: mysql.Pool): Promise<number> {
  if (basmalaLetterCount !== null) return basmalaLetterCount;
  const { words } = await canonicalWords(pool, 1);
  const n = words.filter((w) => Number(w.ayah_number) === 1).reduce((a, w) => a + String(w.token_canonical).length, 0);
  basmalaLetterCount = n > 0 ? n : 38;
  return basmalaLetterCount;
}

async function audioSource(reciter: string, surah: number): Promise<string> {
  if (reciter === LIBRARY_RECITER) {
    const fileName = `${String(surah).padStart(3, '0')}.mp3`;
    const candidates = [
      resolveLocalObjectPath(`quran/full-quran/${fileName}`),
      path.resolve(LOCAL_STORAGE_ROOT, '../../.doc/quran/full-quran', fileName),
    ];
    const found = candidates.find((p) => fs.existsSync(p));
    if (!found) throw new DiscoverInputError('AUDIO_NOT_FOUND', `The library has no recording of Surah ${surah}.`);
    return found;
  }
  const { reciters } = await listReciters();
  const info = reciters.find((r) => r.identifier === reciter);
  if (!info || !info.isQuranRecitation) {
    throw new DiscoverInputError('RECITER_NOT_FOUND', 'This reciter is not available. Please choose another.');
  }
  const manifest = await getAudioManifest(reciter, surah, 1, SURAHS_114[surah - 1].ayahs);
  const url = manifest.surahAudioUrl;
  if (!url || !ALLOWED_MEDIA_HOSTS.has(new URL(url).hostname)) {
    throw new DiscoverInputError('AUDIO_NOT_FOUND', `${info.englishName} has no recording of Surah ${surah}.`);
  }
  return url;
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const k = next++;
        out[k] = await fn(items[k]);
      }
    }),
  );
  return out;
}

/** Exact bounds from a per-ayah reciter's own ayah files (the surah file is those files joined). */
async function boundsFromAyahFiles(reciter: string, surah: number, count: number, durationMs: number) {
  const manifest = await getAudioManifest(reciter, surah, 1, count);
  if (manifest.tracks.length !== count) return null;
  const durs = await mapLimit(manifest.tracks, 8, (t) => probeMediaDurationMs(t.url).catch(() => null));
  if (durs.some((d) => !d)) return null;
  const sum = durs.reduce<number>((a, b) => a + (b ?? 0), 0);
  // Only when the surah file really is the ayah files joined (allow small encoder padding).
  if (Math.abs(sum - durationMs) > Math.max(1500, durationMs * 0.01)) return null;
  let cursor = 0;
  return durs.map((d, k) => {
    const startMs = Math.round((cursor / sum) * durationMs);
    cursor += d ?? 0;
    return { ayah: k + 1, startMs, endMs: k === count - 1 ? durationMs : Math.round((cursor / sum) * durationMs) };
  });
}

async function compute(reciter: string, surah: number): Promise<DiscoverAyahTimings> {
  const source = await audioSource(reciter, surah);
  const durationMs = await probeMediaDurationMs(source);
  if (!durationMs) throw new DiscoverInputError('AUDIO_UNREADABLE', 'The recording could not be read right now. Please try again.');
  const count = SURAHS_114[surah - 1].ayahs;
  const base = { reciter, surahNumber: surah, durationMs };

  if (reciter !== LIBRARY_RECITER && PER_AYAH_AUDIO.has(reciter)) {
    const exact = await boundsFromAyahFiles(reciter, surah, count, durationMs).catch(() => null);
    if (exact) return { ...base, method: 'exact', ayahs: exact };
  }

  const pool = getMysqlPool();
  const { words } = pool ? await canonicalWords(pool, surah) : { words: [] as mysql.RowDataPacket[] };
  const letterMap = new Map<number, number>();
  for (const w of words) letterMap.set(Number(w.ayah_number), (letterMap.get(Number(w.ayah_number)) ?? 0) + String(w.token_canonical).length);
  const letters = Array.from({ length: count }, (_, k) => letterMap.get(k + 1) ?? 20);
  const byLength = () => ayahBoundsByLength(letters.map((l, k) => ({ ayah: k + 1, letters: l })), durationMs);

  if (durationMs > MAX_ALIGN_MS) return { ...base, method: 'estimated', ayahs: byLength() };
  try {
    const levels = await frameLevels(source);
    const span = speechSpan(levels);
    const split = (pauses: Pause[], parts: number[]) => segmentByPausesScored(pauses, parts, durationMs, span.startMs, span.endMs);
    const best = (parts: number[]) => split(findPauses(levels), parts) ?? split(findPauses(levels, 100), parts);
    const plain = best(letters);
    // Most whole-surah recordings (not Al-Fatihah, where it is Ayah 1, nor At-Tawbah) open with
    // the Bismillah. Try both readings and keep the one that fits the pauses better.
    let withBasmala: ReturnType<typeof best> = null;
    if (surah !== 1 && surah !== 9 && pool) {
      const basmala = await basmalaLetters(pool);
      withBasmala = best([basmala, ...letters]);
    }
    const perSegment = (r: NonNullable<typeof plain>, parts: number) => r.score / parts;
    if (withBasmala && (!plain || perSegment(withBasmala, count + 1) > perSegment(plain, count))) {
      const [intro, ...rest] = withBasmala.segs;
      return {
        ...base,
        method: 'aligned',
        bismillah: { startMs: intro.startMs, endMs: rest[0].startMs },
        ayahs: rest.map((x, k) => ({ ayah: k + 1, ...x })),
      };
    }
    if (!plain) throw new Error('not enough pauses');
    return { ...base, method: 'aligned', ayahs: plain.segs.map((x, k) => ({ ayah: k + 1, ...x })) };
  } catch (err) {
    console.warn(`[ayah-timings] ${reciter} ${surah}: ${(err as Error).message}; timing by ayah length`);
    return { ...base, method: 'estimated', ayahs: byLength() };
  }
}

export async function getAyahTimings(reciter: string, surah: number): Promise<DiscoverAyahTimings> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) throw new DiscoverInputError('INVALID_SURAH', 'Surah must be 1–114.');
  if (!/^[\w.-]{1,96}$/.test(reciter)) throw new DiscoverInputError('INVALID_RECITER', 'Invalid reciter.');
  const key = `${VERSION}:${reciter}:${surah}`;
  const hit = memory.get(key);
  if (hit) return hit;
  const pending = inflight.get(key);
  if (pending) return pending;

  const job = (async () => {
    const stored = await persistent.get(key).catch(() => null);
    if (stored && stored.expiresAt > Date.now()) {
      const value = stored.value as DiscoverAyahTimings;
      memory.set(key, value);
      return value;
    }
    const value = await compute(reciter, surah);
    if (value.method !== 'estimated') memory.set(key, value);
    // Estimates are retried later (the aligner may be available next time); alignments are kept.
    const ttl = value.method !== 'estimated' ? TTL_MS : 6 * 3600 * 1000;
    await persistent.set(key, value, JSON.stringify(value), ttl, Date.now()).catch(() => undefined);
    return value;
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}

// ---------------------------------------------------------------------------
// Word timings: our verified words placed inside each ayah's bounds by the same aligner Auto Sync
// uses (words never cross their ayah). Used for word-by-word highlighting while listening.
// ---------------------------------------------------------------------------

const wordMemory = new Map<string, DiscoverWordTimings>();
const wordInflight = new Map<string, Promise<DiscoverWordTimings>>();
const wordPersistent = new MysqlContentCache('word-timings');

type AyahWordRow = { ayah_number: unknown; token_canonical: unknown };

/** Surahs opening with the disjoined letters (long madd): Ayah 1's length says little about the Bismillah. */
const MUQATTAAT_SURAHS = new Set([2, 3, 7, 10, 11, 12, 13, 14, 15, 19, 20, 26, 27, 28, 29, 30, 31, 32, 36, 38, 40, 41, 42, 43, 44, 45, 46, 50, 68]);
/** Plain-opening surahs used to learn whether a reciter's recordings include the Bismillah. */
const BASMALA_REFERENCE_SURAHS = [67, 112, 108];
const reciterBasmala = new Map<string, Promise<boolean>>();

/** Does this reciter's recording recite the Bismillah before Ayah 1? Majority over reference surahs. */
function reciterRecitesBasmala(reciter: string, pool: mysql.Pool, basmalaWords: number): Promise<boolean> {
  let p = reciterBasmala.get(reciter);
  if (!p) {
    p = (async () => {
      let yes = 0;
      let no = 0;
      for (const ref of BASMALA_REFERENCE_SURAHS) {
        try {
          const t = await getAyahTimings(reciter, ref);
          if (t.bismillah) yes += 1;
          else if (t.method !== 'estimated') {
            const { words } = await canonicalWords(pool, ref);
            if (basmalaRecitedInAyah1(words as unknown as AyahWordRow[], basmalaWords, t)) yes += 1;
            else no += 1;
          }
        } catch {
          // reference not available for this reciter: no vote
        }
      }
      return yes >= no;
    })();
    p.catch(() => reciterBasmala.delete(reciter));
    reciterBasmala.set(reciter, p);
  }
  return p;
}

/**
 * Is the Bismillah recited inside Ayah 1's time window? Compares Ayah 1's length with the
 * reciter's own pace (ms per letter over the other ayahs) with and without the Bismillah letters.
 */
export function basmalaRecitedInAyah1(
  words: AyahWordRow[],
  basmalaWords: number,
  timings: Pick<DiscoverAyahTimings, 'ayahs'>,
): boolean {
  const letters = new Map<number, number>();
  for (const w of words) letters.set(Number(w.ayah_number), (letters.get(Number(w.ayah_number)) ?? 0) + String(w.token_canonical).length);
  const basmalaLetters = words.slice(0, basmalaWords).reduce((n, w) => n + String(w.token_canonical).length, 0);
  let ms = 0;
  let count = 0;
  for (const a of timings.ayahs) {
    if (a.ayah === 1) continue;
    ms += a.endMs - a.startMs;
    count += letters.get(a.ayah) ?? 0;
  }
  const first = timings.ayahs.find((a) => a.ayah === 1);
  if (!first || count === 0) return true;
  const pace = ms / count;
  const actual = first.endMs - first.startMs;
  const withBasmala = pace * (letters.get(1) ?? 0);
  const without = pace * ((letters.get(1) ?? 0) - basmalaLetters);
  return Math.abs(actual - withBasmala) <= Math.abs(actual - without);
}

async function computeWords(reciter: string, surah: number): Promise<DiscoverWordTimings> {
  const ayahTimings = await getAyahTimings(reciter, surah);
  const pool = getMysqlPool();
  if (!pool) throw new DiscoverInputError('DATABASE_UNAVAILABLE', 'The Quran text is not available right now.');
  const { editionId, words } = await canonicalWords(pool, surah);
  if (!editionId || words.length === 0) throw new DiscoverInputError('TEXT_UNAVAILABLE', 'The Quran text is not available right now.');
  const base = { reciter, surahNumber: surah, durationMs: ayahTimings.durationMs, ayahMethod: ayahTimings.method };

  const positions = new Map<number, number>();
  const perAyah = new Map<number, number>();
  for (const w of words) {
    const a = Number(w.ayah_number);
    perAyah.set(a, (perAyah.get(a) ?? 0) + 1);
    positions.set(Number(w.id), perAyah.get(a)!);
  }
  // Our verified text opens Ayah 1 of surahs 2–114 (not 9) with the Bismillah words. When the
  // recording recites the Bismillah as its own segment (ayahTimings.bismillah), those words are
  // timed inside that segment instead of being squeezed into Ayah 1.
  // Many recordings do not recite the Bismillah at all (Ayah 1 then holds only its own words):
  // those Bismillah words get no time (never highlighted) instead of being squeezed into Ayah 1.
  let basmalaWords = 0;
  let basmala: 'segment' | 'inline' | 'silent' | null = null;
  if (surah !== 1 && surah !== 9) {
    const opening = (await canonicalWords(pool, 1)).words.filter((w) => Number(w.ayah_number) === 1).map((w) => String(w.token_canonical));
    if (opening.length > 0 && opening.length < words.length && opening.every((t, i) => String(words[i].token_canonical) === t && Number(words[i].ayah_number) === 1)) {
      basmalaWords = opening.length;
      const recited = MUQATTAAT_SURAHS.has(surah)
        ? await reciterRecitesBasmala(reciter, pool, opening.length)
        : basmalaRecitedInAyah1(words as unknown as AyahWordRow[], basmalaWords, ayahTimings);
      basmala = ayahTimings.bismillah ? 'segment' : recited ? 'inline' : 'silent';
    }
  }
  /** Consecutive word ranges with their time window: [Bismillah], then one per ayah. */
  const segments: Array<{ from: number; to: number; startMs: number; endMs: number }> = [];
  if (basmala === 'segment') segments.push({ from: 0, to: basmalaWords, startMs: ayahTimings.bismillah!.startMs, endMs: ayahTimings.bismillah!.endMs });
  const skipBasmala = basmala === 'segment' || basmala === 'silent' ? basmalaWords : 0;
  /** Words of a Bismillah that is not recited: zero length at the start of Ayah 1. */
  const silentWords = (): DiscoverWordTimings['words'] => {
    if (basmala !== 'silent') return [];
    const at = ayahTimings.ayahs.find((a) => a.ayah === 1)?.startMs ?? 0;
    return words.slice(0, basmalaWords).map((w) => ({ wordId: Number(w.id), ayah: 1, position: positions.get(Number(w.id))!, startMs: at, endMs: at }));
  };
  for (const a of ayahTimings.ayahs) {
    let from = words.findIndex((w) => Number(w.ayah_number) === a.ayah);
    if (from < 0) continue;
    if (a.ayah === 1) from = Math.max(from, skipBasmala);
    let to = from;
    while (to < words.length && Number(words[to].ayah_number) === a.ayah) to += 1;
    if (to > from) segments.push({ from, to, startMs: a.startMs, endMs: a.endMs });
  }

  const proportional = (): DiscoverWordTimings['words'] => {
    // Inside each segment, by word length (used when the audio cannot be analysed).
    const out: DiscoverWordTimings['words'] = silentWords();
    for (const seg of segments) {
      const ws = words.slice(seg.from, seg.to);
      const total = ws.reduce((x, w) => x + String(w.token_canonical).length + 1, 0) || 1;
      let cursor = 0;
      for (const w of ws) {
        const len = String(w.token_canonical).length + 1;
        const startMs = Math.round(seg.startMs + ((seg.endMs - seg.startMs) * cursor) / total);
        cursor += len;
        out.push({ wordId: Number(w.id), ayah: Number(w.ayah_number), position: positions.get(Number(w.id))!, startMs, endMs: Math.round(seg.startMs + ((seg.endMs - seg.startMs) * cursor) / total) });
      }
    }
    return out;
  };

  if (ayahTimings.method === 'estimated' || ayahTimings.durationMs > MAX_ALIGN_MS) {
    return { ...base, method: 'estimated', words: proportional() };
  }
  try {
    const source = await audioSource(reciter, surah);
    // Only the recited words are aligned (a silent Bismillah is left out).
    const firstIdx = segments[0]?.from ?? 0;
    const alignWords = words.slice(firstIdx);
    const segmentStarts = segments.slice(1).map((seg) => seg.from - firstIdx);
    const segmentBounds = segments.map((seg) => ({ startMs: seg.startMs, endMs: seg.endMs }));
    const result = await requestAlignment({
      editionId,
      reading: 'hafs_an_asim',
      audioDurationMs: ayahTimings.durationMs,
      windowStartMs: segments[0]?.startMs ?? 0,
      ...(/^https?:\/\//i.test(source) ? { audioUrl: source } : { audioPath: source }),
      words: alignWords.map((w) => ({ wordId: Number(w.id), tokenCanonical: String(w.token_canonical) })),
      segmentStarts,
      segmentBounds,
    });
    const fitted = fitWordsToSegmentBounds(result.words, segmentStarts, segmentBounds);
    const ayahOf = new Map(words.map((w) => [Number(w.id), Number(w.ayah_number)]));
    const timed = [
      ...silentWords(),
      ...fitted
        .filter((w) => ayahOf.has(w.wordId))
        .map((w) => ({ wordId: w.wordId, ayah: ayahOf.get(w.wordId)!, position: positions.get(w.wordId)!, startMs: Math.round(w.startMs), endMs: Math.round(w.endMs) })),
    ];
    if (timed.length !== words.length) throw new Error('incomplete word alignment');
    // No gaps for the highlight: a word lasts until the next one starts, the last until its segment ends.
    const byId = new Map(timed.map((w) => [w.wordId, w]));
    for (const seg of segments) {
      const ws = words.slice(seg.from, seg.to).map((w) => byId.get(Number(w.id))!).filter(Boolean);
      ws.forEach((w, i) => {
        const end = i < ws.length - 1 ? ws[i + 1].startMs : seg.endMs;
        w.endMs = Math.max(w.startMs, end);
      });
    }
    return { ...base, method: 'aligned', words: timed };
  } catch (err) {
    console.warn(`[word-timings] ${reciter} ${surah}: ${(err as Error).message}; timing by word length`);
    return { ...base, method: 'estimated', words: proportional() };
  }
}

export async function getWordTimings(reciter: string, surah: number): Promise<DiscoverWordTimings> {
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) throw new DiscoverInputError('INVALID_SURAH', 'Surah must be 1–114.');
  if (!/^[\w.-]{1,96}$/.test(reciter)) throw new DiscoverInputError('INVALID_RECITER', 'Invalid reciter.');
  const key = `${WORD_VERSION}:${reciter}:${surah}`;
  const hit = wordMemory.get(key);
  if (hit) return hit;
  const pending = wordInflight.get(key);
  if (pending) return pending;
  const job = (async () => {
    const stored = await wordPersistent.get(key).catch(() => null);
    if (stored && stored.expiresAt > Date.now()) {
      const value = stored.value as DiscoverWordTimings;
      wordMemory.set(key, value);
      return value;
    }
    const value = await computeWords(reciter, surah);
    if (value.method !== 'estimated') wordMemory.set(key, value);
    const ttl = value.method !== 'estimated' ? TTL_MS : 6 * 3600 * 1000;
    await wordPersistent.set(key, value, JSON.stringify(value), ttl, Date.now()).catch(() => undefined);
    return value;
  })().finally(() => wordInflight.delete(key));
  wordInflight.set(key, job);
  return job;
}
