/**
 * Media & Files for the admin panel: our own copy of the recitations on this server (made by
 * /opt/recitations/mirror.py), rendered videos, files people uploaded, and disk space. Read-only.
 */
import { readFile, readdir, stat, statfs } from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';

type Rows = mysql.RowDataPacket[];
const AUDIO_DIR = process.env.RECITATIONS_DIR ?? '/srv/recitations';
const CATALOG = process.env.RECITATIONS_CATALOG ?? '/opt/recitations/catalog.json';
const SURAHS = 114;

interface Entry { id: string; englishName: string; name: string; narrator: string; style?: string; mp3quran?: { moshaf?: number } }
interface Copy { id: string; name: string; arabic: string; narrator: string; style: string | null; files: number; bytes: number; ready: boolean; lastAt: string | null }
interface Folder { files: number; bytes: number; ready: boolean; last: number }

async function scan(dir: string, ext: RegExp): Promise<Folder> {
  const out: Folder = { files: 0, bytes: 0, ready: false, last: 0 };
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    if (n === 'ready') out.ready = true;
    if (n.startsWith('.')) continue;
    const isDir = !path.extname(n);
    const s = await stat(path.join(dir, n)).catch(() => null);
    if (!s) continue;
    if (s.isDirectory() && isDir) {
      const sub = await scan(path.join(dir, n), ext);
      out.files += sub.files;
      out.bytes += sub.bytes;
      out.last = Math.max(out.last, sub.last);
    } else if (ext.test(n)) {
      out.files += 1;
      out.bytes += s.size;
      out.last = Math.max(out.last, s.mtimeMs);
    }
  }
  return out;
}

let cache: { at: number; data: unknown } | null = null;

async function audioCopy() {
  if (cache && Date.now() - cache.at < 5 * 60 * 1000) return cache.data;
  let catalog: Entry[] = [];
  try {
    catalog = JSON.parse(await readFile(CATALOG, 'utf8')) as Entry[];
  } catch {
    /* no catalog on this machine */
  }
  const recitations: Copy[] = [];
  for (const r of catalog) {
    const f = await scan(path.join(AUDIO_DIR, r.id), /\.webm$/);
    recitations.push({
      id: r.id,
      name: r.englishName,
      arabic: r.name,
      narrator: r.narrator,
      style: r.style ?? null,
      files: f.files,
      bytes: f.bytes,
      ready: f.ready,
      lastAt: f.last ? new Date(f.last).toISOString() : null,
    });
  }
  const duas = await scan(path.join(AUDIO_DIR, 'duas'), /\.(mp3|webm|ogg|m4a)$/);
  const newest = Math.max(0, ...recitations.map((r) => (r.lastAt ? Date.parse(r.lastAt) : 0)));
  const data = {
    recitations,
    duas: { files: duas.files, bytes: duas.bytes },
    copying: newest > Date.now() - 15 * 60 * 1000,
    lastFileAt: newest ? new Date(newest).toISOString() : null,
  };
  cache = { at: Date.now(), data };
  return data;
}

export const adminMediaRouter = Router();

adminMediaRouter.get('/media', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [audio, [uploads], [uploadList], [videos], [renders], disk] = await Promise.all([
      audioCopy(),
      pool.query<Rows>(`SELECT asset_type t, status s, COUNT(*) n, COALESCE(SUM(size_bytes), 0) b FROM media_assets GROUP BY asset_type, status`),
      pool.query<Rows>(
        `SELECT m.id, m.asset_type, m.original_name, m.mime_type, m.size_bytes, m.duration_ms, m.width, m.height, m.status, m.rights_declared, m.created_at, u.display_name
         FROM media_assets m LEFT JOIN users u ON u.id = m.user_id WHERE m.status <> 'deleted' ORDER BY m.created_at DESC LIMIT 100`,
      ),
      pool.query<Rows>(
        `SELECT e.id, e.size_bytes, e.duration_ms, e.created_at, e.expires_at, p.title, u.display_name, t.name template
         FROM exports e LEFT JOIN projects p ON p.id = e.project_id LEFT JOIN users u ON u.id = p.user_id LEFT JOIN templates t ON t.id = p.template_id
         ORDER BY e.created_at DESC LIMIT 100`,
      ),
      pool.query<Rows>(`SELECT status s, COUNT(*) n FROM render_jobs GROUP BY status`),
      statfs(AUDIO_DIR).catch(() => statfs('/')).then((s) => ({ totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize })).catch(() => null),
    ]);
    res.json({
      audio,
      uploads: uploads.map((r) => ({ type: String(r.t), status: String(r.s), files: Number(r.n), bytes: Number(r.b) })),
      uploadList: uploadList.map((m) => ({
        id: String(m.id),
        type: String(m.asset_type),
        name: m.original_name ? String(m.original_name) : null,
        mime: String(m.mime_type),
        bytes: Number(m.size_bytes),
        durationMs: m.duration_ms == null ? null : Number(m.duration_ms),
        width: m.width == null ? null : Number(m.width),
        height: m.height == null ? null : Number(m.height),
        status: String(m.status),
        rights: Boolean(m.rights_declared),
        by: m.display_name ? String(m.display_name) : null,
        at: new Date(m.created_at).toISOString(),
      })),
      videos: videos.map((v) => ({
        id: String(v.id),
        title: v.title ? String(v.title) : 'Untitled',
        by: v.display_name ? String(v.display_name) : null,
        template: v.template ? String(v.template) : null,
        bytes: Number(v.size_bytes),
        durationMs: Number(v.duration_ms),
        at: new Date(v.created_at).toISOString(),
        expiresAt: new Date(v.expires_at).toISOString(),
      })),
      renders: Object.fromEntries(renders.map((r) => [String(r.s), Number(r.n)])),
      disk,
      surahs: SURAHS,
    });
  } catch (err) {
    next(err);
  }
});
