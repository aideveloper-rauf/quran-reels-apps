/**
 * Public Daily Islamic Newsletter routes: published issues, the archive, subscribing (with a
 * confirmation email) and unsubscribing. Unpublished and draft issues are never shown here.
 */
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';
import { qatarToday } from '../../lib/newsletter/collect.js';
import { isNlLang, localize, NL_LANGS, type NlLang } from '../../lib/newsletter/i18n.js';
import { cleanPlace, confirmSubscriber, getPreferences, requestPlace, savePreferences, subscribe, toIssue, unsubscribe } from '../../lib/newsletter/service.js';

const SITE = 'https://quranstudio.org';
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const newsletterRouter = Router();

newsletterRouter.use((_req, res, next) => {
  if (!getMysqlPool()) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'The newsletter is not available right now.' } });
    return;
  }
  next();
});

/** Today's (or the latest published) issue with the dates of the archive. */
newsletterRouter.get('/latest', async (req, res, next) => {
  try {
    const pool = getMysqlPool()!;
    const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT * FROM newsletters WHERE status = 'published' AND issue_date <= ? ORDER BY issue_date DESC LIMIT 1", [qatarToday()]);
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ issue: rows[0] ? publicIssue(rows[0], req.query.lang) : null });
  } catch (err) {
    next(err);
  }
});

/** Archive: newest first, 30 a page, optionally one month (YYYY-MM). */
newsletterRouter.get('/archive', async (req, res, next) => {
  try {
    const month = typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month) ? req.query.month : null;
    const page = Math.min(100, Math.max(1, Number(req.query.page) || 1));
    const where = ["status = 'published'", 'issue_date <= ?'];
    const args: unknown[] = [qatarToday()];
    if (month) (where.push("DATE_FORMAT(issue_date, '%Y-%m') = ?"), args.push(month));
    const [rows] = await getMysqlPool()!.query<mysql.RowDataPacket[]>(
      `SELECT issue_date, JSON_UNQUOTE(JSON_EXTRACT(content_json, '$.ayah.data.translation')) AS ayah,
              JSON_UNQUOTE(JSON_EXTRACT(content_json, '$.ayah.data.surahName')) AS surah,
              JSON_UNQUOTE(JSON_EXTRACT(content_json, '$.hijri')) AS hijri
         FROM newsletters WHERE ${where.join(' AND ')} ORDER BY issue_date DESC LIMIT 31 OFFSET ?`,
      [...args, (page - 1) * 30],
    );
    res.set('Cache-Control', 'public, max-age=300');
    res.json({
      items: rows.slice(0, 30).map((r) => ({
        date: r.issue_date instanceof Date ? r.issue_date.toISOString().slice(0, 10) : String(r.issue_date).slice(0, 10),
        hijri: r.hijri && r.hijri !== 'null' ? r.hijri : '',
        ayah: r.ayah && r.ayah !== 'null' ? String(r.ayah).slice(0, 140) : '',
        surah: r.surah && r.surah !== 'null' ? r.surah : '',
      })),
      more: rows.length > 30,
    });
  } catch (err) {
    next(err);
  }
});

newsletterRouter.get('/issue/:date', async (req, res, next) => {
  try {
    if (!DATE.test(req.params.date)) {
      res.status(400).json({ error: { code: 'INVALID_DATE', message: 'Use a date like 2026-12-20.' } });
      return;
    }
    const [rows] = await getMysqlPool()!.query<mysql.RowDataPacket[]>("SELECT * FROM newsletters WHERE issue_date = ? AND status = 'published'", [req.params.date]);
    if (!rows[0]) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'There is no newsletter for that date.' } });
      return;
    }
    res.set('Cache-Control', 'public, max-age=300');
    res.json({ issue: publicIssue(rows[0], req.query.lang) });
  } catch (err) {
    next(err);
  }
});

