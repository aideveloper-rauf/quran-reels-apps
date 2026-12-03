import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { adminRouter } from './modules/admin/admin.router.js';
import { alignmentRouter } from './modules/alignment/alignment.router.js';
import { authRouter } from './modules/auth/auth.router.js';
import { editorRouter } from './modules/editor/editor.router.js';
import { healthRouter } from './modules/health/health.router.js';
import { mediaRouter } from './modules/media/media.router.js';
import { projectsRouter } from './modules/projects/projects.router.js';
import { quranRouter } from './modules/quran/quran.router.js';
import { recitersRouter } from './modules/reciters/reciters.router.js';
import { renderingRouter } from './modules/rendering/rendering.router.js';
import { templatesRouter } from './modules/templates/templates.router.js';
import { translationsRouter } from './modules/translations/translations.router.js';
import { usersRouter } from './modules/users/users.router.js';
import { verificationRouter } from './modules/verification/verification.router.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '50mb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 120 : 2000,
    standardHeaders: true,
    legacyHeaders: false,
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 600 : 5000,
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use('/api/v1', apiLimiter, healthRouter);
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1', usersRouter);
  app.use('/api/v1/quran', quranRouter);
  app.use('/api/v1/translations', translationsRouter);
  app.use('/api/v1', recitersRouter);
  app.use('/api/v1/templates', templatesRouter);
  app.use('/api/v1/projects', projectsRouter);
  app.use('/api/v1', alignmentRouter);
  app.use('/api/v1', verificationRouter);
  app.use('/api/v1', editorRouter);
  app.use('/api/v1', renderingRouter);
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
        '/api/v1/me': {
          get: { summary: 'Get authenticated user profile and preferences' },
          delete: { summary: 'Delete authenticated user account' },
        },
        '/api/v1/me/export': { get: { summary: 'Export user account and project metadata' } },
        '/api/v1/reports/abuse': { post: { summary: 'Submit content/integrity abuse report' } },
        '/api/v1/me/preferences': { patch: { summary: 'Update user language, theme, or default edition' } },
        '/api/v1/quran/editions': { get: { summary: 'List approved active Quran editions' } },
        '/api/v1/quran/surahs': { get: { summary: 'List all 114 Surahs metadata' } },
        '/api/v1/quran/surahs/{surahNumber}/ayahs': {
          get: { summary: 'Get canonical Ayahs, word tokens, and translations for a Surah' },
        },
        '/api/v1/quran/search': { get: { summary: 'Search canonical Ayahs using normalized Arabic index' } },
        '/api/v1/translations': { get: { summary: 'List approved attributed translations' } },
        '/api/v1/media': { get: { summary: 'List user temporary media assets' } },
        '/api/v1/exports': { get: { summary: 'List user rendered exports' } },
        '/api/v1/reciters': { get: { summary: 'List active reciter profiles' } },
        '/api/v1/recitations': { get: { summary: 'List licensed recitation metadata' } },
        '/api/v1/recitations/upload-intent': { post: { summary: 'Request presigned URL for user audio upload' } },
        '/api/v1/projects': {
          get: { summary: 'List user projects' },
          post: { summary: 'Create a new Quran Reel project' },
        },
        '/api/v1/projects/{projectId}/alignment': { post: { summary: 'Submit word-level audio alignment job' } },
        '/api/v1/alignment/{jobId}': { get: { summary: 'Get word timings and confidence scores' } },
        '/api/v1/alignment/{jobId}/corrections': { post: { summary: 'Save manual word timing corrections and approve' } },
        '/api/v1/templates': { get: { summary: 'List active 9:16 templates' } },
        '/api/v1/projects/{projectId}/verify': { post: { summary: 'Run deterministic Quran & timing verification gate' } },
        '/api/v1/projects/{projectId}/verification': { get: { summary: 'Get latest verification report' } },
        '/api/v1/projects/{projectId}/render': { post: { summary: 'Queue FFmpeg render job (requires passing verification)' } },
        '/api/v1/render-jobs/{jobId}': { get: { summary: 'Get render job status and export link info' } },
        '/api/v1/exports/{exportId}/download': { get: { summary: 'Get short-lived signed download URL for completed export' } },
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
