/**
 * Daily Islamic Newsletter: settings, making an issue, publishing, subscribers and sending.
 * Used by the public and admin routes and by the scheduled job (infrastructure/cron/newsletter.ts).
 *
 * Rules:
 *  - one issue per date (Asia/Qatar); making it again replaces its content only when asked;
 *  - emails go only to confirmed subscribers (website form with a confirmation link, members with
 *    a verified email when "include members" is on, or people an admin adds), never to someone
 *    who unsubscribed; every email has a one-click unsubscribe link and header;
 *  - each subscriber gets an issue at most once, even when a send is retried.
 */
import crypto from 'node:crypto';
import type mysql from 'mysql2/promise';
import { env } from '../../config/env.js';
import { sendMail } from '../mailer.js';
import { collectIssue, qatarToday, SITE_URL, type IssueContent } from './collect.js';
import { esc, issueUrl, renderEmail } from './email.js';

type Rows = mysql.RowDataPacket[];

export interface NewsletterSettings {
  autoGenerate: boolean;
  autoPublish: boolean;
  autoSend: boolean;
  /** Qatar time, HH:MM: the email goes out from then on. */
  sendTime: string;
  /** Members with a verified email receive it unless they unsubscribe. */
  includeMembers: boolean;
}
const DEFAULTS: NewsletterSettings = { autoGenerate: true, autoPublish: true, autoSend: true, sendTime: '06:00', includeMembers: true };

export async function getNewsletterSettings(pool: mysql.Pool): Promise<NewsletterSettings> {
  const [rows] = await pool.query<Rows>("SELECT value_json FROM system_settings WHERE setting_key = 'newsletter'");
  const raw = rows[0]?.value_json;
  const v = typeof raw === 'string' ? JSON.parse(raw) : (raw ?? {});
  return { ...DEFAULTS, ...v };
}

export async function saveNewsletterSettings(pool: mysql.Pool, value: NewsletterSettings, userId: string) {
  await pool.query(
    `INSERT INTO system_settings (setting_key, value_json, updated_by_user_id) VALUES ('newsletter', ?, ?)
     ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_by_user_id = VALUES(updated_by_user_id)`,
    [JSON.stringify(value), userId],
  );
}

export async function logRun(pool: mysql.Pool, kind: string, issueDate: string | null, ok: boolean, message: string) {
  await pool.query('INSERT INTO newsletter_runs (kind, issue_date, ok, message) VALUES (?, ?, ?, ?)', [kind, issueDate, ok ? 1 : 0, message.slice(0, 1000)]).catch(() => undefined);
}

export interface IssueRow {
  id: number;
  date: string;
  status: 'draft' | 'published' | 'unpublished';
  content: IssueContent;
  generatedAt: string;
  publishedAt: string | null;
  sendAfter: string | null;
  emailStartedAt: string | null;
  emailFinishedAt: string | null;
  emailSent: number;
  emailFailed: number;
  editedAt: string | null;
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);
const ymd = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

export function toIssue(r: mysql.RowDataPacket): IssueRow {
  return {
    id: Number(r.id),
    date: ymd(r.issue_date),
    status: r.status,
    content: typeof r.content_json === 'string' ? JSON.parse(r.content_json) : r.content_json,
    generatedAt: iso(r.generated_at)!,
    publishedAt: iso(r.published_at),
    sendAfter: iso(r.send_after),
    emailStartedAt: iso(r.email_started_at),
    emailFinishedAt: iso(r.email_finished_at),
    emailSent: Number(r.email_sent),
    emailFailed: Number(r.email_failed),
    editedAt: iso(r.edited_at),
  };
}

export async function getIssue(pool: mysql.Pool, date: string): Promise<IssueRow | null> {
  const [rows] = await pool.query<Rows>('SELECT * FROM newsletters WHERE issue_date = ?', [date]);
  return rows[0] ? toIssue(rows[0]) : null;
}

