import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { UserPreferencesUpdateSchema } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { noteMemberLang } from '../../lib/newsletter/service.js';
import { invalidateUserAccessCache, requireAuth } from '../../middleware/auth.js';

export const usersRouter = Router();

usersRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const [userRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, email, display_name, email_verified_at FROM users WHERE id = ? AND is_active = TRUE',
      [userId],
    );
    if (userRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'User not found.' } });
      return;
    }

    const [prefRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT ui_language, theme, default_quran_edition_id FROM user_preferences WHERE user_id = ?',
      [userId],
    );
    const pref = prefRows[0];

    res.json({
      id: String(userRows[0].id),
      email: String(userRows[0].email),
      displayName: String(userRows[0].display_name),
      roles: req.authUser!.roles,
      permissions: req.authUser!.permissions,
      emailVerified: Boolean(userRows[0].email_verified_at),
      preferences: {
        uiLanguage: pref ? String(pref.ui_language) : 'en',
        theme: pref?.theme ?? 'dark',
        defaultQuranEditionId: pref?.default_quran_edition_id ?? null,
      },
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me/preferences', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = UserPreferencesUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid preferences payload.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const updates: string[] = [];
    const values: unknown[] = [];

    if (parsed.data.uiLanguage !== undefined) {
      updates.push('ui_language = ?');
      values.push(parsed.data.uiLanguage);
    }
    if (parsed.data.theme !== undefined) {
      updates.push('theme = ?');
      values.push(parsed.data.theme);
    }
    if (parsed.data.defaultQuranEditionId !== undefined) {
      updates.push('default_quran_edition_id = ?');
      values.push(parsed.data.defaultQuranEditionId);
    }

    if (updates.length > 0) {
      values.push(userId);
      await pool.query(`UPDATE user_preferences SET ${updates.join(', ')} WHERE user_id = ?`, values);
    }
    if (parsed.data.uiLanguage !== undefined) await noteMemberLang(pool, userId, parsed.data.uiLanguage).catch(() => undefined);

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/me/export', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const [[userRows], [prefRows], [projectRows], [postRows], [answerRows]] = await Promise.all([
      pool.query<mysql.RowDataPacket[]>(
        'SELECT id, email, display_name, created_at FROM users WHERE id = ?',
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        'SELECT ui_language, theme, default_quran_edition_id FROM user_preferences WHERE user_id = ?',
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        'SELECT id, title, edition_id, status, target_duration_sec, created_at FROM projects WHERE user_id = ?',
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>('SELECT id, kind, topic, title, body, created_at FROM community_posts WHERE user_id = ?', [userId]),
      pool.query<mysql.RowDataPacket[]>('SELECT id, post_id, body, created_at FROM community_answers WHERE user_id = ?', [userId]),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      user: userRows[0] ?? null,
      preferences: prefRows[0] ?? null,
      projects: projectRows,
      community: { posts: postRows, answers: answerRows },
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/me', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    if (req.authUser!.roles.includes('admin')) {
      const [adminRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) AS cnt FROM user_roles ur
         INNER JOIN roles r ON r.id = ur.role_id
         INNER JOIN users u ON u.id = ur.user_id
         WHERE r.name = 'admin' AND u.is_active = TRUE`,
      );
      if (Number(adminRows[0]?.cnt ?? 0) <= 1) {
        res.status(400).json({
          error: { code: 'LAST_ADMIN', message: 'The last active administrator account cannot be deleted.' },
        });
        return;
      }
    }
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, ip_address)
       VALUES (?, 'user.account.delete', 'user', ?, ?)`,
      [userId, userId, req.ip ?? null],
    );
    await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    invalidateUserAccessCache(userId);

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/reports/abuse', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const category = typeof req.body?.category === 'string' ? req.body.category.slice(0, 64) : 'general';
    const targetId = typeof req.body?.targetId === 'string' ? req.body.targetId.slice(0, 128) : null;
    const details = typeof req.body?.details === 'string' ? req.body.details.slice(0, 1000) : '';

    if (details.trim().length < 5) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Report details (min 5 chars) are required.' },
      });
      return;
    }

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
       VALUES (?, 'user.abuse.report', ?, ?, ?, ?)`,
      [
        req.authUser!.userId,
        category,
        targetId,
        JSON.stringify({ details: details.trim() }),
        req.ip ?? null,
      ],
    );

    res.status(201).json({ reported: true });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/studio/summary', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const [[projStats], [jobStats], [mediaStats], [exportStats]] = await Promise.all([
      pool.query<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) AS total_projects,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) AS completed_videos
         FROM projects WHERE user_id = ?`,
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        `SELECT COUNT(*) AS processing_jobs
         FROM render_jobs rj
         INNER JOIN projects p ON p.id = rj.project_id
         WHERE p.user_id = ? AND rj.status IN ('queued', 'processing', 'verifying')`,
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        `SELECT COALESCE(SUM(size_bytes), 0) AS media_bytes
         FROM media_assets
         WHERE user_id = ? AND status NOT IN ('deleted', 'expired')`,
        [userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        `SELECT COALESCE(SUM(e.size_bytes), 0) AS export_bytes
         FROM exports e
         INNER JOIN projects p ON p.id = e.project_id
         WHERE p.user_id = ? AND e.expires_at > CURRENT_TIMESTAMP(3)`,
        [userId],
      ),
    ]);

    res.json({
      summary: {
        totalProjects: Number(projStats[0]?.total_projects ?? 0),
        completedVideos: Number(projStats[0]?.completed_videos ?? 0),
        processingJobs: Number(jobStats[0]?.processing_jobs ?? 0),
        storageUsedBytes:
          Number(mediaStats[0]?.media_bytes ?? 0) + Number(exportStats[0]?.export_bytes ?? 0),
      },
    });
  } catch (err) {
    next(err);
  }
});
