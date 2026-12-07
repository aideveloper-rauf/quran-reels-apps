import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import type { Recitation, Reciter } from '@quran-reels/shared-types';
import { env, isObjectStorageConfigured } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { resolveAyahRange } from '../../lib/ayah-range.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteStoredObject,
  generateSafeObjectKey,
  isLocalStorageDriver,
  resolveLocalObjectPath,
  verifyUploadedObject,
} from '../../providers/object-storage/r2.js';

const execFileAsync = promisify(execFile);

async function resolveMediaBin(name: 'ffmpeg' | 'ffprobe'): Promise<string> {
  const envPath = name === 'ffmpeg' ? process.env.FFMPEG_PATH : process.env.FFPROBE_PATH;
  const exeName = process.platform === 'win32' ? `${name}.exe` : name;
  const candidates = [
    envPath,
    name,
    path.join(
      process.env.LOCALAPPDATA || '',
      'Microsoft',
      'WinGet',
      'Packages',
      'Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe',
      'ffmpeg-9.1-full_build',
      'bin',
      exeName,
    ),
  ].filter((x): x is string => Boolean(x));

  for (const bin of candidates) {
    try {
      await execFileAsync(bin, ['-version'], { timeout: 5000 });
      return bin;
    } catch {
      // Try next candidate
    }
  }
  return name;
}

export const recitersRouter = Router();

/**
 * Validates actual audio file magic bytes (MP3, WAV, M4A/MP4) rather than trusting MIME/extension.
 */
export function hasValidAudioSignature(buf: Buffer): boolean {
  if (buf.length < 12) return false;
  // MP3 ID3v2
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) return true;
  // MP3 frame sync (0xFF 0xE0 mask)
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  // WAV (RIFF....WAVE)
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return true;
  }
  // MP4 / M4A (....ftyp)
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return true;
  return false;
}

function tryExtractOptionalUserId(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(authHeader.slice(7).trim(), env.JWT_SECRET) as { sub: string };
    return decoded.sub;
  } catch {
    return null;
  }
}

recitersRouter.get('/reciters', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, name, name_arabic, reading, style FROM reciters WHERE is_active = TRUE ORDER BY name ASC',
    );

    const reciters: Reciter[] = rows.map((r) => ({
      id: String(r.id),
      name: String(r.name),
      nameArabic: r.name_arabic ? String(r.name_arabic) : null,
      reading: String(r.reading),
      style: r.style ? String(r.style) : null,
    }));

    res.json({ reciters });
  } catch (err) {
    next(err);
  }
});

