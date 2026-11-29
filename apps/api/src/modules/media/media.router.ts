import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { UploadIntentRequestSchema, type MediaAssetItem } from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  createPresignedUploadUrl,
  deleteStoredObject,
  generateSafeObjectKey,
  verifyUploadedObject,
} from '../../providers/object-storage/r2.js';

export const mediaRouter = Router();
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
      `SELECT id, asset_type, mime_type, size_bytes, status, expires_at, created_at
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
      `INSERT INTO media_assets (id, user_id, asset_type, object_key, mime_type, size_bytes, status, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending_upload', ?)`,
      [
        mediaId,
        req.authUser!.userId,
        parsed.data.assetType,
        objectKey,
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
