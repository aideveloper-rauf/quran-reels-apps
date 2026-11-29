import crypto from 'node:crypto';
import { Router } from 'express';
import { UploadIntentRequestSchema } from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import {
  createPresignedUploadUrl,
  generateSafeObjectKey,
  verifyUploadedObject,
} from '../../providers/object-storage/r2.js';

export const mediaRouter = Router();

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

    res.status(201).json({
      mediaId,
      objectKey,
      presignedPutUrl: url,
      expiresAt,
      retentionNotice:
        'Uploaded media is temporary by default and automatically expires after processing/retention window.',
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

    const objectKey = typeof req.body?.objectKey === 'string' ? req.body.objectKey : '';
    if (!objectKey.startsWith('uploads/')) {
      res.status(400).json({
        error: {
          code: 'INVALID_OBJECT_KEY',
          message: 'A valid uploads/ objectKey is required.',
        },
      });
      return;
    }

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

    res.status(200).json({
      mediaId: req.params.mediaId,
      objectKey,
      status: 'uploaded',
      sizeBytes: verification.contentLength,
      mimeType: verification.contentType,
    });
  } catch (err) {
    next(err);
  }
});