recitersRouter.get('/recitations', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const mine = req.query.mine === 'true';
    const userId = tryExtractOptionalUserId(req.headers.authorization);
    if (mine && !userId) {
      res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Sign in required to view your uploads.' },
      });
      return;
    }

    const conditions: string[] = [];
    const params: unknown[] = [];

    if (mine) {
      conditions.push('r.uploaded_by_user_id = ?');
      params.push(userId);
    } else {
      conditions.push('r.uploaded_by_user_id IS NULL');
    }

    if (req.query.surahNumber && Number.isInteger(Number(req.query.surahNumber))) {
      conditions.push('r.surah_number = ?');
      params.push(Number(req.query.surahNumber));
    }
    if (typeof req.query.reading === 'string' && req.query.reading.trim()) {
      conditions.push('r.reading = ?');
      params.push(req.query.reading.trim());
    }
    if (typeof req.query.style === 'string' && req.query.style.trim()) {
      conditions.push('rec.style = ?');
      params.push(req.query.style.trim());
    }
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const q = `%${req.query.q.trim()}%`;
      conditions.push('(rec.name LIKE ? OR rec.name_arabic LIKE ? OR r.reading LIKE ?)');
      params.push(q, q, q);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.id, r.reciter_id, rec.name AS reciter_name, rec.name_arabic AS reciter_name_arabic,
              rec.style, r.surah_number, r.ayah_start, r.ayah_end,
              r.reading, r.duration_ms, r.license_type, r.attribution_text, r.uploaded_by_user_id,
              r.object_key, r.external_stream_url
       FROM recitations r
       LEFT JOIN reciters rec ON rec.id = r.reciter_id
       ${where}
       ORDER BY r.created_at DESC, r.surah_number ASC, r.ayah_start ASC`,
      params,
    );

    const recitations: Recitation[] = rows.map((r) => ({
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
    }));

    res.json({ recitations });
  } catch (err) {
    next(err);
  }
});

const RecitationUploadIntentSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(['audio/mpeg', 'audio/wav', 'audio/mp4', 'audio/x-m4a']),
  sizeBytes: z.number().int().positive().max(100 * 1024 * 1024),
  surahNumber: z.number().int().min(1).max(114),
  ayahStart: z.number().int().min(1).max(286),
  ayahEnd: z.number().int().min(0).max(286),
  fullSurah: z.boolean().optional(),
  reading: z.string().min(1).max(64).default('hafs_an_asim'),
  durationMs: z.number().int().min(1000).max(600000).default(30000),
});

recitersRouter.post('/recitations/upload-intent', requireAuth, requirePermission('upload_custom_audio'), async (req, res, next) => {
  try {
    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: {
          code: 'STORAGE_UNCONFIGURED',
          message: 'Object storage is not configured for user audio uploads.',
        },
      });
      return;
    }

    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = RecitationUploadIntentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid recitation upload intent.',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    const range = await resolveAyahRange(pool, parsed.data);
    if ('error' in range) {
      res.status(400).json({ error: { code: 'INVALID_AYAH_RANGE', message: range.error } });
      return;
    }

    const recitationId = crypto.randomUUID();
    const objectKey = generateSafeObjectKey('audio', parsed.data.fileName);
    const { url, expiresAt } = await createPresignedUploadUrl({
      objectKey,
      mimeType: parsed.data.mimeType,
      expiresInSeconds: 600,
    });

    await pool.query(
      `INSERT INTO recitations
       (id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, object_key, duration_ms, license_type, attribution_text)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'User Upload', ?)`,
      [
        recitationId,
        req.authUser!.userId,
        parsed.data.surahNumber,
        range.ayahStart,
        range.ayahEnd,
        parsed.data.reading,
        objectKey,
        parsed.data.durationMs,
        `User upload (${parsed.data.fileName.slice(0, 80)})`,
      ],
    );

    res.status(201).json({
      recitationId,
      objectKey,
      presignedPutUrl: url,
      expiresAt,
      retentionNotice: 'Uploaded audio is temporary and automatically expires after processing.',
    });
  } catch (err) {
    next(err);
  }
});

recitersRouter.post('/recitations/:recitationId/complete', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, object_key, duration_ms FROM recitations WHERE id = ? AND uploaded_by_user_id = ?',
      [req.params.recitationId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recitation upload not found.' } });
      return;
    }

    const objectKey = String(rows[0].object_key);
    const verified = await verifyUploadedObject(objectKey);
    if (!verified.exists) {
      res.status(404).json({
        error: { code: 'UPLOAD_NOT_FOUND', message: 'Audio file not found in storage.' },
      });
      return;
    }

    let durationMs = Number(rows[0].duration_ms);
    if (isLocalStorageDriver()) {
      const localPath = resolveLocalObjectPath(objectKey);
      const fd = await fs.open(localPath, 'r');
      const header = Buffer.alloc(16);
      await fd.read(header, 0, 16, 0);
      await fd.close();

      if (!hasValidAudioSignature(header)) {
        await deleteStoredObject(objectKey);
        await pool.query('DELETE FROM recitations WHERE id = ?', [req.params.recitationId]);
        res.status(400).json({
          error: {
            code: 'INVALID_AUDIO_SIGNATURE',
            message: 'Uploaded file failed audio signature validation (MP3, WAV, or M4A required).',
          },
        });
        return;
      }

      // Isolated ffprobe inspection when available
      try {
        const { stdout } = await execFileAsync(
          'ffprobe',
          ['-v', 'quiet', '-print_format', 'json', '-show_format', localPath],
          { timeout: 10000 },
        );
        const info = JSON.parse(stdout) as { format?: { duration?: string } };
        if (info.format?.duration) {
          const parsedMs = Math.round(Number(info.format.duration) * 1000);
          if (parsedMs > 0) {
            durationMs = parsedMs;
            await pool.query('UPDATE recitations SET duration_ms = ? WHERE id = ?', [
              durationMs,
              req.params.recitationId,
            ]);
          }
        }
      } catch {
        // ffprobe optional if not on PATH; magic signature already verified
      }
    }

    res.json({
      recitationId: req.params.recitationId,
      status: 'ready',
      durationMs,
      sizeBytes: verified.contentLength,
    });
  } catch (err) {
    next(err);
  }
});

recitersRouter.get('/recitations/:recitationId/stream-url', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, uploaded_by_user_id, object_key, external_stream_url
       FROM recitations WHERE id = ?`,
      [req.params.recitationId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Recitation not found.' } });
      return;
    }

    const r = rows[0];
    if (r.uploaded_by_user_id && String(r.uploaded_by_user_id) !== req.authUser!.userId) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied.' } });
      return;
    }

    if (r.object_key) {
      const { url, expiresAt } = await createPresignedDownloadUrl({
        objectKey: String(r.object_key),
        expiresInSeconds: 300,
      });
      res.json({ streamUrl: url, expiresAt });
      return;
    }

    if (r.external_stream_url) {
      res.json({ streamUrl: String(r.external_stream_url), expiresAt: null });
      return;
    }

    res.status(404).json({
      error: {
        code: 'NO_AUDIO_STREAM',
        message: 'No audio file is attached to this metadata-only dev sample record.',
      },
    });
  } catch (err) {
    next(err);
  }
});

