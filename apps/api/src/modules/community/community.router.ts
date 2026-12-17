/**
 * Ummah community: members ask, discuss and answer. Everyone can read; writing needs an account (and a confirmed e-mail
 * address where the site can send e-mail). Text is stored and shown as plain text. A post or answer reported by three
 * different members is hidden until a moderator has looked at it.
 */
import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';
import { getSmtpSettings } from '../../lib/settings.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';

export const communityRouter = Router();

const TOPICS = ['quran', 'hadith', 'worship', 'seerah', 'family', 'charity', 'newmuslims', 'general'] as const;
const REASONS = ['insult', 'religion', 'spam', 'privacy', 'other'] as const;
const PER_PAGE = 20;
const REPORTS_TO_HIDE = 3;
const POSTS_PER_HOUR = 5;
const ANSWERS_PER_HOUR = 30;

type Row = mysql.RowDataPacket;
type Handler = (req: Request, res: Response, pool: mysql.Pool) => Promise<unknown>;

const fail = (res: Response, status: number, code: string, message: string) => void res.status(status).json({ error: { code, message } });
const run = (h: Handler) => (req: Request, res: Response, next: NextFunction) => {
  const pool = getMysqlPool();
  if (!pool) return fail(res, 503, 'DB_UNCONFIGURED', 'Database is not configured.');
  h(req, res, pool).catch(next);
};
/** Guests may read; a token that is sent must be valid, so the browser can renew an old one. */
const maybeAuth = (req: Request, res: Response, next: NextFunction) => (req.headers.authorization ? requireAuth(req, res, next) : next());
const isModerator = (req: Request) => Boolean(req.authUser && (req.authUser.roles.includes('admin') || req.authUser.permissions.includes('moderate_content')));

/** Plain text: no control or direction-override characters, no long runs of blank lines. */
const clean = (s: string) =>
  s
    .normalize('NFC')
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u009F‪-‮⁦-⁩﻿]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
const links = (s: string) => (s.match(/https?:\/\/|www\./gi) ?? []).length;
const text = (min: number, max: number) =>
  z
    .string()
    .max(max * 2)
    .transform(clean)
    .refine((s) => [...s].length >= min, { message: `Please write at least ${min} characters.` })
    .refine((s) => [...s].length <= max, { message: `Please write at most ${max} characters.` })
    .refine((s) => links(s) <= 2, { message: 'Please use at most two links.' });
const title = text(8, 150).transform((s) => s.replace(/\s+/g, ' '));
const uuid = z.string().uuid();

