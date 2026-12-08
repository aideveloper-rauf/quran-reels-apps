import { execFile } from 'node:child_process';
import fs from 'node:fs';
import { promisify } from 'node:util';
import type mysql from 'mysql2/promise';
import { createPresignedDownloadUrl, isLocalStorageDriver, resolveLocalObjectPath } from '../providers/object-storage/r2.js';
import { resolveMediaBin } from './media-bin.js';

const execFileAsync = promisify(execFile);

/** Real length of an audio/video file or http(s) URL in ms (ffprobe), or null if unreadable. */
export async function probeMediaDurationMs(source: string): Promise<number | null> {
  if (!source) return null;
  if (!/^https?:\/\//i.test(source) && !fs.existsSync(source)) return null;
  try {
    const ffprobe = await resolveMediaBin('ffprobe');
    const { stdout } = await execFileAsync(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', source], { timeout: 30000 });
    const ms = Math.round(Number(stdout.trim()) * 1000);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
  } catch {
    return null;
  }
}

/** Where a stored object can be read from: local path or a short-lived signed URL. */
export async function objectReadSource(objectKey: string): Promise<string | null> {
  if (isLocalStorageDriver()) return resolveLocalObjectPath(objectKey);
  try {
    return (await createPresignedDownloadUrl({ objectKey, expiresInSeconds: 600 })).url;
  } catch {
    return null;
  }
}

/** Whether the audio file of a stored object actually exists (local driver only; R2 assumed). */
export function storedObjectExists(objectKey: string | null | undefined): boolean {
  if (!objectKey) return false;
  if (!isLocalStorageDriver()) return true;
  return fs.existsSync(resolveLocalObjectPath(objectKey));
}

/** Measures one recitation's audio and stores the length. Returns the measured ms or null. */
export async function measureRecitationDuration(
  pool: mysql.Pool,
  rec: { id: string; object_key?: unknown; external_stream_url?: unknown },
): Promise<number | null> {
  const source = rec.object_key ? await objectReadSource(String(rec.object_key)) : rec.external_stream_url ? String(rec.external_stream_url) : null;
  const ms = source ? await probeMediaDurationMs(source) : null;
  if (ms) {
    await pool.query('UPDATE recitations SET duration_ms = ?, duration_probed_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [ms, rec.id]);
  }
  return ms;
}

/**
 * One-time repair: measures every recitation that has never been measured and corrects its
 * length. Alignments made against a wrong length are flagged so the creator re-runs Auto Sync.
 */
export async function repairRecitationDurations(pool: mysql.Pool): Promise<{ checked: number; corrected: number; missing: number }> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id, duration_ms, object_key, external_stream_url FROM recitations
     WHERE duration_probed_at IS NULL AND (object_key IS NOT NULL OR external_stream_url IS NOT NULL)
     LIMIT 2000`,
  );
  let corrected = 0;
  let missing = 0;
  for (const r of rows) {
    if (r.object_key && !storedObjectExists(String(r.object_key))) {
      missing += 1;
      continue;
    }
    const old = Number(r.duration_ms);
    const ms = await measureRecitationDuration(pool, { id: String(r.id), object_key: r.object_key, external_stream_url: r.external_stream_url });
    if (ms && Math.abs(ms - old) > 250) {
      corrected += 1;
      await pool.query(
        `UPDATE alignment_jobs SET status = 'needs_review', approved_by_user_id = NULL, approved_at = NULL,
           error_message = ?
         WHERE recitation_id = ? AND status IN ('approved', 'needs_review')`,
        [`The recitation length was corrected from ${(old / 1000).toFixed(1)} s to ${(ms / 1000).toFixed(1)} s. Run Auto Sync again for accurate word timings.`, String(r.id)],
      );
    }
  }
  return { checked: rows.length, corrected, missing };
}
