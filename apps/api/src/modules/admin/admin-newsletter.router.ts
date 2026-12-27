/**
 * Daily Newsletter management (admin panel): overview, issues (preview, edit, make again,
 * publish / unpublish, test email, send), subscribers, delivery logs, automation runs and settings.
 * Sending to everyone asks for a fresh two-factor code. Every change is audit-logged.
 *
 * Editing keeps the content rules: the Quran ayah is chosen by reference only (its text is read
 * from the verified edition), and every edited section keeps a source.
 */
import { Router, type Request } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';
import { requireFreshCode } from '../../lib/mfa.js';
import { ayahFor, collectLocalTexts, qatarToday } from '../../lib/newsletter/collect.js';
import { renderEmail } from '../../lib/newsletter/email.js';
import { isNlLang } from '../../lib/newsletter/i18n.js';
import {
  generateIssue, getIssue, getNewsletterSettings, logRun, saveNewsletterSettings, sendIssue, setStatus, subscribe, syncMembers, toIssue,
} from '../../lib/newsletter/service.js';

type Rows = mysql.RowDataPacket[];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const adminNewsletterRouter = Router();

async function audit(req: Request, action: string, target: string, meta: object = {}) {
  await getMysqlPool()!
    .query(`INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, ?, 'newsletter', ?, ?, ?)`, [
      req.authUser!.userId,
      action,
      target,
      JSON.stringify(meta),
      req.ip ?? null,
    ])
    .catch(() => undefined);
}

function dateParam(v: unknown): string {
  const s = String(v ?? '');
  if (!DATE.test(s)) throw Object.assign(new Error('Use a date like 2026-12-20.'), { status: 400 });
  return s;
}

adminNewsletterRouter.get('/newsletter', async (_req, res, next) => {
  try {
    const pool = getMysqlPool()!;
    const [[subs], [issues], [runs], settings] = await Promise.all([
      pool.query<Rows>('SELECT status, source, COUNT(*) AS n FROM newsletter_subscribers GROUP BY status, source'),
      pool.query<Rows>('SELECT * FROM newsletters ORDER BY issue_date DESC LIMIT 60'),
      pool.query<Rows>('SELECT * FROM newsletter_runs ORDER BY id DESC LIMIT 60'),
      getNewsletterSettings(pool),
    ]);
    const [[members]] = await pool.query<Rows>('SELECT COALESCE(SUM(email_verified_at IS NOT NULL), 0) AS n, COALESCE(SUM(email_verified_at IS NULL), 0) AS unverified FROM users WHERE is_active = 1');
    res.json({
      today: qatarToday(),
      settings,
      verifiedMembers: Number(members.n),
      unverifiedMembers: Number(members.unverified),
      subscribers: subs.map((s) => ({ status: s.status, source: s.source, count: Number(s.n) })),
      issues: issues.map((r) => {
        const i = toIssue(r);
        const missing = (['ayah', 'hadith', 'dua', 'dhikr', 'news', 'prayer', 'talk'] as const).filter((k) => !i.content[k]?.ok);
        return { ...i, content: undefined, missing, ayah: i.content.ayah.ok ? `${i.content.ayah.data.surahName} ${i.content.ayah.data.surah}:${i.content.ayah.data.ayah}` : null };
      }),
      runs: runs.map((r) => ({ id: Number(r.id), at: new Date(r.run_at).toISOString(), kind: r.kind, date: r.issue_date ? new Date(r.issue_date).toISOString().slice(0, 10) : null, ok: Boolean(r.ok), message: r.message })),
    });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.get('/newsletter/issues/:date', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const issue = await getIssue(getMysqlPool()!, date);
    if (!issue) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'There is no issue for that date yet.' } });
      return;
    }
    const lang = isNlLang(req.query.lang) ? req.query.lang : 'en';
    const preview = renderEmail(issue.content, { lang });
    res.json({ issue, previewHtml: preview.html.replace(/\{\{(UNSUBSCRIBE|PREFS)_URL\}\}/g, '#'), subject: preview.subject });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.get('/newsletter/issues/:date/sends', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const [rows] = await getMysqlPool()!.query<Rows>(
      `SELECT s.email, d.status, d.error_message, d.attempts, d.sent_at FROM newsletter_sends d
         JOIN newsletters n ON n.id = d.newsletter_id JOIN newsletter_subscribers s ON s.id = d.subscriber_id
        WHERE n.issue_date = ? ORDER BY d.sent_at DESC LIMIT 1000`,
      [date],
    );
    res.json({ items: rows.map((r) => ({ email: r.email, status: r.status, error: r.error_message, attempts: Number(r.attempts), at: new Date(r.sent_at).toISOString() })) });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.post('/newsletter/issues/:date/generate', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const pool = getMysqlPool()!;
    const before = await getIssue(pool, date);
    const settings = await getNewsletterSettings(pool);
    const { issue } = await generateIssue(pool, date, { replace: Boolean(req.body?.replace), publish: settings.autoPublish && date <= qatarToday() });
    await audit(req, before ? 'newsletter.regenerated' : 'newsletter.generated', date);
    res.json({ issue });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.post('/newsletter/issues/:date/status', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const status = z.enum(['published', 'unpublished', 'draft']).parse(req.body?.status);
    const pool = getMysqlPool()!;
    if (!(await getIssue(pool, date))) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'There is no issue for that date yet.' } });
      return;
    }
    await setStatus(pool, date, status);
    await audit(req, `newsletter.${status}`, date);
    res.json({ issue: await getIssue(pool, date) });
  } catch (err) {
    next(err);
  }
});