const PostInput = z.object({ kind: z.enum(['question', 'discussion']), topic: z.enum(TOPICS), title, body: text(10, 4000) });
const AnswerInput = z.object({ body: text(2, 4000) });
const ListQuery = z.object({
  topic: z.enum(TOPICS).optional(),
  kind: z.enum(['question', 'discussion']).optional(),
  sort: z.enum(['new', 'active', 'liked', 'open']).default('new'),
  q: z.string().max(100).optional(),
  mine: z.literal('1').optional(),
  ids: z.string().max(37 * 100).optional(),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

const idOf = (req: Request) => String(req.params.id);
const iso = (d: unknown) => new Date(d as string).toISOString();
/** A name that is really an e-mail address is never shown whole. */
const publicName = (n: unknown) => String(n).split('@')[0].trim() || 'Member';

const TEAM = `EXISTS(SELECT 1 FROM user_roles ur INNER JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = u.id AND r.name IN ('admin', 'moderator'))`;
const likesOf = (t: string) => `(SELECT COUNT(*) FROM community_likes l WHERE l.target_id = ${t}.id) AS likes,
  EXISTS(SELECT 1 FROM community_likes l WHERE l.target_id = ${t}.id AND l.user_id = ?) AS liked`;
const POST_COLS = `p.*, u.display_name, ${TEAM} AS team, ${likesOf('p')},
  (SELECT COUNT(*) FROM community_answers a WHERE a.post_id = p.id AND a.hidden = FALSE) AS answers`;

const author = (r: Row, req: Request) => ({ name: publicName(r.display_name), team: Boolean(r.team), ...(isModerator(req) ? { id: String(r.user_id) } : {}) });
const toPost = (r: Row, req: Request) => ({
  id: String(r.id),
  kind: r.kind,
  topic: r.topic,
  title: r.title,
  body: r.body,
  at: iso(r.created_at),
  author: author(r, req),
  mine: r.user_id === req.authUser?.userId,
  answers: Number(r.answers),
  likes: Number(r.likes),
  liked: Boolean(r.liked),
  best: r.best_answer_id ?? null,
  ...(r.hidden ? { hidden: true } : {}),
});
const toAnswer = (r: Row, req: Request) => ({
  id: String(r.id),
  body: r.body,
  at: iso(r.created_at),
  author: author(r, req),
  mine: r.user_id === req.authUser?.userId,
  likes: Number(r.likes),
  liked: Boolean(r.liked),
  ...(r.hidden ? { hidden: true } : {}),
});

/** Hidden ones are seen only by moderators and by who wrote them. */
const visible = (t: string, req: Request): [string, unknown[]] => (isModerator(req) ? ['TRUE', []] : [`(${t}.hidden = FALSE OR ${t}.user_id = ?)`, [req.authUser?.userId ?? '']]);

async function readPost(pool: mysql.Pool, req: Request, id: string) {
  const [v, args] = visible('p', req);
  const [rows] = await pool.query<Row[]>(`SELECT ${POST_COLS} FROM community_posts p INNER JOIN users u ON u.id = p.user_id WHERE p.id = ? AND ${v}`, [req.authUser?.userId ?? '', id, ...args]);
  return rows[0] ?? null;
}
async function readAnswers(pool: mysql.Pool, req: Request, postId: string) {
  const [v, args] = visible('a', req);
  const [rows] = await pool.query<Row[]>(
    `SELECT a.*, u.display_name, ${TEAM} AS team, ${likesOf('a')} FROM community_answers a INNER JOIN users u ON u.id = a.user_id
     WHERE a.post_id = ? AND ${v} ORDER BY a.created_at LIMIT 500`,
    [req.authUser?.userId ?? '', postId, ...args],
  );
  return rows.map((r) => toAnswer(r, req));
}

/** May this member write? Answers the request itself when not. */
async function mayWrite(pool: mysql.Pool, req: Request, res: Response): Promise<boolean> {
  const [rows] = await pool.query<Row[]>('SELECT u.email_verified_at, m.blocked FROM users u LEFT JOIN community_members m ON m.user_id = u.id WHERE u.id = ?', [req.authUser!.userId]);
  if (rows[0]?.blocked) {
    fail(res, 403, 'BLOCKED', 'A moderator has stopped this account from writing in the community.');
    return false;
  }
  if (!rows[0]?.email_verified_at && (await getSmtpSettings(pool))) {
    fail(res, 403, 'EMAIL_NOT_VERIFIED', 'Please confirm your e-mail address first. Open the link we sent you.');
    return false;
  }
  return true;
}
async function wroteLastHour(pool: mysql.Pool, table: 'community_posts' | 'community_answers', userId: string) {
  const [rows] = await pool.query<Row[]>(`SELECT COUNT(*) AS n FROM ${table} WHERE user_id = ? AND created_at > NOW(3) - INTERVAL 1 HOUR`, [userId]);
  return Number(rows[0].n);
}
async function audit(pool: mysql.Pool, req: Request, action: string, type: string, id: string, meta: unknown = null) {
  await pool.query('INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, ?, ?, ?, ?, ?)', [
    req.authUser!.userId,
    action,
    type,
    id,
    meta ? JSON.stringify(meta) : null,
    req.ip ?? null,
  ]);
}
async function remove(pool: mysql.Pool, type: 'posts' | 'answers', id: string) {
  const ids = [id];
  if (type === 'posts') {
    const [a] = await pool.query<Row[]>('SELECT id FROM community_answers WHERE post_id = ?', [id]);
    ids.push(...a.map((r) => String(r.id)));
  } else await pool.query('UPDATE community_posts SET best_answer_id = NULL WHERE best_answer_id = ?', [id]);
  await pool.query(`DELETE FROM community_${type} WHERE id = ?`, [id]);
  await pool.query('DELETE FROM community_likes WHERE target_id IN (?)', [ids]);
  await pool.query('DELETE FROM community_reports WHERE target_id IN (?)', [ids]);
}

communityRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// ---------- reading ----------
communityRouter.get(
  '/posts',
  maybeAuth,
  run(async (req, res, pool) => {
    const q = ListQuery.parse(req.query);
    const me = req.authUser?.userId ?? '';
    if (q.mine && !me) return fail(res, 401, 'UNAUTHORIZED', 'Authentication required.');
    const [v, vArgs] = visible('p', req);
    const where = [v];
    const args: unknown[] = [...vArgs];
    const add = (sql: string, ...a: unknown[]) => {
      where.push(sql);
      args.push(...a);
    };
    if (q.topic) add('p.topic = ?', q.topic);
    if (q.kind) add('p.kind = ?', q.kind);
    if (q.mine) add('(p.user_id = ? OR EXISTS(SELECT 1 FROM community_answers x WHERE x.post_id = p.id AND x.user_id = ?))', me, me);
    if (q.ids !== undefined) {
      const ids = q.ids.split(',').filter((i) => uuid.safeParse(i).success);
      if (!ids.length) return res.json({ posts: [], total: 0, page: 1, pages: 1 });
      add('p.id IN (?)', ids);
    }
    if (q.sort === 'open') add("p.kind = 'question' AND NOT EXISTS(SELECT 1 FROM community_answers x WHERE x.post_id = p.id AND x.hidden = FALSE)");
    const words = (q.q ?? '').trim();
    if (words) {
      const like = `%${words.replace(/[\\%_]/g, '\\$&')}%`;
      add('(p.title LIKE ? OR p.body LIKE ?)', like, like);
    }
    const order =
      q.sort === 'liked'
        ? 'likes DESC, p.created_at DESC'
        : q.sort === 'active'
          ? 'COALESCE((SELECT MAX(x.created_at) FROM community_answers x WHERE x.post_id = p.id AND x.hidden = FALSE), p.created_at) DESC'
          : 'p.created_at DESC';
    const [count] = await pool.query<Row[]>(`SELECT COUNT(*) AS n FROM community_posts p WHERE ${where.join(' AND ')}`, args);
    const [rows] = await pool.query<Row[]>(
      `SELECT ${POST_COLS} FROM community_posts p INNER JOIN users u ON u.id = p.user_id WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ? OFFSET ?`,
      [me, ...args, PER_PAGE, (q.page - 1) * PER_PAGE],
    );
    const total = Number(count[0].n);
    return res.json({ posts: rows.map((r) => toPost(r, req)), total, page: q.page, pages: Math.max(1, Math.ceil(total / PER_PAGE)) });
  }),
);

communityRouter.get(
  '/posts/:id',
  maybeAuth,
  run(async (req, res, pool) => {
    const post = await readPost(pool, req, idOf(req));
    if (!post) return fail(res, 404, 'NOT_FOUND', 'This post is not here any more.');
    return res.json({ post: toPost(post, req), answers: await readAnswers(pool, req, idOf(req)) });
  }),
);

/** New answers by others to one's own posts. */
const NOTES = `FROM community_answers a INNER JOIN community_posts p ON p.id = a.post_id INNER JOIN users u ON u.id = a.user_id
  LEFT JOIN community_members m ON m.user_id = p.user_id WHERE p.user_id = ? AND a.user_id <> ? AND a.hidden = FALSE`;

communityRouter.get(
  '/me',
  requireAuth,
  run(async (req, res, pool) => {
    const me = req.authUser!.userId;
    const [rows] = await pool.query<Row[]>(`SELECT COUNT(*) AS n ${NOTES} AND (m.seen_at IS NULL OR a.created_at > m.seen_at)`, [me, me]);
    const moderator = isModerator(req);
    const [open] = moderator ? await pool.query<Row[]>('SELECT COUNT(DISTINCT target_id) AS n FROM community_reports WHERE handled = FALSE') : [[{ n: 0 }]];
    res.json({ unread: Number(rows[0].n), moderator, reports: Number(open[0].n) });
  }),
);
communityRouter.get(
  '/notifications',
  requireAuth,
  run(async (req, res, pool) => {
    const me = req.authUser!.userId;
    const [rows] = await pool.query<Row[]>(
      `SELECT a.id, a.post_id, p.title, u.display_name, LEFT(a.body, 160) AS text, a.created_at, (m.seen_at IS NULL OR a.created_at > m.seen_at) AS fresh ${NOTES} ORDER BY a.created_at DESC LIMIT 20`,
      [me, me],
    );
    res.json({ notes: rows.map((r) => ({ id: r.id, postId: r.post_id, title: r.title, who: publicName(r.display_name), text: r.text, at: iso(r.created_at), fresh: Boolean(r.fresh) })) });
  }),
);
communityRouter.post(
  '/seen',
  requireAuth,
  run(async (req, res, pool) => {
    await pool.query('INSERT INTO community_members (user_id, seen_at) VALUES (?, NOW(3)) ON DUPLICATE KEY UPDATE seen_at = NOW(3)', [req.authUser!.userId]);
    res.json({ ok: true });
  }),
);

// ---------- writing ----------
communityRouter.post(
  '/posts',
  requireAuth,
  run(async (req, res, pool) => {
    const d = PostInput.parse(req.body);
    const me = req.authUser!.userId;
    if (!(await mayWrite(pool, req, res))) return;
    if ((await wroteLastHour(pool, 'community_posts', me)) >= POSTS_PER_HOUR) return fail(res, 429, 'TOO_MANY_POSTS', 'You have written several posts this hour. Please come back a little later.');
    const [same] = await pool.query<Row[]>('SELECT id FROM community_posts WHERE user_id = ? AND title = ? AND body = ? LIMIT 1', [me, d.title, d.body]);
    if (same.length) return fail(res, 409, 'DUPLICATE', 'You have already written this post.');
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO community_posts (id, user_id, kind, topic, title, body) VALUES (?, ?, ?, ?, ?, ?)', [id, me, d.kind, d.topic, d.title, d.body]);
    return res.status(201).json({ post: toPost((await readPost(pool, req, id))!, req) });
  }),
);
communityRouter.post(
  '/posts/:id/answers',
  requireAuth,
  run(async (req, res, pool) => {
    const d = AnswerInput.parse(req.body);
    const me = req.authUser!.userId;
    if (!(await mayWrite(pool, req, res))) return;
    const post = await readPost(pool, req, idOf(req));
    if (!post || post.hidden) return fail(res, 404, 'NOT_FOUND', 'This post is not here any more.');
    if ((await wroteLastHour(pool, 'community_answers', me)) >= ANSWERS_PER_HOUR) return fail(res, 429, 'TOO_MANY_POSTS', 'You have written many answers this hour. Please come back a little later.');
    const id = crypto.randomUUID();
    await pool.query('INSERT INTO community_answers (id, post_id, user_id, body) VALUES (?, ?, ?, ?)', [id, post.id, me, d.body]);
    return res.status(201).json({ id, answers: await readAnswers(pool, req, String(post.id)) });
  }),
);
/** Only the asker marks the answer that helped. */
communityRouter.post(
  '/posts/:id/best',
  requireAuth,
  run(async (req, res, pool) => {
    const answerId = z.object({ answerId: uuid.nullable() }).parse(req.body).answerId;
    const [rows] = await pool.query<Row[]>('SELECT user_id FROM community_posts WHERE id = ?', [idOf(req)]);
    if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'This post is not here any more.');
    if (rows[0].user_id !== req.authUser!.userId) return fail(res, 403, 'FORBIDDEN', 'Only who asked can mark the helpful answer.');
    if (answerId) {
      const [a] = await pool.query<Row[]>('SELECT id FROM community_answers WHERE id = ? AND post_id = ? AND hidden = FALSE', [answerId, idOf(req)]);
      if (!a.length) return fail(res, 404, 'NOT_FOUND', 'This answer is not here any more.');
    }
    await pool.query('UPDATE community_posts SET best_answer_id = ? WHERE id = ?', [answerId, idOf(req)]);
    return res.json({ best: answerId });
  }),
);

communityRouter.post(
  '/:type(posts|answers)/:id/like',
  requireAuth,
  run(async (req, res, pool) => {
    const { on } = z.object({ on: z.boolean() }).parse(req.body);
    const type = String(req.params.type);
    const id = idOf(req);
    const me = req.authUser!.userId;
    const [rows] = await pool.query<Row[]>(`SELECT id FROM community_${type} WHERE id = ? AND hidden = FALSE`, [id]);
    if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'This is not here any more.');
    if (on) await pool.query('INSERT IGNORE INTO community_likes (target_id, user_id) VALUES (?, ?)', [id, me]);
    else await pool.query('DELETE FROM community_likes WHERE target_id = ? AND user_id = ?', [id, me]);
    const [n] = await pool.query<Row[]>('SELECT COUNT(*) AS n FROM community_likes WHERE target_id = ?', [id]);
    return res.json({ likes: Number(n[0].n), liked: on });
  }),
);
communityRouter.post(
  '/:type(posts|answers)/:id/report',
  requireAuth,
  run(async (req, res, pool) => {
    const { reason } = z.object({ reason: z.enum(REASONS) }).parse(req.body);
    const type = String(req.params.type);
    const id = idOf(req);
    const me = req.authUser!.userId;
    const [rows] = await pool.query<Row[]>(`SELECT user_id FROM community_${type} WHERE id = ?`, [id]);
    if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'This is not here any more.');
    if (rows[0].user_id === me) return fail(res, 400, 'OWN', 'This is your own. You can delete it.');
    await pool.query('INSERT IGNORE INTO community_reports (target_id, user_id, target_type, reason) VALUES (?, ?, ?, ?)', [id, me, type, reason]);
    const [n] = await pool.query<Row[]>('SELECT COUNT(*) AS n FROM community_reports WHERE target_id = ? AND handled = FALSE', [id]);
    if (Number(n[0].n) >= REPORTS_TO_HIDE) await pool.query(`UPDATE community_${type} SET hidden = TRUE WHERE id = ?`, [id]);
    return res.json({ reported: true });
  }),
);
communityRouter.delete(
  '/:type(posts|answers)/:id',
  requireAuth,
  run(async (req, res, pool) => {
    const type = req.params.type as 'posts' | 'answers';
    const id = idOf(req);
    const [rows] = await pool.query<Row[]>(`SELECT user_id FROM community_${type} WHERE id = ?`, [id]);
    if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'This is not here any more.');
    const own = rows[0].user_id === req.authUser!.userId;
    if (!own && !isModerator(req)) return fail(res, 403, 'FORBIDDEN', 'You can delete only what you have written.');
    await remove(pool, type, id);
    if (!own) await audit(pool, req, 'community.delete', type, id, { author: rows[0].user_id });
    return res.json({ deleted: true });
  }),
);

