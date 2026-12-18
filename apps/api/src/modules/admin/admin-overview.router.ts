/**
 * The admin panel's dashboard figures (admin.quranstudio.org). Everything is counted from the
 * database and the server itself: no estimates. Mounted under /api/v1/admin, behind the admin role.
 */
import { statfs } from 'node:fs/promises';
import os from 'node:os';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';

export const adminOverviewRouter = Router();

type Rows = mysql.RowDataPacket[];
const n = (v: unknown) => Number(v ?? 0) || 0;
const day = (d: unknown) => new Date(d as string).toISOString().slice(0, 10);

adminOverviewRouter.get('/overview', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const q = async (sql: string, args: unknown[] = []) => (await pool.query<Rows>(sql, args))[0];
    const one = async (sql: string) => n((await q(sql))[0]?.c);
    const t0 = Date.now();
    await q('SELECT 1');
    const dbMs = Date.now() - t0;

    const [
      users, verified, suspended, new30, newPrev30, active30, activePrev30, projects, exportsN, exportBytes,
      templates, reciters, recitations, posts, answers, reports, editions, wordTimings,
    ] = await Promise.all([
      one('SELECT COUNT(*) c FROM users'),
      one('SELECT COUNT(*) c FROM users WHERE email_verified_at IS NOT NULL'),
      one('SELECT COUNT(*) c FROM users WHERE is_active = 0'),
      one('SELECT COUNT(*) c FROM users WHERE created_at >= NOW() - INTERVAL 30 DAY'),
      one('SELECT COUNT(*) c FROM users WHERE created_at >= NOW() - INTERVAL 60 DAY AND created_at < NOW() - INTERVAL 30 DAY'),
      one('SELECT COUNT(DISTINCT user_id) c FROM refresh_tokens WHERE created_at >= NOW() - INTERVAL 30 DAY'),
      one('SELECT COUNT(DISTINCT user_id) c FROM refresh_tokens WHERE created_at >= NOW() - INTERVAL 60 DAY AND created_at < NOW() - INTERVAL 30 DAY'),
      one('SELECT COUNT(*) c FROM projects'),
      one('SELECT COUNT(*) c FROM exports'),
      one('SELECT COALESCE(SUM(size_bytes), 0) c FROM exports'),
      one('SELECT COUNT(*) c FROM templates WHERE is_active = 1'),
      one('SELECT COUNT(*) c FROM reciters WHERE is_active = 1'),
      one('SELECT COUNT(*) c FROM recitations'),
      one('SELECT COUNT(*) c FROM community_posts WHERE hidden = 0'),
      one('SELECT COUNT(*) c FROM community_answers WHERE hidden = 0'),
      one('SELECT COUNT(*) c FROM community_reports WHERE handled = 0'),
      one('SELECT COUNT(*) c FROM quran_editions'),
      one('SELECT COUNT(*) c FROM word_timings'),
    ]);

    // Day by day for the last 30 days.
    const series = async (sql: string) => Object.fromEntries((await q(sql)).map((r) => [day(r.d), n(r.c)]));
    const [signups, signedIn, made, exported] = await Promise.all([
      series('SELECT DATE(created_at) d, COUNT(*) c FROM users WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d'),
      series('SELECT DATE(created_at) d, COUNT(DISTINCT user_id) c FROM refresh_tokens WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d'),
      series('SELECT DATE(created_at) d, COUNT(*) c FROM projects WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d'),
      series('SELECT DATE(created_at) d, COUNT(*) c FROM exports WHERE created_at >= CURDATE() - INTERVAL 29 DAY GROUP BY d'),
    ]);
    const days: { date: string; signups: number; signedIn: number; projects: number; exports: number }[] = [];
    for (let i = 29; i >= 0; i--) {
      const date = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
      days.push({ date, signups: signups[date] ?? 0, signedIn: signedIn[date] ?? 0, projects: made[date] ?? 0, exports: exported[date] ?? 0 });
    }

    const renders = Object.fromEntries((await q('SELECT status, COUNT(*) c FROM render_jobs GROUP BY status')).map((r) => [String(r.status), n(r.c)]));
    const projectStatus = Object.fromEntries((await q('SELECT status, COUNT(*) c FROM projects GROUP BY status')).map((r) => [String(r.status), n(r.c)]));
    const topTemplates = (
      await q(`SELECT t.id, t.name, t.category, t.spec_json, COUNT(p.id) c FROM projects p JOIN templates t ON t.id = p.template_id
               GROUP BY t.id ORDER BY c DESC, t.name LIMIT 5`)
    ).map((r) => {
      const spec = typeof r.spec_json === 'string' ? JSON.parse(r.spec_json) : r.spec_json;
      return { id: String(r.id), name: String(r.name), category: String(r.category), preview: spec?.previewUrl ?? spec?.thumbnailUrl ?? null, projects: n(r.c) };
    });
    const templatesByCategory = Object.fromEntries((await q('SELECT category, COUNT(*) c FROM templates WHERE is_active = 1 GROUP BY category')).map((r) => [String(r.category), n(r.c)]));

    // Newest events, newest first. Names only (no email addresses) for the activity feed.
    const events = await q(
      `(SELECT 'signup' kind, u.display_name who, NULL what, u.created_at at FROM users u ORDER BY u.created_at DESC LIMIT 8)
       UNION ALL (SELECT 'project', u.display_name, p.title, p.created_at FROM projects p JOIN users u ON u.id = p.user_id ORDER BY p.created_at DESC LIMIT 8)
       UNION ALL (SELECT 'export', u.display_name, p.title, e.created_at FROM exports e JOIN projects p ON p.id = e.project_id JOIN users u ON u.id = p.user_id ORDER BY e.created_at DESC LIMIT 8)
       UNION ALL (SELECT 'post', u.display_name, c.title, c.created_at FROM community_posts c JOIN users u ON u.id = c.user_id ORDER BY c.created_at DESC LIMIT 8)
       UNION ALL (SELECT 'log', u.display_name, a.action, a.created_at FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.created_at DESC LIMIT 8)
       ORDER BY at DESC LIMIT 10`,
    );

    let disk: { totalBytes: number; freeBytes: number } | null = null;
    try {
      const s = await statfs('/');
      disk = { totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize };
    } catch {
      disk = null;
    }

    res.json({
      generatedAt: new Date().toISOString(),
      users: { total: users, verified, suspended, new30, newPrev30, active30, activePrev30 },
      studio: { projects, exports: exportsN, exportBytes, renders, projectStatus, topTemplates },
      content: { templates, templatesByCategory, reciters, recitations, editions, wordTimings, posts, answers, openReports: reports },
      days,
      activity: events.map((e) => ({ kind: String(e.kind), who: e.who ? String(e.who) : null, what: e.what ? String(e.what) : null, at: new Date(e.at).toISOString() })),
      server: {
        dbMs,
        load: os.loadavg(),
        cpus: os.cpus().length,
        memTotal: os.totalmem(),
        memFree: os.freemem(),
        uptimeSec: Math.round(os.uptime()),
        apiUptimeSec: Math.round(process.uptime()),
        node: process.version,
        disk,
      },
    });
  } catch (err) {
    next(err);
  }
});

