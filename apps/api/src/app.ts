import { newsletterRouter } from './modules/newsletter/newsletter.router.js';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import { filesRouter } from './modules/media/files.router.js';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { ZodError } from 'zod';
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
import { discoverRouter } from './modules/discover/discover.router.js';
import { communityRouter } from './modules/community/community.router.js';
import { statsRouter } from './modules/stats/stats.router.js';
import { siteContentRouter } from './modules/site-content/site-content.router.js';
import { contentRouter } from './modules/content/content.router.js';
import { designAiRouter } from './modules/design-ai/design-ai.router.js';
import { templatesRouter } from './modules/templates/templates.router.js';
import { translationsRouter } from './modules/translations/translations.router.js';
import { usersRouter } from './modules/users/users.router.js';
import { verificationRouter } from './modules/verification/verification.router.js';

export function createApp() {
  const app = express();

  // Behind a reverse proxy / load balancer (Nginx, Cloudflare, Hostinger) the client IP
  // arrives in X-Forwarded-For; rate limiting and audit logs need the real IP.
  if (env.TRUST_PROXY) {
    app.set('trust proxy', env.TRUST_PROXY === 'true' ? 1 : env.TRUST_PROXY);
  }
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    }),
  );
  // Large base64 payloads are only accepted on admin import/upload routes.
  app.use('/api/v1/admin', express.json({ limit: '75mb' }));
  app.use(express.json({ limit: '15mb' }));

  const tooMany = { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many requests from your network. Please wait a few minutes and try again.' } };

  // Every page view asks once whether a session exists. That must never use up the allowance for signing in:
  // people behind one address (a family, an office, a mobile network) locked each other out of login.
  // The token it carries is long and random, so there is nothing to guess here.
  const REFRESH = '/api/v1/auth/refresh';
  const isRefresh = (req: Request) => req.originalUrl.split('?')[0].replace(/\/+$/, '').toLowerCase() === REFRESH;
  const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 3000 : 20000,
    standardHeaders: true,
    legacyHeaders: false,
    message: tooMany,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 120 : 2000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: isRefresh,
    message: tooMany,
  });

  // Strict brute-force protection for credential endpoints (per IP, failed attempts only).
  const credentialLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 10 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true,
    message: {
      error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many attempts. Please wait 15 minutes and try again.' },
    },
  });

  // Email-sending endpoints: limit every request (not just failures) to prevent mail bombing.
  const emailFlowLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 5 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many requests. Please try again in an hour.' },
    },
  });

  const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: env.NODE_ENV === 'production' ? 600 : 5000,
    standardHeaders: true,
    legacyHeaders: false,
    skip: isRefresh,
    message: tooMany,
  });

  // Discover proxies a free third-party service: keep per-IP traffic modest so we stay a fair user.
  const discoverLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: env.NODE_ENV === 'production' ? 90 : 1000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many Quran lookups. Please wait a minute.' } },
  });

  // Page views have their own limit, so counting never uses up a visitor's normal API allowance.
  // Before the request limit: a video is read in many small parts. Every link is signed.
  app.use('/api/v1/files', filesRouter);
  app.use('/api/v1/stats', statsRouter);
  app.use(REFRESH, refreshLimiter);
  app.use('/api/v1', apiLimiter);
  app.use('/api/v1', healthRouter);
  app.use('/api/v1/auth/login', credentialLimiter);
  app.use('/api/v1/auth/mfa', credentialLimiter);
  app.use('/api/v1/auth/register', credentialLimiter);
  app.use('/api/v1/auth/reset-password', credentialLimiter);
  app.use('/api/v1/auth/change-password', credentialLimiter);
  app.use('/api/v1/auth/forgot-password', emailFlowLimiter);
  app.use('/api/v1/auth/resend-verification', emailFlowLimiter);
  app.use('/api/v1/auth', authLimiter, authRouter);
  app.use('/api/v1', usersRouter);
  app.use('/api/v1/quran', quranRouter);
  app.use('/api/v1/discover', discoverLimiter, discoverRouter);
  app.use('/api/v1/content', discoverLimiter, contentRouter);
  app.use('/api/v1/site-content', siteContentRouter);
  // Subscribing sends a confirmation email: same limit as the other email-sending routes.
  app.use('/api/v1/newsletter/subscribe', emailFlowLimiter);
  app.use('/api/v1/newsletter', express.urlencoded({ extended: false, limit: '2kb' }), newsletterRouter);
  app.use('/api/v1/community', communityRouter);
  app.use('/api/v1/translations', translationsRouter);
  app.use('/api/v1', recitersRouter);
  app.use('/api/v1', designAiRouter);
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
        '/api/v1/auth/forgot-password': { post: { summary: 'Email a one-time password reset link' } },
        '/api/v1/auth/reset-password': { post: { summary: 'Set a new password using a reset token' } },
        '/api/v1/auth/verify-email': { post: { summary: 'Verify email address using a token' } },
        '/api/v1/auth/resend-verification': { post: { summary: 'Resend the email verification link' } },
        '/api/v1/auth/change-password': { post: { summary: 'Change password (signed in)' } },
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
        '/api/v1/discover/status': { get: { summary: 'Qurani.ai integration status, cache stats and attribution' } },
        '/api/v1/discover/editions': { get: { summary: 'List Qurani.ai editions by format (text|audio), type or language' } },
        '/api/v1/discover/languages': { get: { summary: 'List languages that have editions' } },
        '/api/v1/discover/reciters': { get: { summary: 'List reciters (audio editions grouped per reciter)' } },
        '/api/v1/discover/ayah/{reference}': { get: { summary: 'One ayah (global number or surah:ayah) in up to 5 editions' } },
        '/api/v1/discover/ayah/random': { get: { summary: 'Random ayah in the requested editions' } },
        '/api/v1/discover/tajweed/{reference}': { get: { summary: 'Word-level tajweed rules for an ayah' } },
        '/api/v1/discover/{kind}/{number}': {
          get: { summary: 'Passage by surah | juz | hizb | hizb-quarter | page | manzil | ruku in one edition' },
        },
        '/api/v1/discover/sajdas': { get: { summary: 'All sajda (prostration) ayahs' } },
        '/api/v1/discover/search': { get: { summary: 'Exact or fuzzy Quran text search (Arabic or translation), paginated' } },
        '/api/v1/discover/audio': { get: { summary: 'Per-ayah and whole-surah audio URLs for a reciter and ayah range' } },
        '/api/v1/community/posts': {
          get: { summary: 'Community posts: by topic, kind, words, newest, most liked or unanswered' },
          post: { summary: 'Write a question or discussion (signed in)' },
        },
        '/api/v1/community/posts/{postId}': { get: { summary: 'One community post with its answers' } },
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
    const status = (err as { status?: number; type?: string })?.status;
    if (status === 413) {
      res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large.' } });
      return;
    }
    if (status === 400 && (err as { type?: string }).type === 'entity.parse.failed') {
      res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Request body is not valid JSON.' } });
      return;
    }
    const sqlCode = (err as { code?: string })?.code;
    if (sqlCode === 'ER_NO_REFERENCED_ROW_2' || sqlCode === 'ER_NO_REFERENCED_ROW') {
      res.status(400).json({
        error: { code: 'INVALID_REFERENCE', message: 'A referenced item (translation, template, media or recitation) does not exist.' },
      });
      return;
    }
    if (err instanceof ZodError) {
      const issue = err.issues[0];
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: issue ? `Invalid value for "${issue.path.join('.') || 'input'}": ${issue.message}` : 'Invalid input.',
        },
      });
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected internal error occurred.' },
    });
  });

  return app;
}
