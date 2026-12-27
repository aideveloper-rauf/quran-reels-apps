/**
 * Daily Islamic Newsletter: settings, making an issue, publishing, subscribers and sending.
 * Used by the public and admin routes and by the scheduled job (infrastructure/cron/newsletter.ts).
 *
 * Rules:
 *  - one issue per date (Asia/Qatar); making it again replaces its content only when asked;
 *  - emails go only to confirmed subscribers (website form with a confirmation link, or people an
 *    admin adds) and to members when "include members" is on (those who have not verified their email
 *    only when "include unverified" is on too), never to someone who unsubscribed; every email has a
 *    one-click unsubscribe link and header;
 *  - each reader gets it in their language, with their city's prayer times, at the send time on
 *    their own clock (Doha and Qatar time when their place is not known);
 *  - each subscriber gets an issue at most once, even when a send is retried.
 */
import crypto from 'node:crypto';
import type mysql from 'mysql2/promise';
import { env } from '../../config/env.js';
import { sendMail } from '../mailer.js';
import { collectIssue, collectLocalTexts, prayerSection, qatarToday, refreshFeeds, SITE_URL, type IssueContent } from './collect.js';
import { esc, issueUrl, renderEmail } from './email.js';
import { isNlLang, NL_LANGS, type NlLang } from './i18n.js';

type Rows = mysql.RowDataPacket[];

export interface NewsletterSettings {
  autoGenerate: boolean;
  autoPublish: boolean;
  autoSend: boolean;
  /** The reader's own clock, HH:MM: the email goes out from then on (until 22:00). */
  sendTime: string;
  /** Members with a verified email receive it unless they unsubscribe. */
  includeMembers: boolean;
  /** Members who have not verified their email yet receive it too. */
  includeUnverified: boolean;
}
const DEFAULTS: NewsletterSettings = { autoGenerate: true, autoPublish: true, autoSend: true, sendTime: '06:00', includeMembers: true, includeUnverified: false };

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

export function prefsUrl(id: number, email: string) {
  return `${SITE_URL}/daily-newsletter?prefs=1&s=${id}&t=${token('prefs', [id, email.toLowerCase()])}`;
}

export interface PlaceInput { lat: number; lng: number; city: string; country: string | null; timezone: string }
const validZone = (z: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: z });
    return true;
  } catch {
    return false;
  }
};
/** Checks a place that came from a request; null when anything is missing or wrong. */
export function cleanPlace(p: { lat?: unknown; lng?: unknown; city?: unknown; country?: unknown; timezone?: unknown } | null | undefined): PlaceInput | null {
  if (!p || p.lat == null || p.lng == null || p.lat === '' || p.lng === '') return null;
  const lat = Number(p.lat);
  const lng = Number(p.lng);
  const city = String(p.city ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 80);
  const timezone = String(p.timezone ?? '');
  const country = /^[A-Za-z]{2}$/.test(String(p.country ?? '')) ? String(p.country).toUpperCase() : null;
  if (!(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180) || !city || !timezone || timezone.length > 64 || !validZone(timezone)) return null;
  // Two decimals (about 1 km) are enough for prayer times: nothing more exact is kept.
  return { lat: Math.round(lat * 100) / 100, lng: Math.round(lng * 100) / 100, city, country, timezone };
}
/** The approximate place Cloudflare gives with a request (set by our edge worker only). */
export function requestPlace(headers: Record<string, unknown>): PlaceInput | null {
  let city = '';
  try {
    city = decodeURIComponent(String(headers['x-qs-city'] ?? ''));
  } catch {
    return null;
  }
  return cleanPlace({ lat: headers['x-qs-lat'], lng: headers['x-qs-lng'], city, country: headers['x-qs-country'], timezone: headers['x-qs-tz'] });
}

async function savePlace(pool: mysql.Pool, where: 'id' | 'user_id', key: number | string, p: PlaceInput, source: 'ip' | 'chosen') {
  await pool.query(
    `UPDATE newsletter_subscribers SET lat = ?, lng = ?, city = ?, country = ?, timezone = ?, place_source = ?, place_at = CURRENT_TIMESTAMP(3)
      WHERE ${where} = ? AND (? = 'chosen' OR place_source IS NULL OR place_source <> 'chosen')`,
    [p.lat, p.lng, p.city, p.country, p.timezone, source, key, source],
  );
}
/** Member signed in or came back: keep the city their newsletter's prayer times are for. */
export async function noteMemberPlace(pool: mysql.Pool, userId: string, headers: Record<string, unknown>) {
  const p = requestPlace(headers);
  if (p) await savePlace(pool, 'user_id', userId, p, 'ip');
}
/** Member's site language also becomes the newsletter's, unless they chose another one for it. */
export async function noteMemberLang(pool: mysql.Pool, userId: string, lang: string) {
  if (isNlLang(lang)) await pool.query("UPDATE newsletter_subscribers SET lang = ?, lang_source = 'site' WHERE user_id = ? AND lang_source <> 'chosen'", [lang, userId]);
}