const str = (max: number) => z.string().trim().min(1).max(max);
const EDITS = {
  ayah: z.object({ surah: z.coerce.number().int().min(1).max(114), ayah: z.coerce.number().int().min(1).max(286) }),
  hadith: z.object({ arabic: str(2000), english: str(2000), attribution: str(300), grade: str(80), title: z.string().max(300).default(''), link: z.string().url().max(500) }),
  dua: z.object({ title: z.string().max(200).default(''), arabic: str(1500), transliteration: z.string().max(1500).default(''), translation: str(1500), reference: str(300), repeat: z.coerce.number().int().min(1).max(1000).default(1), link: z.string().url().max(500) }),
  dhikr: z.object({ chapter: str(200), chapterAr: z.string().max(200).default(''), reference: str(300), arabic: str(1500), transliteration: z.string().max(1500).default(''), translation: str(1500), repeat: z.coerce.number().int().min(1).max(1000).default(1), link: z.string().url().max(500) }),
  talk: z.object({ id: z.string().regex(/^[\w-]{11}$/), title: str(300), speaker: str(120), text: z.string().max(400).default(''), date: z.string().regex(DATE) }),
};
const SOURCE = z.object({ name: str(200), url: z.string().url().max(500) });

/** Edit one section, or turn it off with a message. The Quran section takes a reference only. */
adminNewsletterRouter.put('/newsletter/issues/:date/sections/:section', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const section = z.enum(['ayah', 'hadith', 'dua', 'dhikr', 'talk', 'news', 'prayer']).parse(req.params.section);
    const pool = getMysqlPool()!;
    const issue = await getIssue(pool, date);
    if (!issue) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'There is no issue for that date yet.' } });
      return;
    }
    let value: unknown;
    if (req.body?.off) {
      value = { ok: false, message: z.string().trim().min(3).max(300).parse(req.body.message ?? 'This section is not available today.') };
    } else if (section === 'ayah') {
      const p = EDITS.ayah.parse(req.body?.data);
      value = await ayahFor(pool, p.surah, p.ayah);
      if (!(value as { ok: boolean }).ok) {
        res.status(400).json({ error: { code: 'NOT_FOUND', message: 'That ayah was not found in the verified edition.' } });
        return;
      }
    } else if (section === 'news' || section === 'prayer') {
      res.status(400).json({ error: { code: 'NOT_EDITABLE', message: 'News and prayer times come from their sources; make the issue again to refresh them, or turn the section off.' } });
      return;
    } else {
      const data = EDITS[section].parse(req.body?.data);
      const source = SOURCE.parse(req.body?.source);
      const extra =
        section === 'talk'
          ? { thumb: `https://i.ytimg.com/vi/${(data as { id: string }).id}/hqdefault.jpg`, link: `https://quranstudio.org/talks?v=${(data as { id: string }).id}` }
          : section === 'hadith'
            ? { id: 'edited', attributionAr: '', gradeAr: '', sourceLink: source.url }
            : {};
      value = { ok: true, data: { ...data, ...extra }, source };
    }
    const content = { ...issue.content, [section]: value };
    // The translations follow the edit: a new ayah gets its own, a hand-written section has none.
    content.l10n = await collectLocalTexts(pool, content);
    if (section === 'talk') delete content.l10n.ar?.talk;
    await pool.query('UPDATE newsletters SET content_json = ?, edited_by = ?, edited_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [JSON.stringify(content), req.authUser!.userId, issue.id]);
    await audit(req, 'newsletter.section_edited', date, { section, off: Boolean(req.body?.off) });
    res.json({ issue: await getIssue(pool, date) });
  } catch (err) {
    next(err);
  }
});

/** A copy to the signed-in admin's own address. */
adminNewsletterRouter.post('/newsletter/issues/:date/test', async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const pool = getMysqlPool()!;
    const [[me]] = await pool.query<Rows>('SELECT email FROM users WHERE id = ?', [req.authUser!.userId]);
    const r = await sendIssue(pool, date, { onlyEmail: String(me.email), lang: isNlLang(req.body?.lang) ? req.body.lang : undefined });
    if (r.skipped) {
      res.status(409).json({ error: { code: 'NOT_SENT', message: r.skipped } });
      return;
    }
    res.json({ sent: r.sent === 1, to: me.email });
  } catch (err) {
    next(err);
  }
});

