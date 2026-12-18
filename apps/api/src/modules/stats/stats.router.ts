/**
 * Quran Studio's own page-view counting (no outside analytics service, no cookie).
 * POST /api/v1/stats/hit  : one page view, sent by the public site.
 * GET  /api/v1/admin/analytics?days=30 : the admin Analytics screen (mounted under the admin router).
 * Privacy: the IP address is never stored. `visitor` = hash(secret, day, IP, browser), so the same
 * person is only recognised within one day; `session` is a random id kept in one browser tab.
 */
import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import rateLimit from 'express-rate-limit';
import type mysql from 'mysql2/promise';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';

type Rows = mysql.RowDataPacket[];

const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|monitor|curl|wget|python|axios|node-fetch|go-http|java\/|facebookexternalhit|embedly|whatsapp|telegram/i;

function device(ua: string, touch: boolean): string {
  if (/iPad|Tablet|PlayBook|Silk/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua))) return 'Tablet';
  if (/Mobi|iPhone|iPod|Android/i.test(ua)) return 'Mobile';
  if (/Macintosh/i.test(ua) && touch) return 'Tablet'; // iPadOS reports itself as a Mac
  return 'Desktop';
}
function browser(ua: string): string {
  if (/Edg\//.test(ua)) return 'Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung';
  if (/Firefox|FxiOS/.test(ua)) return 'Firefox';
  if (/Chrome|CriOS/.test(ua)) return 'Chrome';
  if (/Safari/.test(ua)) return 'Safari';
  return 'Other';
}
function os(ua: string): string {
  if (/Windows/.test(ua)) return 'Windows';
  if (/Android/.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  if (/Mac OS X|Macintosh/.test(ua)) return 'macOS';
  if (/CrOS/.test(ua)) return 'ChromeOS';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Other';
}
const SITE_HOSTS = /(^|\.)quranstudio\.org$/;
function refHost(r: unknown): string | null {
  if (typeof r !== 'string' || !r) return null;
  try {
    const h = new URL(r).hostname.toLowerCase().replace(/^www\./, '');
    return h && !SITE_HOSTS.test(h) ? h.slice(0, 120) : null;
  } catch {
    return null;
  }
}

export const statsRouter = Router();

const hitLimiter = rateLimit({ windowMs: 60 * 1000, max: 60, standardHeaders: false, legacyHeaders: false });
let sinceCleanup = 0;

statsRouter.post('/hit', hitLimiter, (req: Request, res) => {
  res.status(204).end();
  const ua = String(req.headers['user-agent'] ?? '');
  const b = (req.body ?? {}) as Record<string, unknown>;
  const p = typeof b.p === 'string' ? b.p.split(/[?#]/)[0] : '';
  const s = typeof b.s === 'string' ? b.s : '';
  if (!ua || BOT.test(ua) || !/^\/[\w\-/.%~]*$/.test(p) || p.length > 191 || p.startsWith('/api') || p.startsWith('/admin') || !/^[A-Za-z0-9]{12}$/.test(s)) return;
  const pool = getMysqlPool();
  if (!pool) return;
  const day = new Date().toISOString().slice(0, 10);
  const visitor = createHash('sha256').update(`${env.JWT_SECRET}|${day}|${req.ip ?? ''}|${ua}`).digest('hex').slice(0, 16);
  const c = String(req.headers['x-qs-country'] ?? '').toUpperCase();
  const country = /^[A-Z]{2}$/.test(c) && c !== 'XX' && c !== 'T1' ? c : null;
  const section = (p.split('/')[1] || 'home').slice(0, 24).toLowerCase();
  pool
    .query(
      `INSERT INTO site_hits (day, path, section, ref_host, country, device, browser, os, visitor, session, new_visitor, session_start)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [day, p.replace(/\/+$/, '') || '/', section, b.f ? refHost(b.r) : null, country, device(ua, Boolean(b.t)), browser(ua), os(ua), visitor, s, Boolean(b.n), Boolean(b.f)],
    )
    .then(() => {
      if (++sinceCleanup >= 2000) {
        sinceCleanup = 0;
        return pool.query('DELETE FROM site_hits WHERE day < CURRENT_DATE - INTERVAL 400 DAY LIMIT 20000');
      }
      return undefined;
    })
    .catch((err: unknown) => console.error('[stats] hit not saved', err));
});

/* ------------------------------ admin analytics ----------------------------- */

const SEARCH = /(^|\.)(google|bing|duckduckgo|yahoo|yandex|baidu|ecosia|brave|qwant|startpage|naver|seznam|perplexity|chatgpt|openai|claude|copilot)\./;
const SOCIAL = /(^|\.)(facebook|fb|instagram|t\.co|twitter|x\.com|youtube|youtu\.be|whatsapp|wa\.me|telegram|t\.me|tiktok|linkedin|reddit|pinterest|snapchat|threads|lnkd)/;
export function sourceOf(host: string | null): string {
  if (!host) return 'Direct';
  if (SEARCH.test(host + '.')) return 'Search';
  if (SOCIAL.test(host) || host === 'x.com' || host === 't.co') return 'Social media';
  return 'Other websites';
}

const num = (v: unknown) => Number(v ?? 0) || 0;

export const analyticsRouter = Router();

analyticsRouter.get('/analytics', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const days = Math.min(365, Math.max(1, Number(req.query.days) || 30));
    const cur = `day > CURRENT_DATE - INTERVAL ${days} DAY`;
    const prev = `day > CURRENT_DATE - INTERVAL ${days * 2} DAY AND day <= CURRENT_DATE - INTERVAL ${days} DAY`;
    const totals = (where: string) =>
      pool.query<Rows>(
        `SELECT COUNT(*) views, COUNT(DISTINCT day, visitor) visits, COUNT(DISTINCT session) sessions,
                COUNT(DISTINCT CASE WHEN new_visitor THEN session END) newSessions,
                (SELECT MIN(day) FROM site_hits) firstDay
         FROM site_hits WHERE ${where}`,
      );
    const sessionStats = (where: string) =>
      pool.query<Rows>(
        `SELECT COUNT(*) sessions, SUM(n = 1) bounced, AVG(n) pages, AVG(TIMESTAMPDIFF(SECOND, a, z)) secs
         FROM (SELECT session, COUNT(*) n, MIN(at) a, MAX(at) z FROM site_hits WHERE ${where} GROUP BY session) s`,
      );
    const by = (col: string, limit = 12) =>
      pool.query<Rows>(`SELECT ${col} k, COUNT(DISTINCT day, visitor) v, COUNT(*) views FROM site_hits WHERE ${cur} GROUP BY ${col} ORDER BY v DESC LIMIT ${limit}`);
    const q = (sql: string) => pool.query<Rows>(sql).then(([r]) => r);
    const [tA, tpA, ssA, sspA, series, countries, devices, browsers, systems, sections, pages, landing, refs, liveA, recent] = await Promise.all([
      totals(cur).then(([r]) => r),
      totals(prev).then(([r]) => r),
      sessionStats(cur).then(([r]) => r),
      sessionStats(prev).then(([r]) => r),
      q(`SELECT DATE_FORMAT(day, '%Y-%m-%d') d, COUNT(*) views, COUNT(DISTINCT visitor) visitors FROM site_hits WHERE ${cur} GROUP BY day ORDER BY day`),
      by('country').then(([r]) => r),
      by('device', 5).then(([r]) => r),
      by('browser', 8).then(([r]) => r),
      by('os', 8).then(([r]) => r),
      by('section', 14).then(([r]) => r),
      q(`SELECT path k, COUNT(*) views, COUNT(DISTINCT day, visitor) v FROM site_hits WHERE ${cur} GROUP BY path ORDER BY views DESC LIMIT 10`),
      q(`SELECT path k, COUNT(*) v FROM site_hits WHERE ${cur} AND session_start GROUP BY path ORDER BY v DESC LIMIT 10`),
      q(`SELECT ref_host k, COUNT(*) v FROM site_hits WHERE ${cur} AND session_start GROUP BY ref_host ORDER BY v DESC LIMIT 200`),
      q(`SELECT COUNT(DISTINCT session) n FROM site_hits WHERE at > NOW() - INTERVAL 5 MINUTE`),
      q(`SELECT country, path, at FROM site_hits WHERE at > NOW() - INTERVAL 30 MINUTE ORDER BY id DESC LIMIT 8`),
    ]);
    const [t, tp, ss, ssp, live] = [tA[0], tpA[0], ssA[0], sspA[0], liveA[0]];

    const sources: Record<string, number> = {};
    const referrers: { host: string; sessions: number }[] = [];
    for (const r of refs) {
      const s = sourceOf(r.k ? String(r.k) : null);
      sources[s] = (sources[s] ?? 0) + num(r.v);
      if (r.k && referrers.length < 10) referrers.push({ host: String(r.k), sessions: num(r.v) });
    }
    const pack = (a: Rows) => a.map((r) => ({ key: r.k == null ? null : String(r.k), visitors: num(r.v), views: num(r.views) }));
    const period = (x: mysql.RowDataPacket, s: mysql.RowDataPacket) => ({
      views: num(x.views),
      visits: num(x.visits),
      sessions: num(x.sessions),
      newSessions: num(x.newSessions),
      bounceRate: num(s.sessions) ? num(s.bounced) / num(s.sessions) : null,
      pagesPerSession: num(s.sessions) ? num(s.pages) : null,
      avgSessionSec: num(s.sessions) ? num(s.secs) : null,
    });
    res.json({
      days,
      since: t.firstDay ? new Date(t.firstDay).toISOString().slice(0, 10) : null,
      current: period(t, ss),
      previous: period(tp, ssp),
      series: series.map((r) => ({ date: String(r.d), views: num(r.views), visitors: num(r.visitors) })),
      countries: pack(countries),
      devices: pack(devices),
      browsers: pack(browsers),
      systems: pack(systems),
      sections: pack(sections),
      pages: pack(pages),
      landing: landing.map((r) => ({ key: String(r.k), sessions: num(r.v) })),
      sources: Object.entries(sources).map(([key, sessions]) => ({ key, sessions })).sort((a, b) => b.sessions - a.sessions),
      referrers,
      live: { sessions: num(live.n), recent: recent.map((r) => ({ country: r.country ? String(r.country) : null, path: String(r.path), at: new Date(r.at).toISOString() })) },
    });
  } catch (err) {
    next(err);
  }
});
