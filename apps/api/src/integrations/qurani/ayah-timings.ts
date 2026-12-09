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
import type { DiscoverAyahTimings } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { probeMediaDurationMs } from '../../lib/audio-probe.js';
import { PER_AYAH_AUDIO } from './audio-catalog.js';
import { findPauses, frameLevels, segmentByPauses, speechSpan } from './pause-segmenter.js';
import { LOCAL_STORAGE_ROOT, resolveLocalObjectPath } from '../../providers/object-storage/r2.js';
import { MysqlContentCache } from './content-cache.store.js';
import { ALLOWED_MEDIA_HOSTS } from './qurani.schemas.js';
import { DiscoverInputError, getAudioManifest, listReciters } from './qurani.service.js';

/** Our own verified full-Quran recording (served by GET /quran/surahs/:n/audio). */
export const LIBRARY_RECITER = 'library';
const VERSION = 'v3';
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
    const segs =
      segmentByPauses(findPauses(levels), letters, durationMs, span.startMs, span.endMs) ??
      segmentByPauses(findPauses(levels, 100), letters, durationMs, span.startMs, span.endMs);
    if (!segs) throw new Error('not enough pauses');
    return { ...base, method: 'aligned', ayahs: segs.map((x, k) => ({ ayah: k + 1, ...x })) };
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
