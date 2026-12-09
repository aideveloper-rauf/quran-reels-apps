/**
 * Turns a Qurani.ai reciter into a normal project recitation, so the existing Recitation step,
 * Auto Sync, Sync editor, preview and renderer all work with it unchanged.
 *
 * Reciters with per-ayah files (verified, see audio-catalog.ts): the audio is assembled from
 * those files for exactly the project's ayahs, so where every ayah starts and ends is known
 * exactly (recitations.ayah_timings_json, used by Auto Sync).
 * Reciters with whole-surah files only: usable when the whole surah is selected; the recording
 * streams from the provider's CDN and Auto Sync finds the ayah boundaries as usual.
 * Only Arabic Hafs recitations are accepted: they number ayahs like our verified text.
 */
import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type mysql from 'mysql2/promise';
import type { DiscoverRecitationImport, DiscoverReciter, Recitation } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { probeMediaDurationMs } from '../../lib/audio-probe.js';
import { resolveMediaBin } from '../../lib/media-bin.js';
import { generateSafeObjectKey, putStoredObjectBuffer } from '../../providers/object-storage/r2.js';
import { ALLOWED_MEDIA_HOSTS } from './qurani.schemas.js';
import { DiscoverInputError, getAudioManifest, listReciters } from './qurani.service.js';

const execFileAsync = promisify(execFile);

export const QURANI_LICENSE = 'Qurani.ai (free, non-commercial)';
/** Longest range assembled in one import (Al-Baqarah has 286 ayahs). */
export const MAX_IMPORT_AYAHS = 286;
const MAX_FILE_BYTES = 25 * 1024 * 1024;
const DOWNLOAD_CONCURRENCY = 6;

export interface AyahTiming {
  ayah: number;
  startMs: number;
  endMs: number;
}

/** Ayah bounds from per-file lengths, scaled so they end exactly at the joined file's length. */
export function ayahTimingsFromDurations(ayahs: number[], durationsMs: number[], totalMs: number): AyahTiming[] {
  const sum = durationsMs.reduce((a, b) => a + b, 0);
  const scale = sum > 0 && totalMs > 0 ? totalMs / sum : 1;
  let cursor = 0;
  return ayahs.map((ayah, i) => {
    const startMs = Math.round(cursor * scale);
    cursor += durationsMs[i];
    const endMs = i === ayahs.length - 1 && totalMs > 0 ? totalMs : Math.round(cursor * scale);
    return { ayah, startMs, endMs };
  });
}

async function download(url: string, dest: string): Promise<void> {
  const host = new URL(url).hostname;
  if (!ALLOWED_MEDIA_HOSTS.has(host)) throw new Error(`Audio host ${host} is not allowed.`);
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0 || buf.length > MAX_FILE_BYTES) throw new Error('unexpected file size');
      await fs.writeFile(dest, buf);
      return;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('download failed');
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await fn(items[i], i);
      }
    }),
  );
  return out;
}

