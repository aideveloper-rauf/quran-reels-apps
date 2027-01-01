/**
 * A reciter of our own catalogue (recitations/catalog.json, the same list the site shows) as a
 * project recitation: exactly the chosen ayahs are cut from the whole-surah recording at a quiet
 * place, and the word times already published on the site come with it. Nothing is measured again.
 *
 * On the server everything is read from disk. Elsewhere (a developer's computer) the same files are
 * read from api.quranstudio.org/sync/ and audio.quranstudio.org.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import type mysql from 'mysql2/promise';
import type { DiscoverRecitationImport, Recitation, StudioReciterOption } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { probeMediaDurationMs } from '../../lib/audio-probe.js';
import { resolveMediaBin } from '../../lib/media-bin.js';
import { generateSafeObjectKey, putStoredObjectBuffer } from '../../providers/object-storage/r2.js';
import { DiscoverInputError } from '../qurani/qurani.service.js';
import { frameLevels } from '../qurani/pause-segmenter.js';
import { fitMeasuredWords, heardInRange, quietCut, type HeardWord, type MeasuredTimings } from './measured-timings.js';

const execFileAsync = promisify(execFile);
const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../..');

const AUDIO_DIR = process.env.RECITATIONS_DIR || '/srv/recitations';
const DATA_DIR = process.env.RECITATION_DATA_DIR || '/srv/recitation-data';
const AYAH_TIMES_DIR = process.env.RECITATION_AYAH_TIMES_DIR || '/opt/recitations/ayah-times';
const AUDIO_URL = process.env.RECITATIONS_URL || 'https://audio.quranstudio.org';
const DATA_URL = process.env.RECITATION_DATA_URL || 'https://api.quranstudio.org/sync';

export const CATALOG_LICENSE = 'MP3Quran.net';
/** Also the longest video the renderer makes. */
export const MAX_CLIP_MS = 300_000;
/** Raise when clips are cut or timed differently: older clips are then made again. */
const CLIP_VERSION = 'c1';

interface CatalogReciter {
  id: string;
  name: string;
  englishName: string;
  narrator: string;
  style: string;
  url: string;
}

let catalog: { at: number; list: CatalogReciter[] } | null = null;
async function catalogReciter(id: string): Promise<CatalogReciter | null> {
  if (!catalog || Date.now() - catalog.at > 600_000) {
    for (const file of ['/opt/recitations/catalog.json', path.join(REPO_ROOT, 'recitations/catalog.json')]) {
      const text = await fs.readFile(file, 'utf8').catch(() => null);
      if (!text) continue;
      catalog = { at: Date.now(), list: JSON.parse(text) as CatalogReciter[] };
      break;
    }
  }
  return catalog?.list.find((r) => r.id === id) ?? null;
}

let allAyahTimes: { at: number; byReciter: Map<string, Record<string, number[]>> } | null = null;
/** Ayah start times of every reciter (about 5 MB, read once an hour). */
async function ayahTimesOfAll(): Promise<Map<string, Record<string, number[]>>> {
  if (allAyahTimes && Date.now() - allAyahTimes.at < 3_600_000) return allAyahTimes.byReciter;
  const byReciter = new Map<string, Record<string, number[]>>();
  const files = (await fs.readdir(AYAH_TIMES_DIR).catch(() => [] as string[])).filter((f) => f.endsWith('.json'));
  for (const f of files) {
    const times = await readJson<Record<string, number[]>>(path.join(AYAH_TIMES_DIR, f), null).catch(() => null);
    if (times) byReciter.set(f.slice(0, -5), times);
  }
  allAyahTimes = { at: Date.now(), byReciter };
  return byReciter;
}

/**
 * Which reciters can be used for these ayahs, how long each one takes, and whether their word times
 * are published (else the sync is made from the voice level). Only Hafs: the videos use that text.
 */
export async function studioReciters(surah: number, from: number, to: number): Promise<StudioReciterOption[]> {
  await catalogReciter('');
  const times = await ayahTimesOfAll();
  const wordsDir = path.join(DATA_DIR, 'word-times');
  const ready = (await exists(wordsDir)) ? null : await readJson<{ words: string[] }>('', `${DATA_URL}/ready.json`);
  const out: StudioReciterOption[] = [];
  await Promise.all(
    (catalog?.list ?? []).map(async (r) => {
      if (r.narrator !== 'hafs') return;
      const starts = times.get(r.id)?.[String(surah)];
      const durationMs = starts && starts.length > to ? starts[to] - starts[from - 1] : null;
      const words = ready ? ready.words.includes(r.id) : await exists(path.join(wordsDir, r.id, `${surah}.json`));
      if (!words && durationMs === null) return;
      out.push({ identifier: r.id, name: r.englishName, nameArabic: r.name, style: r.style, durationMs, words, tooLong: durationMs !== null && durationMs > MAX_CLIP_MS });
    }),
  );
  return out;
}

