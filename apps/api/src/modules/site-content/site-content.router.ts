/**
 * Content added by admins (duas, talks, nasheeds, news) and items hidden from the automatic feeds.
 * Public: GET /api/v1/site-content (published items, read by the website and the Cloudflare edge).
 * Admin:  GET/POST /admin/site-content, PATCH/DELETE /admin/site-content/:id (audit logged).
 */
import { Router, type Request } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';

const KINDS = ['dua', 'talk', 'nasheed', 'news', 'hide'] as const;
type Kind = (typeof KINDS)[number];
export const DUA_CATEGORIES = ['daily', 'worship', 'family', 'health', 'protection', 'travel', 'forgiveness', 'rizq', 'guidance', 'others'] as const;

const text = (max: number) => z.string().trim().min(1).max(max);
const opt = (max: number) => z.string().trim().max(max).optional().default('');
/** A YouTube link or id → the 11-character video id. */
const youtubeId = z
  .string()
  .trim()
  .transform((v) => /(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/.exec(v)?.[1] ?? (/^[\w-]{11}$/.test(v) ? v : ''))
  .refine((v) => v.length === 11, 'Paste a YouTube video link.');

const SCHEMAS: Record<Kind, z.ZodTypeAny> = {
  dua: z.object({
    titleAr: opt(200),
    arabic: text(4000),
    transliteration: opt(4000),
    translation: text(4000),
    source: text(200),
    category: z.enum(DUA_CATEGORIES),
  }),
  talk: z.object({ videoId: youtubeId, speaker: text(120), lang: z.enum(['en', 'ar']), text: opt(600), cats: z.array(z.string().max(24)).max(4).default([]) }),
  nasheed: z.object({ videoId: youtubeId, speaker: text(120), lang: z.enum(['en', 'ar']), text: opt(600), cats: z.array(z.string().max(24)).max(4).default([]) }),
  news: z.object({
    url: z.string().trim().url().max(600).refine((u) => /^https:\/\//.test(u), 'Use an https:// link.'),
    src: text(120),
    text: opt(800),
    cat: z.string().max(24).default('ummah'),
    region: z.string().max(24).default('global'),
    lang: z.enum(['en', 'ar']),
  }),
  hide: z.object({ target: z.enum(['talks', 'nasheeds', 'news']), ref: text(600) }),
};
const Body = z.object({ kind: z.enum(KINDS), title: text(300), data: z.record(z.string(), z.unknown()), isPublished: z.boolean().default(true) });
const Patch = z.object({ title: text(300).optional(), data: z.record(z.string(), z.unknown()).optional(), isPublished: z.boolean().optional() });

interface Row { id: number; kind: Kind; title: string; data: Record<string, unknown>; isPublished: boolean; createdAt: string; updatedAt: string }
const toRow = (r: mysql.RowDataPacket): Row => ({
  id: Number(r.id),
  kind: r.kind as Kind,
  title: String(r.title),
  data: (typeof r.data_json === 'string' ? JSON.parse(r.data_json) : r.data_json) ?? {},
  isPublished: Boolean(r.is_published),
  createdAt: new Date(r.created_at).toISOString(),
  updatedAt: new Date(r.updated_at).toISOString(),
});

let publicCache: { at: number; body: unknown } | null = null;

/** Public list, grouped the way the website uses it. */
export const siteContentRouter = Router();
siteContentRouter.get('/', async (_req, res, next) => {
  try {
    if (!publicCache || Date.now() - publicCache.at > 30_000) {
      const pool = getMysqlPool();
      const [rows] = pool ? await pool.query<mysql.RowDataPacket[]>('SELECT * FROM site_content WHERE is_published = 1 ORDER BY created_at DESC LIMIT 2000') : [[]];
      const items = (rows as mysql.RowDataPacket[]).map(toRow);
      const of = (k: Kind) => items.filter((i) => i.kind === k).map(({ id, title, data, createdAt }) => ({ id, title, ...data, createdAt }));
      const hidden = items.filter((i) => i.kind === 'hide').map((i) => i.data as { target: string; ref: string });
      publicCache = {
        at: Date.now(),
        body: {
          duas: of('dua'),
          talks: of('talk'),
          nasheeds: of('nasheed'),
          news: of('news'),
          hidden: { talks: hidden.filter((h) => h.target === 'talks').map((h) => h.ref), nasheeds: hidden.filter((h) => h.target === 'nasheeds').map((h) => h.ref), news: hidden.filter((h) => h.target === 'news').map((h) => h.ref) },
        },
      };
    }
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.json(publicCache.body);
  } catch (err) {
    next(err);
  }
});

async function audit(pool: mysql.Pool, req: Request, action: string, id: number | string, meta: object) {
  await pool.query(`INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, ?, 'site_content', ?, ?, ?)`, [
    req.authUser!.userId,
    action,
    String(id),
    JSON.stringify(meta),
    req.ip ?? null,
  ]);
}

function validate(kind: Kind, data: unknown): { ok: true; data: Record<string, unknown> } | { ok: false; message: string } {
  const r = SCHEMAS[kind].safeParse(data);
  if (r.success) return { ok: true, data: r.data as Record<string, unknown> };
  const i = r.error.issues[0];
  return { ok: false, message: `${i.path.join('.') || 'value'}: ${i.message}` };
}

/** Admin routes (mounted inside the admin router: signed-in admins only). */
export const adminSiteContentRouter = Router();
adminSiteContentRouter.get('/site-content', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return void res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
    const kind = typeof req.query.kind === 'string' && (KINDS as readonly string[]).includes(req.query.kind) ? req.query.kind : null;
    const [rows] = await pool.query<mysql.RowDataPacket[]>(`SELECT * FROM site_content ${kind ? 'WHERE kind = ?' : ''} ORDER BY created_at DESC LIMIT 2000`, kind ? [kind] : []);
    res.json({ items: rows.map(toRow) });
  } catch (err) {
    next(err);
  }
});

