import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './modules/health/health.router.js';
import { mediaRouter } from './modules/media/media.router.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));

  app.use('/api/v1', healthRouter);
  app.use('/api/v1/media', mediaRouter);

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'AI Quran Reels Creator API',
        version: '0.1.0',
        description: 'Platform-independent REST API for Web and future Mobile clients.',
      },
      paths: {
        '/api/v1/health': {
          get: { summary: 'System, MySQL, and Object Storage health check' },
        },
        '/api/v1/media/upload-intent': {
          post: { summary: 'Request a short-lived presigned URL for direct-to-storage upload' },
        },
        '/api/v1/media/{mediaId}/complete': {
          post: { summary: 'Confirm direct-to-storage upload completion' },
        },
      },
    });
  });

  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Endpoint not found.',
      },
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({
      error: {
        code: 'INTERNAL_SERVER_ERROR',
        message: 'An unexpected internal error occurred.',
      },
    });
  });

  return app;
}