/** A JSON file from disk, else from our public address; null when there is none. */
async function readJson<T>(file: string, url: string | null): Promise<T | null> {
  const text = await fs.readFile(file, 'utf8').catch(() => null);
  if (text) return JSON.parse(text) as T;
  if (!url) return null;
  const res = await fetch(url, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  return res?.ok ? ((await res.json()) as T) : null;
}

const exists = (file: string) => fs.access(file).then(() => true, () => false);

/** Our own copy of the recording when it is complete, else the publisher's. */
async function recordingSource(r: CatalogReciter, surah: number): Promise<string> {
  const nnn = String(surah).padStart(3, '0');
  const own = path.join(AUDIO_DIR, r.id, `${nnn}.webm`);
  if ((await exists(path.join(AUDIO_DIR, r.id, 'ready'))) && (await exists(own))) return own;
  const url = `${AUDIO_URL}/${r.id}/${nnn}.webm`;
  const head = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(8000) }).catch(() => null);
  return head?.ok ? url : `${r.url}${nnn}.mp3`;
}

async function surahWords(pool: mysql.Pool, surah: number, from: number, to: number): Promise<Array<{ id: number; ayah: number }>> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT qw.id, qa.ayah_number
     FROM quran_ayahs qa INNER JOIN quran_words qw ON qw.ayah_id = qa.id
     WHERE qa.edition_id = (SELECT id FROM quran_editions WHERE is_approved = TRUE AND is_active = TRUE ORDER BY is_demo_sample ASC, name ASC LIMIT 1)
       AND qa.surah_number = ? AND qa.ayah_number BETWEEN ? AND ?
     ORDER BY qa.ayah_number ASC, qw.word_position ASC`,
    [surah, from, to],
  );
  return rows.map((w) => ({ id: Number(w.id), ayah: Number(w.ayah_number) }));
}

async function loadRecitation(pool: mysql.Pool, id: string): Promise<Recitation> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT r.*, rec.name AS reciter_name, rec.name_arabic AS reciter_name_arabic, rec.style
     FROM recitations r LEFT JOIN reciters rec ON rec.id = r.reciter_id WHERE r.id = ?`,
    [id],
  );
  const r = rows[0];
  return {
    id: String(r.id),
    reciterId: r.reciter_id ? String(r.reciter_id) : null,
    reciterName: r.reciter_name ? String(r.reciter_name) : null,
    reciterNameArabic: r.reciter_name_arabic ? String(r.reciter_name_arabic) : null,
    style: r.style ? String(r.style) : null,
    surahNumber: Number(r.surah_number),
    ayahStart: Number(r.ayah_start),
    ayahEnd: Number(r.ayah_end),
    reading: String(r.reading),
    durationMs: Number(r.duration_ms),
    licenseType: String(r.license_type),
    attributionText: r.attribution_text ? String(r.attribution_text) : null,
    isUserUpload: r.uploaded_by_user_id !== null,
    hasAudioStream: Boolean(r.object_key || r.external_stream_url),
  };
}

export const reciterRowId = (identifier: string) => `rec:${identifier}`.slice(0, 64);

