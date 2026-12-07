import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import express, { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { UploadIntentRequestSchema, type MediaAssetItem } from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteStoredObject,
  generateSafeObjectKey,
  isLocalStorageDriver,
  resolveLocalObjectPath,
  verifyLocalObjectToken,
  verifyUploadedObject,
} from '../../providers/object-storage/r2.js';

export const mediaRouter = Router();

// Dev-only signed local upload/download endpoints (never active in production)
mediaRouter.put(
  '/local-upload',
  express.raw({ type: '*/*', limit: '250mb' }),
  async (req, res, next) => {
    try {
      if (!isLocalStorageDriver()) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not available.' } });
        return;
      }

      const key = typeof req.query.key === 'string' ? req.query.key : '';
      const exp = Number(req.query.exp);
      const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

      if (!key || !Number.isFinite(exp) || !sig || !verifyLocalObjectToken(key, exp, sig)) {
        res.status(403).json({
          error: { code: 'INVALID_SIGNATURE', message: 'Invalid or expired local upload signature.' },
        });
        return;
      }

      const destPath = resolveLocalObjectPath(key);
      await fs.mkdir(path.dirname(destPath), { recursive: true });
      const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from([]);
      await fs.writeFile(destPath, bodyBuffer);

      res.status(200).end();
    } catch (err) {
      next(err);
    }
  },
);

mediaRouter.get('/local-download', async (req, res, next) => {
  try {
    if (!isLocalStorageDriver()) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Endpoint not available.' } });
      return;
    }

    const key = typeof req.query.key === 'string' ? req.query.key : '';
    const exp = Number(req.query.exp);
    const sig = typeof req.query.sig === 'string' ? req.query.sig : '';

    if (!key || !Number.isFinite(exp) || !sig || !verifyLocalObjectToken(key, exp, sig)) {
      res.status(403).json({
        error: { code: 'INVALID_SIGNATURE', message: 'Invalid or expired local download signature.' },
      });
      return;
    }

    const filePath = resolveLocalObjectPath(key);
    res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
});

mediaRouter.use(requireAuth);

mediaRouter.get('/', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, asset_type, mime_type, size_bytes, status, expires_at, created_at,
              original_name, duration_ms, width, height, is_favorite
       FROM media_assets
       WHERE user_id = ? AND status NOT IN ('deleted')
       ORDER BY created_at DESC`,
      [req.authUser!.userId],
    );

    const media: MediaAssetItem[] = rows.map((r) => ({
      id: String(r.id),
      assetType: r.asset_type as MediaAssetItem['assetType'],
      mimeType: String(r.mime_type),
      sizeBytes: Number(r.size_bytes),
      status: String(r.status),
      expiresAt: new Date(r.expires_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      fileName: r.original_name ? String(r.original_name) : null,
      durationMs: r.duration_ms === null ? null : Number(r.duration_ms),
      width: r.width === null ? null : Number(r.width),
      height: r.height === null ? null : Number(r.height),
      isFavorite: Boolean(r.is_favorite),
    }));

    res.json({ media });
  } catch (err) {
    next(err);
  }
});

mediaRouter.post('/upload-intent', async (req, res, next) => {
  try {
    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: {
          code: 'STORAGE_UNCONFIGURED',
          message: 'Private object storage (R2) is not configured on this server.',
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

    const parsed = UploadIntentRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid upload intent request.',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    const mediaId = crypto.randomUUID();
    const objectKey = generateSafeObjectKey(parsed.data.assetType, parsed.data.fileName);
    const { url, expiresAt } = await createPresignedUploadUrl({
      objectKey,
      mimeType: parsed.data.mimeType,
      expiresInSeconds: 600,
    });

    const retentionExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await pool.query(
      `INSERT INTO media_assets (id, user_id, asset_type, object_key, original_name, mime_type, size_bytes, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_upload', ?)`,
      [
        mediaId,
        req.authUser!.userId,
        parsed.data.assetType,
        objectKey,
        displayFileName(parsed.data.fileName),
        parsed.data.mimeType,
        parsed.data.sizeBytes,
        retentionExpiresAt,
      ],
    );

    res.status(201).json({
      mediaId,
      objectKey,
      presignedPutUrl: url,
      expiresAt,
      retentionNotice:
        'Uploaded media is temporary by default and automatically expires 24 hours after processing.',
    });
  } catch (err) {
    next(err);
  }
});

mediaRouter.post('/:mediaId/complete', async (req, res, next) => {
  try {
    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: {
          code: 'STORAGE_UNCONFIGURED',
          message: 'Private object storage (R2) is not configured on this server.',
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

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, object_key FROM media_assets WHERE id = ? AND user_id = ?',
      [req.params.mediaId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media asset not found.' } });
      return;
    }

    const objectKey = String(rows[0].object_key);
    const verification = await verifyUploadedObject(objectKey);
    if (!verification.exists) {
      res.status(404).json({
        error: {
          code: 'UPLOAD_NOT_FOUND',
          message: 'Uploaded object was not found in private storage.',
        },
      });
      return;
    }

    await pool.query(`UPDATE media_assets SET status = 'ready' WHERE id = ?`, [req.params.mediaId]);

    res.status(200).json({
      mediaId: req.params.mediaId,
      objectKey,
      status: 'ready',
      sizeBytes: verification.contentLength,
      mimeType: verification.contentType,
    });
  } catch (err) {
    next(err);
  }
});

/** Display-only file name: basename, no control / path characters, max 200 chars. */
function displayFileName(raw: string): string {
  const base = String(raw).split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').trim();
  return (clean || 'file').slice(0, 200);
}

const MediaPatchSchema = z
  .object({
    isFavorite: z.boolean().optional(),
    fileName: z.string().min(1).max(200).optional(),
  })
  .strict();

/** Rename / favourite a media asset (owner only). */
mediaRouter.patch('/:mediaId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const parsed = MediaPatchSchema.safeParse(req.body);
    if (!parsed.success || Object.keys(parsed.data).length === 0) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Nothing valid to update.' } });
      return;
    }
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (parsed.data.isFavorite !== undefined) {
      sets.push('is_favorite = ?');
      vals.push(parsed.data.isFavorite);
    }
    if (parsed.data.fileName !== undefined) {
      sets.push('original_name = ?');
      vals.push(displayFileName(parsed.data.fileName));
    }
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE media_assets SET ${sets.join(', ')} WHERE id = ? AND user_id = ? AND status <> 'deleted'`,
      [...vals, req.params.mediaId, req.authUser!.userId],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media asset not found.' } });
      return;
    }
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

mediaRouter.delete('/:mediaId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, object_key FROM media_assets WHERE id = ? AND user_id = ?',
      [req.params.mediaId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media asset not found.' } });
      return;
    }

    if (isObjectStorageConfigured()) {
      await deleteStoredObject(String(rows[0].object_key)).catch(() => undefined);
    }
    await pool.query(`UPDATE media_assets SET status = 'deleted' WHERE id = ?`, [req.params.mediaId]);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

mediaRouter.get('/:mediaId/stream-url', async (req, res, next) => {
  try {
    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: { code: 'STORAGE_UNCONFIGURED', message: 'Object storage is not configured.' },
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

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, object_key, status FROM media_assets WHERE id = ? AND user_id = ? AND status != 'deleted'`,
      [req.params.mediaId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Media asset not found.' } });
      return;
    }

    const signed = await createPresignedDownloadUrl({
      objectKey: String(rows[0].object_key),
      expiresInSeconds: 900,
    });
    res.json({ streamUrl: signed.url, expiresAt: signed.expiresAt });
  } catch (err) {
    next(err);
  }
});