export async function getPreferences(pool: mysql.Pool, id: number, t: string) {
  const [rows] = await pool.query<Rows>('SELECT email, lang, city FROM newsletter_subscribers WHERE id = ?', [id]);
  if (!rows[0] || !sameToken(t, token('prefs', [id, String(rows[0].email).toLowerCase()]))) return null;
  return { lang: String(rows[0].lang), city: rows[0].city ? String(rows[0].city) : null };
}
export async function savePreferences(pool: mysql.Pool, id: number, t: string, lang: NlLang, place: PlaceInput | null): Promise<boolean> {
  if (!(await getPreferences(pool, id, t))) return false;
  await pool.query("UPDATE newsletter_subscribers SET lang = ?, lang_source = 'chosen' WHERE id = ?", [lang, id]);
  if (place) await savePlace(pool, 'id', id, place, 'chosen');
  return true;
}

/** Members join the list (anyone who unsubscribed stays out); sending checks the settings again. */
export async function syncMembers(pool: mysql.Pool, includeUnverified = false): Promise<number> {
  const [r] = await pool.query<mysql.ResultSetHeader>(
    `INSERT IGNORE INTO newsletter_subscribers (email, user_id, source, status, confirmed_at, lang, lang_source)
     SELECT LOWER(u.email), u.id, 'account', 'confirmed', CURRENT_TIMESTAMP(3), IF(p.ui_language IN (?), p.ui_language, 'en'), 'site'
       FROM users u LEFT JOIN user_preferences p ON p.user_id = u.id
      WHERE (u.email_verified_at IS NOT NULL OR ?) AND u.is_active = 1`,
    [NL_LANGS, includeUnverified ? 1 : 0],
  );
  return r.affectedRows;
}