export async function importCatalogRecitation(p: { userId: string; reciter: string; surah: number; from: number; to: number }): Promise<DiscoverRecitationImport> {
  const count = SURAHS_114[p.surah - 1]?.ayahs;
  if (!count || p.from < 1 || p.to > count || p.from > p.to) {
    throw new DiscoverInputError('INVALID_RANGE', `Choose ayahs within Surah ${p.surah} (1–${count ?? '?'}).`);
  }
  const info = await catalogReciter(p.reciter);
  if (!info) throw new DiscoverInputError('RECITER_NOT_FOUND', 'This reciter is not available any more. Please choose another.');
  if (info.narrator !== 'hafs') {
    throw new DiscoverInputError('RIWAYAH_NOT_SUPPORTED', `${info.englishName} recites in another riwayah, but your video uses the Hafs text, so the words would not match. Choose a Hafs reciter.`);
  }
  const pool = getMysqlPool();
  if (!pool) throw new DiscoverInputError('DATABASE_UNAVAILABLE', 'The recitation library is not available right now. Please try again shortly.');

  const reciterId = reciterRowId(info.id);
  const license = `${CATALOG_LICENSE} (${CLIP_VERSION})`;
  const [known] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id, word_timings_json IS NOT NULL AS timed FROM recitations
     WHERE reciter_id = ? AND surah_number = ? AND ayah_start = ? AND ayah_end = ? AND uploaded_by_user_id = ? AND license_type = ? AND object_key IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [reciterId, p.surah, p.from, p.to, p.userId, license],
  );
  if (known.length > 0) {
    return { recitation: await loadRecitation(pool, String(known[0].id)), reused: true, exactAyahTimings: true, measuredWords: Boolean(known[0].timed) };
  }

  const nnn = `${p.surah}.json`;
  const [wordFile, ayahFile, expected] = await Promise.all([
    readJson<{ words: HeardWord[] }>(path.join(DATA_DIR, 'word-times', info.id, nnn), `${DATA_URL}/word-times/${info.id}/${nnn}`).catch(() => null),
    readJson<Record<string, number[]>>(path.join(AYAH_TIMES_DIR, `${info.id}.json`), null).catch(() => null),
    surahWords(pool, p.surah, p.from, p.to),
  ]);
  if (expected.length === 0) throw new DiscoverInputError('TEXT_UNAVAILABLE', 'The Quran text is not available right now.');

  // Where the chosen ayahs are in the whole-surah recording: by words, else by ayah times.
  const heard = wordFile ? heardInRange(wordFile.words, p.from, p.to) : null;
  const starts = ayahFile?.[String(p.surah)];
  const ayahTimes = starts && starts.length >= p.to + 1 ? starts : null;
  let startMs: number;
  let endMs: number;
  /** The clip may not reach into the ayah before or after it. */
  let floorMs = 0;
  let ceilMs: number | null = null;
  if (heard) {
    startMs = heard.words[0].startMs;
    endMs = Math.max(...heard.words.map((w) => w.endMs));
    if (heard.before) floorMs = heard.before.startMs + (heard.before.endMs - heard.before.startMs) / 2;
    if (heard.after) ceilMs = Math.max(endMs, heard.after.startMs) + 40;
  } else if (ayahTimes) {
    // The Bismillah stands at the start of Ayah 1 in our text.
    startMs = p.from === 1 ? 0 : ayahTimes[p.from - 1];
    endMs = ayahTimes[p.to];
    floorMs = Math.max(0, startMs - 400);
    ceilMs = p.to < count ? endMs + 40 : null;
  } else {
    throw new DiscoverInputError('TIMINGS_UNAVAILABLE', `${info.englishName} has no ayah times for Surah ${p.surah} yet, so single ayahs cannot be cut out. Please choose another reciter.`);
  }
  if (endMs - startMs > MAX_CLIP_MS) {
    throw new DiscoverInputError('CLIP_TOO_LONG', `${info.englishName} recites these ayahs in ${Math.ceil((endMs - startMs) / 60_000)} minutes. A video can be up to 5 minutes long: choose fewer ayahs or a faster reciter.`);
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'studio-rec-'));
  try {
    const ffmpeg = await resolveMediaBin('ffmpeg');
    const source = await recordingSource(info, p.surah);
    // A little more than needed, then the exact cut at the quietest place on both sides.
    const roughStart = Math.max(0, startMs - 900);
    const roughLen = endMs + 1600 - roughStart;
    const rough = path.join(dir, 'rough.wav');
    const at = ['-ss', (roughStart / 1000).toFixed(3)];
    // MP3 files without an index are only exact when decoded from the start.
    const input = source.endsWith('.mp3') ? ['-i', source, ...at] : [...at, '-i', source];
    try {
      await execFileAsync(ffmpeg, ['-y', '-v', 'error', ...input, '-t', (roughLen / 1000).toFixed(3), '-ac', '1', '-ar', '44100', rough], { timeout: 120_000 });
    } catch {
      throw new DiscoverInputError('AUDIO_DOWNLOAD_FAILED', `${info.englishName}'s recording could not be read just now. Please try again or choose another reciter.`);
    }
    const roughMs = (await probeMediaDurationMs(rough)) ?? 0;
    if (roughMs < 300) throw new DiscoverInputError('AUDIO_UNREADABLE', `${info.englishName}'s recording could not be read. Please choose another reciter.`);
    const levels = await frameLevels(rough);
    const rel = (ms: number) => ms - roughStart;
    const s0 = rel(startMs);
    const e0 = rel(endMs);
    const cutIn = startMs === 0 ? 0 : quietCut(levels, Math.max(rel(floorMs), s0 - 450), s0 + 40, s0 - 160);
    const cutOut = Math.min(roughMs, quietCut(levels, e0 - 60, Math.min(roughMs - 20, ceilMs === null ? roughMs - 20 : rel(ceilMs), e0 + 900), e0 + 350));
    const lenS = (cutOut - cutIn) / 1000;
    const out = path.join(dir, 'clip.mp3');
    await execFileAsync(
      ffmpeg,
      ['-y', '-v', 'error', '-ss', (cutIn / 1000).toFixed(3), '-t', lenS.toFixed(3), '-i', rough, '-af', `afade=t=in:d=0.03,afade=t=out:st=${Math.max(0, lenS - 0.12).toFixed(3)}:d=0.12`, '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '128k', out],
      { timeout: 120_000 },
    );
    const durationMs = await probeMediaDurationMs(out);
    if (!durationMs) throw new DiscoverInputError('AUDIO_UNREADABLE', `${info.englishName}'s recording could not be prepared. Please choose another reciter.`);

    const offset = roughStart + cutIn;
    const wordMs = Math.min(durationMs, cutOut - cutIn);
    const measured: MeasuredTimings | null = heard ? fitMeasuredWords(expected.map((w) => w.id), heard.words, offset, wordMs) : null;
    const ayahs = ayahBounds(expected, measured, ayahTimes, p, offset, wordMs);
    if (!measured && !ayahs) {
      throw new DiscoverInputError('TIMINGS_UNAVAILABLE', `${info.englishName}'s word times for these ayahs are not complete. Please choose another reciter.`);
    }

    const objectKey = generateSafeObjectKey('audio', 'recitation.mp3');
    await putStoredObjectBuffer(objectKey, await fs.readFile(out), 'audio/mpeg');
    await pool.query(
      `INSERT INTO reciters (id, name, name_arabic, reading, style, is_active)
       VALUES (?, ?, ?, 'hafs_an_asim', ?, TRUE)
       ON DUPLICATE KEY UPDATE name = VALUES(name), name_arabic = VALUES(name_arabic), style = VALUES(style)`,
      [reciterId, info.englishName.slice(0, 255), info.name.slice(0, 255), info.style.slice(0, 64)],
    );
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO recitations
         (id, reciter_id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, object_key,
          duration_ms, duration_probed_at, ayah_timings_json, word_timings_json, license_type, attribution_text)
       VALUES (?, ?, ?, ?, ?, ?, 'hafs_an_asim', ?, ?, CURRENT_TIMESTAMP(3), ?, ?, ?, ?)`,
      [id, reciterId, p.userId, p.surah, p.from, p.to, objectKey, durationMs, ayahs ? JSON.stringify(ayahs) : null, measured ? JSON.stringify(measured) : null, license, `Recitation: ${info.englishName}, MP3Quran.net`.slice(0, 512)],
    );
    return { recitation: await loadRecitation(pool, id), reused: false, exactAyahTimings: true, measuredWords: measured !== null };
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Each ayah's place in the clip, for the sync by voice level when there are no word times. */
function ayahBounds(
  expected: Array<{ id: number; ayah: number }>,
  measured: MeasuredTimings | null,
  starts: number[] | null,
  p: { from: number; to: number },
  offset: number,
  durationMs: number,
): Array<{ ayah: number; startMs: number; endMs: number }> | null {
  const from: number[] = [];
  for (let a = p.from; a <= p.to; a += 1) {
    if (measured) {
      const first = expected.findIndex((w) => w.ayah === a);
      if (first < 0) return null;
      from.push(measured.words[first][1]);
    } else if (starts) {
      from.push(Math.max(0, starts[a - 1] - offset));
    } else return null;
  }
  from[0] = 0;
  const out = from.map((startMs, i) => ({ ayah: p.from + i, startMs, endMs: i < from.length - 1 ? from[i + 1] : durationMs }));
  return out.every((a) => a.endMs > a.startMs) ? out : null;
}