/** Makes the issue for a date. An existing issue is kept unless replace is true. */
export async function generateIssue(pool: mysql.Pool, date: string, opts: { replace?: boolean; publish?: boolean } = {}): Promise<{ issue: IssueRow; created: boolean }> {
  const existing = await getIssue(pool, date);
  if (existing && !opts.replace) return { issue: existing, created: false };
  const content = await collectIssue(pool, date);
  const missing = (['ayah', 'hadith', 'dua', 'dhikr', 'news', 'prayer', 'talk'] as const).filter((k) => !content[k].ok);
  if (existing) {
    await pool.query('UPDATE newsletters SET content_json = ?, generated_at = CURRENT_TIMESTAMP(3), edited_by = NULL, edited_at = NULL WHERE id = ?', [JSON.stringify(content), existing.id]);
  } else {
    await pool.query(
      `INSERT INTO newsletters (issue_date, status, content_json, published_at) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [date, opts.publish ? 'published' : 'draft', JSON.stringify(content), opts.publish ? new Date() : null],
    );
  }
  await logRun(pool, 'generate', date, missing.length < 4, missing.length ? `Made the issue; not available today: ${missing.join(', ')}.` : 'Made the issue with every section.');
  return { issue: (await getIssue(pool, date))!, created: !existing };
}

export async function setStatus(pool: mysql.Pool, date: string, status: 'published' | 'unpublished' | 'draft') {
  await pool.query(
    `UPDATE newsletters SET status = ?, published_at = IF(? = 'published', COALESCE(published_at, CURRENT_TIMESTAMP(3)), published_at) WHERE issue_date = ?`,
    [status, status, date],
  );
}

/* ------------------------------ subscribers ------------------------------ */

function token(purpose: string, parts: (string | number)[]): string {
  return crypto.createHmac('sha256', env.JWT_SECRET).update(`qs-newsletter:${purpose}:${parts.join(':')}`).digest('base64url').slice(0, 32);
}
const sameToken = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function unsubscribeUrl(id: number, email: string) {
  return `${SITE_URL}/api/v1/newsletter/unsubscribe?s=${id}&t=${token('unsub', [id, email.toLowerCase()])}`;
}
export function checkUnsubscribe(id: number, email: string, t: string) {
  return sameToken(t, token('unsub', [id, email.toLowerCase()]));
}
function confirmUrl(id: number, email: string, sentAt: number) {
  return `${SITE_URL}/api/v1/newsletter/confirm?s=${id}&at=${sentAt}&t=${token('confirm', [id, email.toLowerCase(), sentAt])}`;
}
export function checkConfirm(id: number, email: string, at: number, t: string) {
  return Date.now() - at < 7 * 86_400_000 && sameToken(t, token('confirm', [id, email.toLowerCase(), at]));
}

/** Members with a verified email become confirmed subscribers (anyone who unsubscribed stays out). */
export async function syncMembers(pool: mysql.Pool): Promise<number> {
  const [r] = await pool.query<mysql.ResultSetHeader>(
    `INSERT IGNORE INTO newsletter_subscribers (email, user_id, source, status, confirmed_at)
     SELECT LOWER(email), id, 'account', 'confirmed', CURRENT_TIMESTAMP(3) FROM users WHERE email_verified_at IS NOT NULL AND is_active = 1`,
  );
  return r.affectedRows;
}

/** Website form: a confirmation email first (double opt-in). Answers the same way whatever the address's state. */
export async function subscribe(pool: mysql.Pool, emailRaw: string): Promise<void> {
  const email = emailRaw.trim().toLowerCase();
  const [rows] = await pool.query<Rows>('SELECT id, status, confirm_sent_at FROM newsletter_subscribers WHERE email = ?', [email]);
  const row = rows[0];
  if (row?.status === 'confirmed') return;
  // At most one confirmation email per address every 10 minutes.
  if (row?.confirm_sent_at && Date.now() - new Date(row.confirm_sent_at).getTime() < 10 * 60_000) return;
  const at = Date.now();
  let id: number;
  if (row) {
    id = Number(row.id);
    await pool.query("UPDATE newsletter_subscribers SET status = IF(status = 'unsubscribed', 'pending', status), confirm_sent_at = ? WHERE id = ?", [new Date(at), id]);
    if (row.status === 'unsubscribed') await pool.query("UPDATE newsletter_subscribers SET status = 'pending', source = 'form' WHERE id = ?", [id]);
  } else {
    const [ins] = await pool.query<mysql.ResultSetHeader>("INSERT INTO newsletter_subscribers (email, source, status, confirm_sent_at) VALUES (?, 'form', 'pending', ?)", [email, new Date(at)]);
    id = ins.insertId;
  }
  const url = confirmUrl(id, email, at);
  await sendMail({
    to: email,
    subject: 'Confirm your Quran Studio Daily Newsletter',
    text: `Assalamu alaikum,\n\nPlease confirm that you want the Quran Studio Daily Islamic Newsletter (one email a day: Quran, hadith, dua, adhkar, news and prayer times):\n${url}\n\nIf you did not ask for it, ignore this email and nothing will be sent.\n\n— Quran Studio`,
    html: `<!doctype html><html><body style="margin:0;background:#EDE5D3"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDE5D3" style="background:#EDE5D3"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="520" cellpadding="0" cellspacing="0" bgcolor="#FBF7EE" style="max-width:100%;background:#FBF7EE;border:1px solid #E7DCC0;border-radius:16px"><tr><td style="padding:28px;font:15px/1.6 'Segoe UI',Arial,sans-serif;color:#1E2A23">
<p style="margin:0;font:600 20px Georgia,serif;color:#0B5D3B">Quran Studio · Daily Islamic Newsletter</p>
<p>Assalamu alaikum,</p><p>Please confirm that you want one email a day with the Quran ayah, hadith, dua and adhkar of the day, Islamic news and the prayer times.</p>
<p style="margin:24px 0"><a href="${esc(url)}" style="background:#0B5D3B;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:22px;font-weight:600">Yes, send me the newsletter</a></p>
<p style="font-size:13px;color:#5B6B62">If you did not ask for it, ignore this email and nothing will be sent.</p></td></tr></table></td></tr></table></body></html>`,
  });
}

export async function confirmSubscriber(pool: mysql.Pool, id: number, at: number, t: string): Promise<boolean> {
  const [rows] = await pool.query<Rows>('SELECT email, status FROM newsletter_subscribers WHERE id = ?', [id]);
  if (!rows[0] || !checkConfirm(id, String(rows[0].email), at, t)) return false;
  await pool.query("UPDATE newsletter_subscribers SET status = 'confirmed', confirmed_at = CURRENT_TIMESTAMP(3), unsubscribed_at = NULL WHERE id = ?", [id]);
  return true;
}

export async function unsubscribe(pool: mysql.Pool, id: number, t: string): Promise<string | null> {
  const [rows] = await pool.query<Rows>('SELECT email FROM newsletter_subscribers WHERE id = ?', [id]);
  if (!rows[0] || !checkUnsubscribe(id, String(rows[0].email), t)) return null;
  await pool.query("UPDATE newsletter_subscribers SET status = 'unsubscribed', unsubscribed_at = CURRENT_TIMESTAMP(3) WHERE id = ?", [id]);
  return String(rows[0].email);
}

/* --------------------------------- sending -------------------------------- */

/** Sends a published issue to every confirmed subscriber who has not received it yet. */
export async function sendIssue(pool: mysql.Pool, date: string, opts: { onlyEmail?: string } = {}): Promise<{ sent: number; failed: number; skipped: string | null }> {
  // One send at a time across the API and the scheduled job (a database lock, released when done).
  const lock = await pool.getConnection();
  const [[got]] = await lock.query<Rows>("SELECT GET_LOCK('qs_newsletter_send', 0) AS l");
  if (Number(got.l) !== 1) {
    lock.release();
    return { sent: 0, failed: 0, skipped: 'A send is already running.' };
  }
  try {
    const issue = await getIssue(pool, date);
    if (!issue) return { sent: 0, failed: 0, skipped: 'There is no issue for that date.' };
    if (issue.status !== 'published' && !opts.onlyEmail) return { sent: 0, failed: 0, skipped: 'The issue is not published.' };
    const settings = await getNewsletterSettings(pool);
    if (settings.includeMembers) await syncMembers(pool);
    const { subject, html, text } = renderEmail(issue.content);

    if (opts.onlyEmail) {
      // A test copy to one address (the admin): not counted, not logged as a subscriber send.
      const ok = await sendMail({ to: opts.onlyEmail, subject: `[Test] ${subject}`, html: html.replaceAll('{{UNSUBSCRIBE_URL}}', issueUrl(date)), text: text.replaceAll('{{UNSUBSCRIBE_URL}}', issueUrl(date)) });
      return { sent: ok ? 1 : 0, failed: ok ? 0 : 1, skipped: null };
    }

    const [subs] = await pool.query<Rows>(
      `SELECT s.id, s.email FROM newsletter_subscribers s
        LEFT JOIN newsletter_sends d ON d.newsletter_id = ? AND d.subscriber_id = s.id
       WHERE s.status = 'confirmed' AND (s.source <> 'account' OR ?) AND (d.status IS NULL OR (d.status = 'failed' AND d.attempts < 3))
       ORDER BY s.id`,
      [issue.id, settings.includeMembers ? 1 : 0],
    );
    await pool.query('UPDATE newsletters SET email_started_at = COALESCE(email_started_at, CURRENT_TIMESTAMP(3)) WHERE id = ?', [issue.id]);
    let sent = 0;
    let failed = 0;
    for (const s of subs) {
      const unsub = unsubscribeUrl(Number(s.id), String(s.email));
      const ok = await sendMail({
        to: String(s.email),
        subject,
        html: html.replaceAll('{{UNSUBSCRIBE_URL}}', esc(unsub)),
        text: text.replaceAll('{{UNSUBSCRIBE_URL}}', unsub),
        headers: { 'List-Unsubscribe': `<${unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click', 'List-Id': 'Quran Studio Daily <daily.quranstudio.org>' },
      });
      await pool.query(
        `INSERT INTO newsletter_sends (newsletter_id, subscriber_id, status, error_message) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status), error_message = VALUES(error_message), attempts = attempts + 1`,
        [issue.id, s.id, ok ? 'sent' : 'failed', ok ? null : 'The mail server did not accept it (see the email log).'],
      );
      if (ok) {
        sent++;
        await pool.query('UPDATE newsletter_subscribers SET last_sent_date = ? WHERE id = ?', [date, s.id]);
      } else failed++;
      await new Promise((r) => setTimeout(r, 400)); // gentle pace for the mail server and receivers
    }
    const [[totals]] = await pool.query<Rows>(
      "SELECT SUM(status = 'sent') AS sent, SUM(status = 'failed') AS failed FROM newsletter_sends WHERE newsletter_id = ?",
      [issue.id],
    );
    await pool.query('UPDATE newsletters SET email_finished_at = CURRENT_TIMESTAMP(3), email_sent = ?, email_failed = ? WHERE id = ?', [Number(totals.sent) || 0, Number(totals.failed) || 0, issue.id]);
    await logRun(pool, 'send', date, failed === 0, `Sent to ${sent} subscriber${sent === 1 ? '' : 's'}${failed ? `, ${failed} failed` : ''}.`);
    return { sent, failed, skipped: null };
  } finally {
    await lock.query("SELECT RELEASE_LOCK('qs_newsletter_send')").catch(() => undefined);
    lock.release();
  }
}