/** An issue in one of the newsletter's languages (English when none is asked). */
function publicIssue(r: mysql.RowDataPacket, lang: unknown) {
  const i = toIssue(r);
  return { date: i.date, publishedAt: i.publishedAt, content: localize(i.content, isNlLang(lang) ? lang : 'en') };
}

const LANG = z.enum(NL_LANGS as unknown as [NlLang, ...NlLang[]]);
const SubscribeBody = z.object({ email: z.string().trim().toLowerCase().email().max(255), lang: LANG.optional().catch(undefined) });

newsletterRouter.post('/subscribe', async (req, res, next) => {
  try {
    const p = SubscribeBody.safeParse(req.body);
    if (!p.success) {
      res.status(400).json({ error: { code: 'INVALID_EMAIL', message: 'Please enter a valid email address.' } });
      return;
    }
    await subscribe(getMysqlPool()!, p.data.email, { lang: p.data.lang, place: requestPlace(req.headers) });
    // The same answer for every address, so the form never tells who is already subscribed.
    res.json({ message: 'Please check your inbox and tap the confirmation link. The newsletter starts after you confirm.' });
  } catch (err) {
    next(err);
  }
});

newsletterRouter.get('/confirm', async (req, res, next) => {
  try {
    const ok = await confirmSubscriber(getMysqlPool()!, Number(req.query.s), Number(req.query.at), String(req.query.t ?? ''));
    res.redirect(303, `${SITE}/daily-newsletter?subscribed=${ok ? '1' : 'invalid'}`);
  } catch (err) {
    next(err);
  }
});

/** Language and city of one reader, opened from the signed link in their own newsletter. */
newsletterRouter.get('/preferences', async (req, res, next) => {
  try {
    const prefs = await getPreferences(getMysqlPool()!, Number(req.query.s), String(req.query.t ?? ''));
    res.set('Cache-Control', 'private, no-store');
    if (!prefs) res.status(400).json({ error: { code: 'INVALID_LINK', message: 'This link is not valid. Use the link in your latest newsletter email.' } });
    else res.json(prefs);
  } catch (err) {
    next(err);
  }
});

newsletterRouter.post('/preferences', async (req, res, next) => {
  try {
    const lang = LANG.safeParse(req.body?.lang);
    const place = req.body?.place ? cleanPlace(req.body.place) : null;
    if (!lang.success || (req.body?.place && !place)) {
      res.status(400).json({ error: { code: 'INVALID_INPUT', message: 'Please choose a language and a city from the lists.' } });
      return;
    }
    if (!(await savePreferences(getMysqlPool()!, Number(req.body?.s), String(req.body?.t ?? ''), lang.data, place))) {
      res.status(400).json({ error: { code: 'INVALID_LINK', message: 'This link is not valid. Use the link in your latest newsletter email.' } });
      return;
    }
    res.json({ saved: true });
  } catch (err) {
    next(err);
  }
});

/**
 * Unsubscribe link. A GET (link scanners open links too) only leads to the page with the button;
 * the POST does it: from that page, or straight from Gmail / Outlook's one-click unsubscribe (RFC 8058).
 */
newsletterRouter.get('/unsubscribe', (req, res) => {
  const s = encodeURIComponent(String(req.query.s ?? ''));
  const t = encodeURIComponent(String(req.query.t ?? ''));
  res.redirect(303, `${SITE}/daily-newsletter?unsubscribe=1&s=${s}&t=${t}`);
});

newsletterRouter.post('/unsubscribe', async (req, res, next) => {
  try {
    const s = Number(req.query.s ?? req.body?.s);
    const t = String(req.query.t ?? req.body?.t ?? '');
    const email = await unsubscribe(getMysqlPool()!, s, t);
    if (!email) {
      res.status(400).json({ error: { code: 'INVALID_LINK', message: 'This unsubscribe link is not valid.' } });
      return;
    }
    res.json({ unsubscribed: true, message: 'You are unsubscribed. You will not receive the newsletter again.' });
  } catch (err) {
    next(err);
  }
});