adminSiteContentRouter.post('/site-content', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return void res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
    const body = Body.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Check the title and fields.' } });
    const v = validate(body.data.kind, body.data.data);
    if (!v.ok) return void res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: v.message } });
    const [ins] = await pool.query<mysql.ResultSetHeader>('INSERT INTO site_content (kind, title, data_json, is_published, created_by) VALUES (?, ?, ?, ?, ?)', [
      body.data.kind,
      body.data.title,
      JSON.stringify(v.data),
      body.data.isPublished ? 1 : 0,
      req.authUser!.userId,
    ]);
    await audit(pool, req, `admin.content.${body.data.kind === 'hide' ? 'hide' : 'add'}`, ins.insertId, { kind: body.data.kind, title: body.data.title });
    publicCache = null;
    res.status(201).json({ id: ins.insertId });
  } catch (err) {
    next(err);
  }
});

adminSiteContentRouter.patch('/site-content/:id', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return void res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
    const body = Patch.safeParse(req.body);
    if (!body.success) return void res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Check the title and fields.' } });
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT kind FROM site_content WHERE id = ?', [req.params.id]);
    if (!rows.length) return void res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Item not found.' } });
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (body.data.title !== undefined) (sets.push('title = ?'), vals.push(body.data.title));
    if (body.data.isPublished !== undefined) (sets.push('is_published = ?'), vals.push(body.data.isPublished ? 1 : 0));
    if (body.data.data !== undefined) {
      const v = validate(rows[0].kind as Kind, body.data.data);
      if (!v.ok) return void res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: v.message } });
      sets.push('data_json = ?');
      vals.push(JSON.stringify(v.data));
    }
    if (sets.length) await pool.query(`UPDATE site_content SET ${sets.join(', ')} WHERE id = ?`, [...vals, req.params.id]);
    await audit(pool, req, 'admin.content.update', req.params.id, { fields: Object.keys(body.data) });
    publicCache = null;
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminSiteContentRouter.delete('/site-content/:id', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return void res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT kind, title FROM site_content WHERE id = ?', [req.params.id]);
    if (!rows.length) return void res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Item not found.' } });
    await pool.query('DELETE FROM site_content WHERE id = ?', [req.params.id]);
    await audit(pool, req, rows[0].kind === 'hide' ? 'admin.content.unhide' : 'admin.content.delete', req.params.id, { kind: rows[0].kind, title: rows[0].title });
    publicCache = null;
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