recitersRouter.delete('/recitations/:recitationId', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, object_key FROM recitations WHERE id = ? AND uploaded_by_user_id = ?',
      [req.params.recitationId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User recitation not found.' } });
      return;
    }

    if (rows[0].object_key) {
      await deleteStoredObject(String(rows[0].object_key));
    }
    await pool.query('DELETE FROM recitations WHERE id = ?', [req.params.recitationId]);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

recitersRouter.post('/recitations/extract-from-video', requireAuth, requirePermission('upload_custom_audio'), async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const mediaId = typeof req.body?.mediaId === 'string' ? req.body.mediaId : '';
    const format = req.body?.format === 'wav' ? 'wav' : 'mp3';
    const surahNumber = Number(req.body?.surahNumber ?? 1);
    const reading = typeof req.body?.reading === 'string' ? req.body.reading.slice(0, 64) : 'hafs_an_asim';

    if (!mediaId) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'mediaId is required.' } });
      return;
    }
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'surahNumber must be 1–114.' } });
      return;
    }
    const range = await resolveAyahRange(pool, {
      surahNumber,
      ayahStart: Number(req.body?.ayahStart ?? 1),
      ayahEnd: Number(req.body?.ayahEnd ?? 1),
      fullSurah: req.body?.fullSurah === true,
    });
    if ('error' in range) {
      res.status(400).json({ error: { code: 'INVALID_AYAH_RANGE', message: range.error } });
      return;
    }
    const { ayahStart, ayahEnd } = range;

    const [mediaRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, object_key, asset_type FROM media_assets WHERE id = ? AND user_id = ? AND status != 'deleted'`,
      [mediaId, req.authUser!.userId],
    );
    if (mediaRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Uploaded video not found.' } });
      return;
    }

    if (!isLocalStorageDriver()) {
      res.status(501).json({
        error: { code: 'EXTRACTION_LOCAL_ONLY', message: 'Video extraction is currently supported in local storage mode.' },
      });
      return;
    }

    const inputPath = resolveLocalObjectPath(String(mediaRows[0].object_key));
    const recitationId = crypto.randomUUID();
    const outKey = generateSafeObjectKey('audio', `extracted.${format}`);
    const outPath = resolveLocalObjectPath(outKey);
    await fs.mkdir(path.dirname(outPath), { recursive: true });

    const ffmpegBin = await resolveMediaBin('ffmpeg');
    const ffprobeBin = await resolveMediaBin('ffprobe');

    const args =
      format === 'wav'
        ? ['-y', '-i', inputPath, '-vn', '-acodec', 'pcm_s16le', '-ar', '44100', '-ac', '2', outPath]
        : ['-y', '-i', inputPath, '-vn', '-acodec', 'libmp3lame', '-b:a', '192k', outPath];

    await execFileAsync(ffmpegBin, args, { timeout: 60000 });

    let durationMs = 30000;
    try {
      const { stdout } = await execFileAsync(
        ffprobeBin,
        ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', outPath],
        { timeout: 10000 },
      );
      const sec = Number.parseFloat(stdout.trim());
      if (Number.isFinite(sec) && sec > 0) {
        durationMs = Math.round(sec * 1000);
      }
    } catch {
      // Fallback duration if ffprobe unavailable
    }

    await pool.query(
      `INSERT INTO recitations
       (id, reciter_id, surah_number, ayah_start, ayah_end, reading, duration_ms, uploaded_by_user_id, object_key, license_type, attribution_text)
       VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, 'User Extracted Audio', 'Extracted from user-uploaded video')`,
      [recitationId, surahNumber, ayahStart, ayahEnd, reading, durationMs, req.authUser!.userId, outKey],
    );

    res.status(201).json({ recitationId, status: 'ready', format, durationMs });
  } catch (err) {
    next(err);
  }
});
