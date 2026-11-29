import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import type { Recitation, Reciter } from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  createPresignedUploadUrl,
  generateSafeObjectKey,
} from '../../providers/object-storage/r2.js';

export const recitersRouter = Router();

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

    const surahFilter = req.query.surahNumber ? Number(req.query.surahNumber) : null;
    const params: unknown[] = [];
    let where = 'WHERE r.uploaded_by_user_id IS NULL';
    if (surahFilter && Number.isInteger(surahFilter)) {
      where += ' AND r.surah_number = ?';
      params.push(surahFilter);
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.id, r.reciter_id, rec.name AS reciter_name, r.surah_number, r.ayah_start, r.ayah_end,
              r.reading, r.duration_ms, r.license_type, r.attribution_text, r.uploaded_by_user_id
       FROM recitations r
       LEFT JOIN reciters rec ON rec.id = r.reciter_id
       ${where}
       ORDER BY r.surah_number ASC, r.ayah_start ASC`,
      params,
    );

    const recitations: Recitation[] = rows.map((r) => ({
      id: String(r.id),
      reciterId: r.reciter_id ? String(r.reciter_id) : null,
      reciterName: r.reciter_name ? String(r.reciter_name) : null,
      surahNumber: Number(r.surah_number),
      ayahStart: Number(r.ayah_start),
      ayahEnd: Number(r.ayah_end),
      reading: String(r.reading),
      durationMs: Number(r.duration_ms),
      licenseType: String(r.license_type),
      attributionText: r.attribution_text ? String(r.attribution_text) : null,
      isUserUpload: r.uploaded_by_user_id !== null,
    }));

    res.json({ recitations });
  } catch (err) {
    next(err);
  }
});

const RecitationUploadIntentSchema = z.object({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(['audio/mpeg', 'audio/wav', 'audio/mp4']),
  sizeBytes: z.number().int().positive().max(100 * 1024 * 1024),
  surahNumber: z.number().int().min(1).max(114),
  ayahStart: z.number().int().min(1).max(286),
  ayahEnd: z.number().int().min(1).max(286),
  reading: z.string().min(1).max(64).default('hafs_an_asim'),
  durationMs: z.number().int().min(1000).max(600000),
});

recitersRouter.post('/recitations/upload-intent', requireAuth, async (req, res, next) => {
  try {
    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: {
          code: 'STORAGE_UNCONFIGURED',
          message: 'Private object storage (R2) is not configured for user audio uploads.',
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
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'User Upload', 'User-uploaded recitation audio (temporary)')`,
      [
        recitationId,
        req.authUser!.userId,
        parsed.data.surahNumber,
        parsed.data.ayahStart,
        parsed.data.ayahEnd,
        parsed.data.reading,
        objectKey,
        parsed.data.durationMs,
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
