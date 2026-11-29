import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { adminRouter } from './modules/admin/admin.router.js';
import { authRouter } from './modules/auth/auth.router.js';
import { healthRouter } from './modules/health/health.router.js';
import { mediaRouter } from './modules/media/media.router.js';
import { quranRouter } from './modules/quran/quran.router.js';
import { usersRouter } from './modules/users/users.router.js';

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

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1', usersRouter);
  app.use('/api/v1/quran', quranRouter);
  app.use('/api/v1/media', mediaRouter);
  app.use('/api/v1/admin', adminRouter);

  app.get('/api/v1/openapi.json', (_req, res) => {
    res.json({
      openapi: '3.1.0',
      info: {
        title: 'AI Quran Reels Creator API',
        version: '0.2.0',
        description: 'Platform-independent REST API for Web and future Mobile clients.',
      },
      paths: {
        '/api/v1/health': { get: { summary: 'System, MySQL, and Object Storage health check' } },
        '/api/v1/auth/register': { post: { summary: 'Register a new creator account' } },
        '/api/v1/auth/login': { post: { summary: 'Authenticate and receive access + refresh tokens' } },
        '/api/v1/auth/refresh': { post: { summary: 'Rotate refresh token and issue new access token' } },
        '/api/v1/auth/logout': { post: { summary: 'Revoke refresh token' } },
        '/api/v1/me': { get: { summary: 'Get authenticated user profile and preferences' } },
        '/api/v1/me/preferences': { patch: { summary: 'Update user language, theme, or default edition' } },
        '/api/v1/quran/editions': { get: { summary: 'List approved active Quran editions' } },
        '/api/v1/quran/surahs': { get: { summary: 'List all 114 Surahs metadata' } },
        '/api/v1/quran/surahs/{surahNumber}/ayahs': {
          get: { summary: 'Get canonical Ayahs, word tokens, and translations for a Surah' },
        },
        '/api/v1/quran/search': { get: { summary: 'Search canonical Ayahs using normalized Arabic index' } },
        '/api/v1/media/upload-intent': {
          post: { summary: 'Request a short-lived presigned URL for direct-to-storage upload' },
        },
        '/api/v1/media/{mediaId}/complete': {
          post: { summary: 'Confirm direct-to-storage upload completion' },
        },
        '/api/v1/admin/editions': { get: { summary: 'Admin: list all Quran editions' } },
        '/api/v1/admin/editions/{editionId}': { patch: { summary: 'Admin: approve or activate Quran edition' } },
      },
    });
  });

  app.use((_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Endpoint not found.' },
    });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[API Error]', err);
    res.status(500).json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected internal error occurred.' },
    });
  });

  return app;
}