// ---------- moderators ----------
communityRouter.get(
  '/reports',
  requireAuth,
  requirePermission('moderate_content'),
  run(async (req, res, pool) => {
    const part = (type: 'posts' | 'answers') => `SELECT '${type}' AS type, t.id, t.user_id, ${type === 'posts' ? 't.id' : 't.post_id'} AS post_id, ${type === 'posts' ? 't.title' : "''"} AS title, t.body, t.hidden, t.created_at,
      u.display_name, ${TEAM} AS team, r.n, r.reasons, r.first_at
      FROM (SELECT target_id, COUNT(*) AS n, GROUP_CONCAT(DISTINCT reason) AS reasons, MIN(created_at) AS first_at FROM community_reports WHERE handled = FALSE AND target_type = '${type}' GROUP BY target_id) r
      INNER JOIN community_${type} t ON t.id = r.target_id INNER JOIN users u ON u.id = t.user_id`;
    const [a, b] = await Promise.all([pool.query<Row[]>(part('posts')), pool.query<Row[]>(part('answers'))]);
    const rows = [...a[0], ...b[0]].sort((x, y) => y.n - x.n || +new Date(x.first_at) - +new Date(y.first_at)).slice(0, 100);
    res.json({
      reports: rows.map((r) => ({ type: r.type, id: r.id, postId: r.post_id, title: r.title, body: r.body, author: author(r, req), reports: Number(r.n), reasons: String(r.reasons).split(','), hidden: Boolean(r.hidden), at: iso(r.created_at) })),
    });
  }),
);
/** keep = the reports were wrong; hide = only moderators and the writer see it; block = the writer cannot write any more. */
communityRouter.post(
  '/moderate',
  requireAuth,
  requirePermission('moderate_content'),
  run(async (req, res, pool) => {
    const d = z.object({ type: z.enum(['posts', 'answers']), id: uuid, action: z.enum(['keep', 'hide', 'delete', 'block', 'unblock']) }).parse(req.body);
    const [rows] = await pool.query<Row[]>(`SELECT user_id FROM community_${d.type} WHERE id = ?`, [d.id]);
    if (!rows.length) return fail(res, 404, 'NOT_FOUND', 'This is not here any more.');
    const writer = String(rows[0].user_id);
    if (d.action === 'delete') await remove(pool, d.type, d.id);
    else if (d.action === 'block' || d.action === 'unblock') {
      if (writer === req.authUser!.userId) return fail(res, 400, 'OWN', 'You cannot block yourself.');
      const blocked = d.action === 'block';
      await pool.query('INSERT INTO community_members (user_id, blocked) VALUES (?, ?) ON DUPLICATE KEY UPDATE blocked = ?', [writer, blocked, blocked]);
      if (blocked) await pool.query(`UPDATE community_${d.type} SET hidden = TRUE WHERE id = ?`, [d.id]);
    } else await pool.query(`UPDATE community_${d.type} SET hidden = ? WHERE id = ?`, [d.action === 'hide', d.id]);
    if (d.action !== 'delete') await pool.query('UPDATE community_reports SET handled = TRUE WHERE target_id = ?', [d.id]);
    await audit(pool, req, `community.${d.action}`, d.type, d.id, { author: writer });
    return res.json({ ok: true });
  }),
);