/** Website form: a confirmation email first (double opt-in). Answers the same way whatever the address's state. */
export async function subscribe(pool: mysql.Pool, emailRaw: string, opts: { lang?: NlLang; place?: PlaceInput | null } = {}): Promise<void> {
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
  if (opts.lang) await pool.query("UPDATE newsletter_subscribers SET lang = ?, lang_source = 'chosen' WHERE id = ?", [opts.lang, id]);
  if (opts.place) await savePlace(pool, 'id', id, opts.place, 'ip');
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

/** The readers an issue may go to under the current settings. */
const READERS = `s.status = 'confirmed' AND (s.source <> 'account' OR (? AND u.is_active = 1 AND (u.email_verified_at IS NOT NULL OR ?)))`;
const readerArgs = (s: NewsletterSettings) => [s.includeMembers ? 1 : 0, s.includeUnverified ? 1 : 0];

/** Adds the translations to an issue made before they existed. */
async function withTexts(pool: mysql.Pool, issue: IssueRow): Promise<IssueContent> {
  if (issue.content.l10n) return issue.content;
  const content = { ...issue.content, l10n: await collectLocalTexts(pool, issue.content) };
  await pool.query('UPDATE newsletters SET content_json = ? WHERE id = ?', [JSON.stringify(content), issue.id]);
  return content;
}

/** Sends a published issue to every reader who has not received it yet (onlyIds: just these readers). */
export async function sendIssue(pool: mysql.Pool, date: string, opts: { onlyEmail?: string; onlyIds?: number[]; lang?: NlLang } = {}): Promise<{ sent: number; failed: number; skipped: string | null }> {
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
    if (settings.includeMembers) await syncMembers(pool, settings.includeUnverified);
    const content = await withTexts(pool, issue);

    if (opts.onlyEmail) {
      // A test copy to one address (the admin): not counted, not logged as a subscriber send.
      const { subject, html, text } = renderEmail(content, { lang: opts.lang });
      const fill = (s: string) => s.replace(/\{\{(UNSUBSCRIBE|PREFS)_URL\}\}/g, issueUrl(date));
      const ok = await sendMail({ to: opts.onlyEmail, subject: `[Test] ${subject}`, html: fill(html), text: fill(text) });
      return { sent: ok ? 1 : 0, failed: ok ? 0 : 1, skipped: null };
    }

    const [subs] = await pool.query<Rows>(
      `SELECT s.id, s.email, s.lang, s.lat, s.lng, s.city, s.country FROM newsletter_subscribers s
        LEFT JOIN users u ON u.id = s.user_id
        LEFT JOIN newsletter_sends d ON d.newsletter_id = ? AND d.subscriber_id = s.id
       WHERE ${READERS} AND (d.status IS NULL OR (d.status = 'failed' AND d.attempts < 3))
       ${opts.onlyIds ? 'AND s.id IN (?)' : ''} ORDER BY s.id`,
      [issue.id, ...readerArgs(settings), ...(opts.onlyIds ? [opts.onlyIds.length ? opts.onlyIds : [0]] : [])],
    );
    if (!subs.length) return { sent: 0, failed: 0, skipped: null };
    await pool.query('UPDATE newsletters SET email_started_at = COALESCE(email_started_at, CURRENT_TIMESTAMP(3)) WHERE id = ?', [issue.id]);
    let sent = 0;
    let failed = 0;
    for (const s of subs) {
      const unsub = unsubscribeUrl(Number(s.id), String(s.email));
      const prefs = prefsUrl(Number(s.id), String(s.email));
      // Their city's prayer times; the issue's own (Doha) when the place or its times are not known.
      const prayer = s.lat != null && s.lng != null ? await prayerSection(date, { lat: Number(s.lat), lng: Number(s.lng), city: String(s.city ?? ''), country: s.country }) : null;
      const { subject, html, text } = renderEmail(content, { lang: isNlLang(s.lang) ? s.lang : 'en', prayer });
      const ok = await sendMail({
        to: String(s.email),
        subject,
        html: html.replaceAll('{{UNSUBSCRIBE_URL}}', esc(unsub)).replaceAll('{{PREFS_URL}}', esc(prefs)),
        text: text.replaceAll('{{UNSUBSCRIBE_URL}}', unsub).replaceAll('{{PREFS_URL}}', prefs),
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

/** Keeps the news of today's issue up to date through the day; an issue an admin edited is left as it is. */
export async function refreshNews(pool: mysql.Pool, issue: IssueRow): Promise<boolean> {
  if (issue.editedAt) return false;
  const content = await refreshFeeds(pool, issue.content);
  if (JSON.stringify([content.news, content.l10n?.ar?.news]) === JSON.stringify([issue.content.news, issue.content.l10n?.ar?.news])) return false;
  // Only while nobody has edited it in the meantime.
  await pool.query('UPDATE newsletters SET content_json = ? WHERE id = ? AND edited_at IS NULL', [JSON.stringify(content), issue.id]);
  return true;
}

/** The date and HH:MM on the reader's own clock (Qatar's when their time zone is not known). */
export function readerClock(timezone: string | null, now = new Date()): { date: string; time: string } {
  const timeZone = timezone && validZone(timezone) ? timezone : 'Asia/Qatar';
  return {
    date: new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now),
    time: new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now),
  };
}
/** Nobody is emailed late at night: a reader who missed the day gets the next morning's issue. */
const QUIET_FROM = '22:00';

/**
 * The scheduled step (every 10 minutes): make and publish today's issue if it is missing, bring its
 * news up to date, and send
 * each reader the issue of their own date once the send time has passed on their own clock. Readers
 * east of Qatar can be a date ahead: that issue is then made early. Safe to run any number of times.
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
  if (issue && (await refreshNews(pool, issue).catch(() => false))) notes.push('news brought up to date');
  if (settings.autoSend) {
    if (settings.includeMembers) await syncMembers(pool, settings.includeUnverified);
    const [readers] = await pool.query<Rows>(`SELECT s.id, s.timezone FROM newsletter_subscribers s LEFT JOIN users u ON u.id = s.user_id WHERE ${READERS}`, readerArgs(settings));
    const due = new Map<string, number[]>();
    for (const r of readers) {
      const local = readerClock(r.timezone);
      if (local.time >= settings.sendTime && local.time < QUIET_FROM) due.set(local.date, [...(due.get(local.date) ?? []), Number(r.id)]);
    }
    for (const [day, ids] of due) {
      let theirs = await getIssue(pool, day);
      if (!theirs && day > date && settings.autoGenerate) {
        theirs = (await generateIssue(pool, day, { publish: settings.autoPublish })).issue;
        notes.push(`made ${day} early`);
      }
      if (theirs?.status !== 'published') continue;
      const r = await sendIssue(pool, day, { onlyIds: ids });
      if (r.skipped || r.sent || r.failed) notes.push(`${day}: ${r.skipped ?? `sent ${r.sent}, failed ${r.failed}`}`);
    }
  }
  return notes.join('; ') || 'nothing to do';
}

export { qatarToday, renderEmail, issueUrl };