function toRecitation(r: mysql.RowDataPacket): Recitation {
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

async function loadRecitation(pool: mysql.Pool, id: string): Promise<Recitation> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT r.*, rec.name AS reciter_name, rec.name_arabic AS reciter_name_arabic, rec.style
     FROM recitations r LEFT JOIN reciters rec ON rec.id = r.reciter_id WHERE r.id = ?`,
    [id],
  );
  return toRecitation(rows[0]);
}

export async function importQuraniRecitation(params: {
  userId: string;
  reciter: string;
  surah: number;
  from: number;
  to: number;
}): Promise<DiscoverRecitationImport> {
  const { userId, reciter, surah, from, to } = params;
  const count = SURAHS_114[surah - 1]?.ayahs;
  if (!count || !Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to > count || from > to) {
    throw new DiscoverInputError('INVALID_RANGE', `Choose ayahs within Surah ${surah} (1–${count ?? '?'}).`);
  }
  if (to - from + 1 > MAX_IMPORT_AYAHS) {
    throw new DiscoverInputError('RANGE_TOO_LONG', `A Qurani.ai recitation can cover up to ${MAX_IMPORT_AYAHS} ayahs at a time.`);
  }

  const { reciters } = await listReciters();
  const info = reciters.find((r) => r.identifier === reciter);
  if (!info) throw new DiscoverInputError('RECITER_NOT_FOUND', 'This reciter is no longer available on Qurani.ai. Please choose another.');
  if (info.language !== 'ar') {
    throw new DiscoverInputError('NOT_A_RECITATION', `${info.englishName} is translation audio, not a Quran recitation. Choose an Arabic reciter.`);
  }
  if (info.narratorIdentifier !== 'quran-hafs') {
    const riwayah = (info.narratorIdentifier ?? 'another riwayah').replace(/^quran-/, '');
    throw new DiscoverInputError(
      'RIWAYAH_NOT_SUPPORTED',
      `${info.englishName} recites in the ${riwayah} riwayah, but your project uses the Hafs text, so the words would not match. Choose a Hafs reciter.`,
    );
  }

  const wholeSurah = from === 1 && to === count;
  if (!info.perAyahAudio && !(wholeSurah && info.wholeSurahAudio)) {
    throw new DiscoverInputError(
      'NEEDS_PER_AYAH_AUDIO',
      info.wholeSurahAudio
        ? `${info.englishName} only has whole-surah recordings, so it can be used when all of Surah ${surah} is selected. For ayah ${from === to ? from : `${from}–${to}`}, choose a reciter marked “Exact ayah timing”.`
        : `${info.englishName} has no recordings available. Please choose another reciter.`,
    );
  }

  const pool = getMysqlPool();
  if (!pool) throw new DiscoverInputError('DATABASE_UNAVAILABLE', 'The recitation library is not available right now. Please try again shortly.');
  const reciterId = `qurani:${reciter}`.slice(0, 64);

  const [existing] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id FROM recitations
     WHERE reciter_id = ? AND surah_number = ? AND ayah_start = ? AND ayah_end = ? AND uploaded_by_user_id = ?
       AND license_type = ? AND object_key IS NOT NULL AND ayah_timings_json IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [reciterId, surah, from, to, userId, QURANI_LICENSE],
  );
  if (existing.length > 0) {
    return { recitation: await loadRecitation(pool, String(existing[0].id)), reused: true, exactAyahTimings: true };
  }

  const manifest = await getAudioManifest(reciter, surah, from, to);
  if (manifest.numberingNotice) throw new DiscoverInputError('NUMBERING_DIFFERS', manifest.numberingNotice);

  if (!info.perAyahAudio) {
    return importWholeSurah(pool, { userId, reciterId, surah, count, info, surahAudioUrl: manifest.surahAudioUrl });
  }
  const tracks = manifest.tracks;
  const missing: number[] = [];
  for (let a = from; a <= to; a += 1) if (!tracks.some((t) => t.ayahNumber === a)) missing.push(a);
  if (missing.length > 0) {
    throw new DiscoverInputError(
      'AUDIO_INCOMPLETE',
      `${info.englishName} has no recording for ayah ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''} of Surah ${surah} on Qurani.ai. Please choose another reciter.`,
    );
  }

  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qurani-rec-'));
  try {
    const files = tracks.map((_, i) => path.join(dir, `${String(i).padStart(4, '0')}.mp3`));
    try {
      await mapLimit(tracks, DOWNLOAD_CONCURRENCY, (t, i) => download(t.url, files[i]));
    } catch (err) {
      throw new DiscoverInputError(
        'AUDIO_DOWNLOAD_FAILED',
        `Could not download ${info.englishName}'s audio from Qurani.ai (${err instanceof Error ? err.message : 'error'}). Try again or choose another reciter.`,
      );
    }
    const durations = await mapLimit(files, DOWNLOAD_CONCURRENCY, async (f) => (await probeMediaDurationMs(f)) ?? 0);
    if (durations.some((d) => d <= 0)) {
      throw new DiscoverInputError('AUDIO_UNREADABLE', `One of ${info.englishName}'s ayah files could not be read. Please choose another reciter.`);
    }

    const listFile = path.join(dir, 'list.txt');
    await fs.writeFile(listFile, files.map((f) => `file '${f.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n'));
    const out = path.join(dir, 'out.mp3');
    await execFileAsync(
      await resolveMediaBin('ffmpeg'),
      ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listFile, '-ac', '2', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', out],
      { timeout: 300_000 },
    );
    const totalMs = (await probeMediaDurationMs(out)) ?? durations.reduce((a, b) => a + b, 0);
    const timings = ayahTimingsFromDurations(
      tracks.map((t) => t.ayahNumber),
      durations,
      totalMs,
    );

    const objectKey = generateSafeObjectKey('audio', 'qurani.mp3');
    await putStoredObjectBuffer(objectKey, await fs.readFile(out), 'audio/mpeg');

    await upsertReciter(pool, reciterId, info);
    const id = crypto.randomUUID();
    await pool.query(
      `INSERT INTO recitations
         (id, reciter_id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, object_key,
          duration_ms, duration_probed_at, ayah_timings_json, license_type, attribution_text)
       VALUES (?, ?, ?, ?, ?, ?, 'hafs_an_asim', ?, ?, CURRENT_TIMESTAMP(3), ?, ?, ?)`,
      [
        id,
        reciterId,
        userId,
        surah,
        from,
        to,
        objectKey,
        totalMs,
        JSON.stringify(timings),
        QURANI_LICENSE,
        `Recitation: ${info.englishName} — audio via Qurani.ai (QuranHub by Misraj AI)`.slice(0, 512),
      ],
    );
    return { recitation: await loadRecitation(pool, id), reused: false, exactAyahTimings: true };
  } finally {
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

async function upsertReciter(pool: mysql.Pool, reciterId: string, info: DiscoverReciter): Promise<void> {
  await pool.query(
    `INSERT INTO reciters (id, name, name_arabic, reading, style, is_active)
     VALUES (?, ?, ?, 'hafs_an_asim', ?, TRUE)
     ON DUPLICATE KEY UPDATE name = VALUES(name), name_arabic = VALUES(name_arabic), style = VALUES(style)`,
    [reciterId, info.englishName.slice(0, 255), info.name.slice(0, 255), info.recitationType ? info.recitationType.slice(0, 64) : null],
  );
}

/** A whole-surah recording streamed from the provider's CDN (reciters without per-ayah files). */
async function importWholeSurah(
  pool: mysql.Pool,
  p: { userId: string; reciterId: string; surah: number; count: number; info: DiscoverReciter; surahAudioUrl: string | null },
): Promise<DiscoverRecitationImport> {
  const [existing] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id FROM recitations
     WHERE reciter_id = ? AND surah_number = ? AND ayah_start = 1 AND ayah_end = ? AND uploaded_by_user_id = ?
       AND license_type = ? AND external_stream_url IS NOT NULL
     ORDER BY created_at DESC LIMIT 1`,
    [p.reciterId, p.surah, p.count, p.userId, QURANI_LICENSE],
  );
  if (existing.length > 0) {
    return { recitation: await loadRecitation(pool, String(existing[0].id)), reused: true, exactAyahTimings: false };
  }
  const url = p.surahAudioUrl;
  if (!url || !ALLOWED_MEDIA_HOSTS.has(new URL(url).hostname)) {
    throw new DiscoverInputError('AUDIO_INCOMPLETE', `${p.info.englishName} has no recording of Surah ${p.surah} on Qurani.ai. Please choose another reciter.`);
  }
  const durationMs = await probeMediaDurationMs(url);
  if (!durationMs) {
    throw new DiscoverInputError('AUDIO_UNREADABLE', `${p.info.englishName}'s recording of Surah ${p.surah} could not be read right now. Try again or choose another reciter.`);
  }
  await upsertReciter(pool, p.reciterId, p.info);
  const id = crypto.randomUUID();
  await pool.query(
    `INSERT INTO recitations
       (id, reciter_id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, external_stream_url,
        duration_ms, duration_probed_at, license_type, attribution_text)
     VALUES (?, ?, ?, ?, 1, ?, 'hafs_an_asim', ?, ?, CURRENT_TIMESTAMP(3), ?, ?)`,
    [
      id,
      p.reciterId,
      p.userId,
      p.surah,
      p.count,
      url,
      durationMs,
      QURANI_LICENSE,
      `Recitation: ${p.info.englishName} — audio via Qurani.ai (QuranHub by Misraj AI)`.slice(0, 512),
    ],
  );
  return { recitation: await loadRecitation(pool, id), reused: false, exactAyahTimings: false };
}

/** Parses recitations.ayah_timings_json; null when absent or malformed. */
export function parseAyahTimings(value: unknown): AyahTiming[] | null {
  let v = value;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  if (!Array.isArray(v) || v.length === 0) return null;
  const out: AyahTiming[] = [];
  for (const t of v) {
    const ayah = Number(t?.ayah);
    const startMs = Number(t?.startMs);
    const endMs = Number(t?.endMs);
    if (!Number.isInteger(ayah) || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
    out.push({ ayah, startMs, endMs });
  }
  return out;
}
