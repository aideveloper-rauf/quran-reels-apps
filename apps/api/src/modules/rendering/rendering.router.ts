import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import type {
  ExportItem,
  RenderHistoryItem,
  RenderJobStatusResponse,
  RendererCapabilities,
} from '@quran-reels/shared-types';
import { isObjectStorageConfigured } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { ARABIC_FONTS } from '@quran-reels/scene';
import { requireAuth } from '../../middleware/auth.js';
import { createPresignedDownloadUrl } from '../../providers/object-storage/r2.js';
import { ensureRenderWorker, renderWorkerAlive } from '../../lib/render-supervisor.js';

/** Resolutions above Full HD require the `export_4k` permission. */
export const HIGH_RES_RESOLUTIONS = new Set(['1440p', '2160p']);

export const RENDERER_CAPABILITIES: RendererCapabilities = {
  aspectRatios: ['9:16', '1:1', '16:9'],
  resolutions: ['720p', '1080p', '1440p', '2160p'],
  frameRates: [24, 30, 60],
  minDurationSec: 30,
  maxDurationSec: 180,
  outputFormats: ['mp4'],
  videoCodecs: ['h264'],
  audioCodecs: ['aac'],
  arabicFonts: ARABIC_FONTS.map((f) => f.family),
};

export const renderingRouter = Router();

renderingRouter.get('/rendering/capabilities', (_req, res) => {
  res.json({ capabilities: RENDERER_CAPABILITIES });
});

