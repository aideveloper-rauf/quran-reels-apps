import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/editions', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, code, name, reading, script_type, source_name, license_name, version, is_approved, is_active, is_demo_sample, created_at
       FROM quran_editions
       ORDER BY created_at DESC`,
    );

    res.json({ editions: rows });
  } catch (err) {
    next(err);
  }
});

const EditionUpdateSchema = z.object({
  isApproved: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

adminRouter.patch('/editions/:editionId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = EditionUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid edition update payload.' },
      });
      return;
    }

    const updates: string[] = [];
    const values: unknown[] = [];
    if (parsed.data.isApproved !== undefined) {
      updates.push('is_approved = ?');
      values.push(parsed.data.isApproved);
    }
    if (parsed.data.isActive !== undefined) {
      updates.push('is_active = ?');
      values.push(parsed.data.isActive);
    }

    if (updates.length > 0) {
      values.push(req.params.editionId);
      await pool.query(`UPDATE quran_editions SET ${updates.join(', ')} WHERE id = ?`, values);

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'admin.edition.update', 'quran_edition', ?, ?, ?)`,
        [req.authUser!.userId, req.params.editionId, JSON.stringify(parsed.data), req.ip ?? null],
      );
    }

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/jobs', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, status, progress_pct, attempts, error_message, created_at, updated_at
       FROM render_jobs ORDER BY created_at DESC LIMIT 50`,
    );
    res.json({ jobs: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, actor_user_id, action, target_type, target_id, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT 100`,
    );
    res.json({ logs: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/health-summary', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [[usersCount], [projectsCount], [queuedRenders], [activeMedia]] = await Promise.all([
      pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count FROM users'),
      pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count FROM projects'),
      pool.query<mysql.RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM render_jobs WHERE status IN ('queued', 'processing')",
      ),
      pool.query<mysql.RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM media_assets WHERE status NOT IN ('deleted', 'expired')",
      ),
    ]);

    res.json({
      summary: {
        users: Number(usersCount[0]?.count ?? 0),
        projects: Number(projectsCount[0]?.count ?? 0),
        activeRenderJobs: Number(queuedRenders[0]?.count ?? 0),
        activeMediaAssets: Number(activeMedia[0]?.count ?? 0),
      },
    });
  } catch (err) {
    next(err);
  }
});