/** Send to all confirmed subscribers now (anyone who already has it is skipped). */
adminNewsletterRouter.post('/newsletter/issues/:date/send', requireFreshCode, async (req, res, next) => {
  try {
    const date = dateParam(req.params.date);
    const r = await sendIssue(getMysqlPool()!, date);
    if (r.skipped) {
      res.status(409).json({ error: { code: 'NOT_SENT', message: r.skipped } });
      return;
    }
    await audit(req, 'newsletter.sent', date, r);
    res.json(r);
  } catch (err) {
    next(err);
  }
});

const SettingsBody = z.object({
  autoGenerate: z.boolean(),
  autoPublish: z.boolean(),
  autoSend: z.boolean(),
  sendTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  includeMembers: z.boolean(),
  includeUnverified: z.boolean().default(false),
});

adminNewsletterRouter.put('/newsletter/settings', async (req, res, next) => {
  try {
    const value = SettingsBody.parse(req.body);
    const pool = getMysqlPool()!;
    await saveNewsletterSettings(pool, value, req.authUser!.userId);
    if (value.includeMembers) await syncMembers(pool, value.includeUnverified);
    await audit(req, 'newsletter.settings', 'settings', value);
    await logRun(pool, 'settings', null, true, `Settings changed: making ${value.autoGenerate ? 'on' : 'off'}, publishing ${value.autoPublish ? 'on' : 'off'}, sending ${value.autoSend ? `on at ${value.sendTime}` : 'off'}, members ${value.includeMembers ? 'included' : 'not included'}, unverified members ${value.includeUnverified ? 'included' : 'not included'}.`);
    res.json({ settings: value });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.get('/newsletter/subscribers', async (req, res, next) => {
  try {
    const status = typeof req.query.status === 'string' && ['pending', 'confirmed', 'unsubscribed'].includes(req.query.status) ? req.query.status : null;
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase().slice(0, 100) : '';
    const where: string[] = [];
    const args: unknown[] = [];
    if (status) (where.push('status = ?'), args.push(status));
    if (q) (where.push('email LIKE ?'), args.push(`%${q.replace(/[%_\\]/g, '\\$&')}%`));
    const [rows] = await getMysqlPool()!.query<Rows>(
      `SELECT id, email, source, status, created_at, confirmed_at, unsubscribed_at, last_sent_date, lang, city, country FROM newsletter_subscribers
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY id DESC LIMIT 500`,
      args,
    );
    res.json({
      items: rows.map((r) => ({
        id: Number(r.id),
        email: r.email,
        source: r.source,
        status: r.status,
        lang: r.lang,
        place: r.city ? [r.city, r.country].filter(Boolean).join(', ') : null,
        createdAt: new Date(r.created_at).toISOString(),
        confirmedAt: r.confirmed_at ? new Date(r.confirmed_at).toISOString() : null,
        unsubscribedAt: r.unsubscribed_at ? new Date(r.unsubscribed_at).toISOString() : null,
        lastSent: r.last_sent_date ? new Date(r.last_sent_date).toISOString().slice(0, 10) : null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

/** Adding someone sends them the confirmation email: they are on the list only after they confirm. */
adminNewsletterRouter.post('/newsletter/subscribers', async (req, res, next) => {
  try {
    const email = z.string().trim().toLowerCase().email().max(255).parse(req.body?.email);
    await subscribe(getMysqlPool()!, email);
    await audit(req, 'newsletter.subscriber_invited', email);
    res.json({ invited: email });
  } catch (err) {
    next(err);
  }
});

adminNewsletterRouter.delete('/newsletter/subscribers/:id', async (req, res, next) => {
  try {
    const id = z.coerce.number().int().positive().parse(req.params.id);
    const [r] = await getMysqlPool()!.query<mysql.ResultSetHeader>(
      "UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP(3) WHERE id = ?",
      [id],
    );
    if (!r.affectedRows) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Subscriber not found.' } });
      return;
    }
    await audit(req, 'newsletter.subscriber_removed', String(id));
    res.json({ removed: true });
  } catch (err) {
    next(err);
  }
});

// Readable answers for bad input.
adminNewsletterRouter.use('/newsletter', (err: unknown, _req: Request, res: import('express').Response, next: import('express').NextFunction) => {
  if (err instanceof z.ZodError) {
    const i = err.issues[0];
    res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: `${i.path.join('.') || 'value'}: ${i.message}` } });
    return;
  }
  const status = (err as { status?: number }).status;
  if (status === 400) {
    res.status(400).json({ error: { code: 'INVALID_INPUT', message: (err as Error).message } });
    return;
  }
  next(err);
});