renderingRouter.post('/projects/:projectId/render', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const projectId = req.params.projectId;
    const idempotencyKey =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key'].trim()
        : null;

    if (idempotencyKey) {
      const [existing] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT rj.id, rj.project_id, rj.status, rj.progress_pct
         FROM render_jobs rj
         INNER JOIN projects p ON p.id = rj.project_id AND p.user_id = ?
         WHERE rj.idempotency_key = ?`,
        [userId, idempotencyKey],
      );
      if (existing.length > 0) {
        res.status(200).json({
          jobId: String(existing[0].id),
          projectId: String(existing[0].project_id),
          status: String(existing[0].status),
          progressPct: Number(existing[0].progress_pct),
          idempotentReplay: true,
        });
        return;
      }
    }

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, template_id, settings_json FROM projects WHERE id = ? AND user_id = ?',
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    let projSettings: Record<string, unknown> = {};
    try {
      projSettings =
        typeof projRows[0].settings_json === 'string'
          ? (JSON.parse(projRows[0].settings_json) as Record<string, unknown>)
          : ((projRows[0].settings_json ?? {}) as Record<string, unknown>);
    } catch {
      projSettings = {};
    }
    const requestedResolution = String(projSettings.resolution ?? '1080p');
    if (
      HIGH_RES_RESOLUTIONS.has(requestedResolution) &&
      !req.authUser!.roles.includes('admin') &&
      !req.authUser!.permissions.includes('export_4k')
    ) {
      res.status(403).json({
        error: {
          code: 'PERMISSION_DENIED',
          message: `${requestedResolution === '2160p' ? '4K' : '2K'} export is not enabled for your account. Choose 1080p or ask an administrator for 4K access.`,
        },
      });
      return;
    }

    // Fair-use control: limit concurrent active render jobs per user
    const [activeJobs] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS active_count
       FROM render_jobs rj
       INNER JOIN projects p ON p.id = rj.project_id
       WHERE p.user_id = ? AND rj.status IN ('queued', 'processing', 'verifying')`,
      [userId],
    );
    if (Number(activeJobs[0]?.active_count ?? 0) >= 2) {
      res.status(429).json({
        error: {
          code: 'CONCURRENT_RENDER_LIMIT',
          message: 'Maximum of 2 concurrent render jobs allowed per user on the free tier.',
        },
      });
      return;
    }

    // Export Gate: Require a passing verification report
    const [verifyRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, passed, summary_message FROM verification_reports
       WHERE project_id = ? ORDER BY created_at DESC LIMIT 1`,
      [projectId],
    );
    if (verifyRows.length === 0 || !verifyRows[0].passed) {
      res.status(409).json({
        error: {
          code: 'VERIFICATION_GATE_BLOCKED',
          message:
            verifyRows[0]?.summary_message ??
            'Project must pass deterministic verification before rendering.',
        },
      });
      return;
    }

    const templateId =
      typeof req.body?.templateId === 'string'
        ? req.body.templateId
        : projRows[0].template_id
          ? String(projRows[0].template_id)
          : 'dark-luxury-v1';

    const jobId = crypto.randomUUID();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'UPDATE projects SET template_id = ?, status = ? WHERE id = ?',
        [templateId, 'rendering', projectId],
      );
      await conn.query(
        `INSERT INTO render_jobs (id, project_id, idempotency_key, status, progress_pct)
         VALUES (?, ?, ?, 'queued', 0)`,
        [jobId, projectId, idempotencyKey],
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    void ensureRenderWorker();
    res.status(202).json({
      jobId,
      projectId,
      templateId,
      status: 'queued',
      progressPct: 0,
    });
  } catch (err) {
    next(err);
  }
});

renderingRouter.get('/render-jobs/:jobId', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT rj.id, rj.project_id, rj.status, rj.progress_pct, rj.error_message, rj.updated_at, rj.created_at,
              e.id AS export_id, e.expires_at AS export_expires_at
       FROM render_jobs rj
       INNER JOIN projects p ON p.id = rj.project_id AND p.user_id = ?
       LEFT JOIN exports e ON e.render_job_id = rj.id
       WHERE rj.id = ?`,
      [req.authUser!.userId, req.params.jobId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Render job not found.' } });
      return;
    }

    const r = rows[0];
    let queuePosition: number | null = null;
    let renderEngineOnline = true;
    if (r.status === 'queued') {
      const [ahead] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) AS n FROM render_jobs WHERE status = 'queued' AND created_at < ?`,
        [r.created_at],
      );
      queuePosition = Number(ahead[0]?.n ?? 0);
      renderEngineOnline = await renderWorkerAlive(pool).catch(() => false);
      // Waiting with no engine: start one (development / autostart setups).
      if (!renderEngineOnline) void ensureRenderWorker();
    }
    const payload: RenderJobStatusResponse = {
      id: String(r.id),
      projectId: String(r.project_id),
      status: r.status as RenderJobStatusResponse['status'],
      progressPct: Number(r.progress_pct),
      errorMessage: r.error_message ? String(r.error_message) : null,
      exportId: r.export_id ? String(r.export_id) : null,
      exportExpiresAt: r.export_expires_at ? new Date(r.export_expires_at).toISOString() : null,
      updatedAt: new Date(r.updated_at).toISOString(),
      queuePosition,
      renderEngineOnline,
    };

    res.json({ renderJob: payload });
  } catch (err) {
    next(err);
  }
});

renderingRouter.get('/exports/:exportId/download', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    if (!isObjectStorageConfigured()) {
      res.status(503).json({
        error: { code: 'STORAGE_UNCONFIGURED', message: 'Object storage is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT e.id, e.object_key, e.expires_at, vr.passed AS verification_passed
       FROM exports e
       INNER JOIN projects p ON p.id = e.project_id AND p.user_id = ?
       INNER JOIN verification_reports vr ON vr.id = e.verification_report_id
       WHERE e.id = ?`,
      [req.authUser!.userId, req.params.exportId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Export not found.' } });
      return;
    }

    const exp = rows[0];
    if (!exp.verification_passed) {
      res.status(403).json({
        error: {
          code: 'VERIFICATION_GATE_BLOCKED',
          message: 'Export is blocked because verification did not pass.',
        },
      });
      return;
    }

    if (new Date(exp.expires_at) <= new Date()) {
      res.status(410).json({
        error: { code: 'EXPORT_EXPIRED', message: 'This temporary export has expired.' },
      });
      return;
    }

    // ?download=1 (optionally &name=...): a link the browser saves as a file, opened directly
    // (fetching R2 from the page is blocked by the browser's cross-site rules).
    const asFile = req.query.download === '1';
    const name = typeof req.query.name === 'string' ? req.query.name.slice(0, 80) : 'quran-video';
    const { url, expiresAt } = await createPresignedDownloadUrl({
      objectKey: String(exp.object_key),
      expiresInSeconds: 300,
      downloadFileName: asFile ? `${name.replace(/\.mp4$/i, '')}.mp4` : undefined,
    });

    res.json({
      exportId: String(exp.id),
      downloadUrl: url,
      urlExpiresAt: expiresAt,
      fileExpiresAt: new Date(exp.expires_at).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * My Exports: every render job of the user's projects (queued → completed / failed) with its
 * project context (Surah range, reciter, format) and the export file when there is one.
 */
renderingRouter.get('/render-jobs', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT rj.id AS job_id, rj.project_id, rj.status, rj.progress_pct, rj.error_message,
              rj.created_at, rj.updated_at,
              p.title AS project_title, p.template_id, p.settings_json,
              rc.name AS reciter_name,
              (SELECT MIN(pv.surah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS surah_number,
              (SELECT MIN(pv.ayah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS ayah_start,
              (SELECT MAX(pv.ayah_number) FROM project_verses pv WHERE pv.project_id = p.id) AS ayah_end,
              e.id AS export_id, e.size_bytes, e.duration_ms, e.expires_at AS export_expires_at, e.is_favorite
       FROM render_jobs rj
       INNER JOIN projects p ON p.id = rj.project_id AND p.user_id = ?
       LEFT JOIN recitations r ON r.id = p.recitation_id
       LEFT JOIN reciters rc ON rc.id = r.reciter_id
       LEFT JOIN exports e ON e.render_job_id = rj.id
       ORDER BY rj.created_at DESC
       LIMIT 500`,
      [req.authUser!.userId],
    );
    const surahNumbers = [...new Set(rows.map((r) => Number(r.surah_number)).filter((n) => n > 0))];
    const surahNames = new Map<number, string>();
    if (surahNumbers.length) {
      const [srows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT surah_number, name_transliteration FROM quran_surahs WHERE surah_number IN (?)',
        [surahNumbers],
      );
      for (const s of srows) surahNames.set(Number(s.surah_number), String(s.name_transliteration));
    }
    const items: RenderHistoryItem[] = rows.map((r) => {
      let settings: Record<string, unknown> = {};
      try {
        settings = typeof r.settings_json === 'string' ? JSON.parse(r.settings_json) : (r.settings_json ?? {});
      } catch {
        settings = {};
      }
      const surah = r.surah_number ? Number(r.surah_number) : null;
      return {
        jobId: String(r.job_id),
        projectId: String(r.project_id),
        projectTitle: String(r.project_title),
        status: r.status as RenderHistoryItem['status'],
        progressPct: Number(r.progress_pct),
        errorMessage: r.error_message ? String(r.error_message).slice(0, 300) : null,
        surahNumber: surah,
        surahName: surah ? surahNames.get(surah) ?? null : null,
        ayahStart: r.ayah_start ? Number(r.ayah_start) : null,
        ayahEnd: r.ayah_end ? Number(r.ayah_end) : null,
        reciterName: r.reciter_name ? String(r.reciter_name) : null,
        aspectRatio: typeof settings.aspectRatio === 'string' ? settings.aspectRatio : '9:16',
        resolution: typeof settings.resolution === 'string' ? settings.resolution : '1080p',
        fps: typeof settings.fps === 'number' ? settings.fps : 30,
        templateId: r.template_id ? String(r.template_id) : null,
        exportId: r.export_id ? String(r.export_id) : null,
        sizeBytes: r.size_bytes === null || r.size_bytes === undefined ? null : Number(r.size_bytes),
        durationMs: r.duration_ms === null || r.duration_ms === undefined ? null : Number(r.duration_ms),
        exportExpiresAt: r.export_expires_at ? new Date(r.export_expires_at).toISOString() : null,
        isFavorite: Boolean(r.is_favorite),
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    });
    res.json({ renders: items });
  } catch (err) {
    next(err);
  }
});

const ExportPatchSchema = z.object({ isFavorite: z.boolean() }).strict();

renderingRouter.patch('/exports/:exportId', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const parsed = ExportPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid export update.' } });
      return;
    }
    const [result] = await pool.query<mysql.ResultSetHeader>(
      `UPDATE exports e INNER JOIN projects p ON p.id = e.project_id AND p.user_id = ?
       SET e.is_favorite = ? WHERE e.id = ?`,
      [req.authUser!.userId, parsed.data.isFavorite, req.params.exportId],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Export not found.' } });
      return;
    }
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

renderingRouter.get('/exports', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT e.id, e.project_id, p.title AS project_title, e.size_bytes, e.duration_ms,
              vr.passed AS verification_passed, e.expires_at, e.created_at, e.is_favorite
       FROM exports e
       INNER JOIN projects p ON p.id = e.project_id AND p.user_id = ?
       INNER JOIN verification_reports vr ON vr.id = e.verification_report_id
       ORDER BY e.created_at DESC`,
      [req.authUser!.userId],
    );

    const exportsList: ExportItem[] = rows.map((r) => ({
      id: String(r.id),
      projectId: String(r.project_id),
      projectTitle: String(r.project_title),
      sizeBytes: Number(r.size_bytes),
      durationMs: Number(r.duration_ms),
      verificationPassed: Boolean(r.verification_passed),
      expiresAt: new Date(r.expires_at).toISOString(),
      createdAt: new Date(r.created_at).toISOString(),
      isFavorite: Boolean(r.is_favorite),
    }));

    res.json({ exports: exportsList });
  } catch (err) {
    next(err);
  }
});

renderingRouter.post('/render-jobs/:jobId/cancel', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT rj.id, rj.status
       FROM render_jobs rj
       INNER JOIN projects p ON p.id = rj.project_id AND p.user_id = ?
       WHERE rj.id = ?`,
      [req.authUser!.userId, req.params.jobId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Render job not found.' } });
      return;
    }

    await pool.query(
      `UPDATE render_jobs SET status = 'failed', error_message = 'Cancelled by user' WHERE id = ? AND status IN ('queued', 'processing')`,
      [req.params.jobId],
    );
    res.json({ jobId: req.params.jobId, status: 'cancelled' });
  } catch (err) {
    next(err);
  }
});

renderingRouter.post('/render-jobs/:jobId/retry', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT rj.id, rj.project_id, rj.status
       FROM render_jobs rj
       INNER JOIN projects p ON p.id = rj.project_id AND p.user_id = ?
       WHERE rj.id = ?`,
      [req.authUser!.userId, req.params.jobId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Render job not found.' } });
      return;
    }

    await pool.query(
      `UPDATE render_jobs SET status = 'queued', progress_pct = 0, error_message = NULL WHERE id = ?`,
      [req.params.jobId],
    );
    void ensureRenderWorker();
    res.json({ jobId: req.params.jobId, status: 'queued', progressPct: 0 });
  } catch (err) {
    next(err);
  }
});