/** Users with their last sign-in and number of videos, for the user table. */
adminOverviewRouter.get('/users/details', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [rows] = await pool.query<Rows>(
      `SELECT u.id, u.email, u.display_name, u.is_active, u.email_verified_at, u.created_at,
              (SELECT GROUP_CONCAT(r.name ORDER BY r.name) FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id) roles,
              (SELECT MAX(created_at) FROM refresh_tokens t WHERE t.user_id = u.id) last_active,
              (SELECT COUNT(*) FROM projects p WHERE p.user_id = u.id) projects,
              (SELECT COUNT(*) FROM exports e JOIN projects p ON p.id = e.project_id WHERE p.user_id = u.id) exports,
              (SELECT COUNT(*) FROM community_posts c WHERE c.user_id = u.id) posts
       FROM users u ORDER BY u.created_at DESC`,
    );
    res.json({
      users: rows.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        displayName: String(u.display_name),
        isActive: Boolean(u.is_active),
        emailVerified: Boolean(u.email_verified_at),
        createdAt: new Date(u.created_at).toISOString(),
        lastActiveAt: u.last_active ? new Date(u.last_active).toISOString() : null,
        roles: u.roles ? String(u.roles).split(',').filter(Boolean) : [],
        projects: n(u.projects),
        exports: n(u.exports),
        posts: n(u.posts),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** The audit log with who did it (name only), for the Logs screen. */
adminOverviewRouter.get('/audit-logs/details', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [rows] = await pool.query<Rows>(
      `SELECT a.id, a.action, a.target_type, a.target_id, a.metadata_json, a.created_at, u.display_name
       FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id ORDER BY a.created_at DESC LIMIT 200`,
    );
    res.json({
      logs: rows.map((r) => ({
        id: String(r.id),
        action: String(r.action),
        targetType: r.target_type ? String(r.target_type) : null,
        targetId: r.target_id ? String(r.target_id) : null,
        details: r.metadata_json ? (typeof r.metadata_json === 'string' ? r.metadata_json : JSON.stringify(r.metadata_json)) : null,
        by: r.display_name ? String(r.display_name) : null,
        at: new Date(r.created_at).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** Every template, active or not, with how many projects use it. */
adminOverviewRouter.get('/templates', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [rows] = await pool.query<Rows>(
      `SELECT t.id, t.name, t.category, t.aspect_ratio, t.is_active, t.spec_json, t.created_at,
              (SELECT COUNT(*) FROM projects p WHERE p.template_id = t.id) projects
       FROM templates t ORDER BY t.name`,
    );
    res.json({
      templates: rows.map((t) => {
        const spec = (typeof t.spec_json === 'string' ? JSON.parse(t.spec_json) : t.spec_json) as Record<string, unknown> | null;
        const credit = spec?.credit as { author?: string; license?: string; source?: string } | undefined;
        return {
          id: String(t.id),
          name: String(t.name),
          category: String(t.category),
          aspectRatio: String(t.aspect_ratio),
          isActive: Boolean(t.is_active),
          preview: (spec?.previewUrl ?? spec?.thumbnailUrl ?? null) as string | null,
          look: (spec?.look ?? null) as string | null,
          font: (spec?.arabicFont ?? null) as string | null,
          credit: credit ?? null,
          projects: n(t.projects),
          createdAt: new Date(t.created_at).toISOString(),
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

/** Show or hide a template in the Studio (projects that already use it keep working). */
adminOverviewRouter.patch('/templates/:id', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    if (typeof req.body?.isActive !== 'boolean') {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'isActive must be true or false.' } });
      return;
    }
    const [upd] = await pool.query<mysql.ResultSetHeader>('UPDATE templates SET is_active = ? WHERE id = ?', [req.body.isActive, req.params.id]);
    if (upd.affectedRows === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Template not found.' } });
      return;
    }
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, 'admin.template.update', 'template', ?, ?, ?)`,
      [req.authUser!.userId, req.params.id, JSON.stringify({ isActive: req.body.isActive }), req.ip ?? null],
    );
    res.json({ updated: true, isActive: req.body.isActive });
  } catch (err) {
    next(err);
  }
});