/** Qatar time now as HH:MM. */
function qatarClock(now = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Qatar', hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
}

/**
 * The scheduled step (every 10 minutes): make and publish today's issue if it is missing, and send
 * it once the send time has passed. Safe to run any number of times.
 */
export async function scheduledRun(pool: mysql.Pool): Promise<string> {
  const settings = await getNewsletterSettings(pool);
  const date = qatarToday();
  let issue = await getIssue(pool, date);
  const notes: string[] = [];
  if (!issue && settings.autoGenerate) {
    try {
      issue = (await generateIssue(pool, date, { publish: settings.autoPublish })).issue;
      notes.push(`made ${date}${settings.autoPublish ? ' and published it' : ' as a draft'}`);
    } catch (e) {
      await logRun(pool, 'generate', date, false, `Could not make the issue: ${(e as Error).message}`);
      return `generate failed: ${(e as Error).message}`;
    }
  }
  if (issue && settings.autoSend && issue.status === 'published' && !issue.emailFinishedAt && qatarClock() >= settings.sendTime) {
    const r = await sendIssue(pool, date);
    notes.push(r.skipped ?? `sent ${r.sent}, failed ${r.failed}`);
  }
  return notes.join('; ') || 'nothing to do';
}

export { qatarToday, renderEmail, issueUrl };
