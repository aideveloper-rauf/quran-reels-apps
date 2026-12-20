import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { getMysqlPool } from '../database/mysql.js';
import { getSmtpSettings } from './settings.js';

export interface MailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Extra headers, e.g. List-Unsubscribe for the newsletter. */
  headers?: Record<string, string>;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
}

export function buildActionEmail(opts: {
  appName: string;
  greetingName: string;
  intro: string;
  actionLabel: string;
  actionUrl: string;
  footer: string;
}): { text: string; html: string } {
  const text = `Assalamu alaikum ${opts.greetingName},\n\n${opts.intro}\n\n${opts.actionLabel}: ${opts.actionUrl}\n\n${opts.footer}\n\n— ${opts.appName}`;
  const html = `<!doctype html><html><body style="margin:0;background:#07111F;font-family:Arial,sans-serif;color:#F5F1E8">
<table width="100%" cellpadding="0" cellspacing="0" bgcolor="#07111F" style="background:#07111F;color:#F5F1E8"><tr><td align="center" style="padding:32px 16px">
<table width="520" cellpadding="0" cellspacing="0" bgcolor="#101C2C" style="max-width:100%;background:#101C2C;border:1px solid #3a3424;border-radius:16px;padding:28px;color:#F5F1E8">
<tr><td style="font-size:20px;font-weight:bold;color:#D4AF6A">${escapeHtml(opts.appName)}</td></tr>
<tr><td style="padding-top:16px;font-size:14px;line-height:1.6;color:#F5F1E8">Assalamu alaikum ${escapeHtml(opts.greetingName)},<br><br>${escapeHtml(opts.intro)}</td></tr>
<tr><td style="padding:24px 0"><a href="${escapeHtml(opts.actionUrl)}" style="background:#0D806A;color:#F5F1E8;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:bold;font-size:14px">${escapeHtml(opts.actionLabel)}</a></td></tr>
<tr><td style="font-size:12px;color:#AAB5C3;line-height:1.6">${escapeHtml(opts.footer)}<br><br>If the button does not work, copy this link:<br><span style="color:#D4AF6A;word-break:break-all">${escapeHtml(opts.actionUrl)}</span></td></tr>
</table></td></tr></table></body></html>`;
  return { text, html };
}

/** SMTP host value that selects Brevo's HTTPS API instead of SMTP (for hosts that block mail ports). */
export const BREVO_API_HOST = 'api.brevo.com';

/**
 * Sends one email through Brevo's transactional API over HTTPS (port 443).
 * The Admin Panel's SMTP password field holds the Brevo API key (xkeysib-…).
 */
async function sendViaBrevoApi(
  apiKey: string,
  from: { name: string; email: string },
  message: MailMessage,
): Promise<void> {
  const res = await fetch(`https://${BREVO_API_HOST}/v3/smtp/email`, {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: from.name, email: from.email },
      to: [{ email: message.to }],
      subject: message.subject,
      textContent: message.text,
      htmlContent: message.html,
      ...(message.headers ? { headers: message.headers } : {}),
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const detail = (await res.text().catch(() => '')).slice(0, 200);
    throw new Error(`Brevo API ${res.status}: ${detail}`);
  }
}

/**
 * Sends a transactional email using the SMTP settings configured in the Admin Panel.
 * When the SMTP host is `api.brevo.com`, the message goes through Brevo's HTTPS API instead.
 * Returns false when SMTP is not configured. In development the message is logged so
 * flows can be tested without an SMTP server; in production nothing sensitive is logged.
 */
export async function sendMail(message: MailMessage): Promise<boolean> {
  const pool = getMysqlPool();
  const smtp = await getSmtpSettings(pool).catch(() => null);
  let status: 'sent' | 'failed' = 'failed';
  let errorMessage: string | null = null;

  if (!smtp) {
    if (env.NODE_ENV !== 'production') {
      console.info(`[mailer] SMTP not configured — dev preview for ${message.to}:\n${message.text}`);
    } else {
      console.warn('[mailer] SMTP is not enabled; transactional email was not sent.');
    }
    return false;
  }

  try {
    if (smtp.host.trim().toLowerCase() === BREVO_API_HOST) {
      await sendViaBrevoApi(smtp.password, { name: smtp.fromName, email: smtp.fromEmail }, message);
      status = 'sent';
    } else {
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.encryption.toUpperCase() === 'SSL' || smtp.port === 465,
      requireTLS: smtp.encryption.toUpperCase() === 'TLS',
      auth: smtp.username ? { user: smtp.username, pass: smtp.password } : undefined,
      connectionTimeout: 10_000,
    });
    await transport.sendMail({
      from: { name: smtp.fromName, address: smtp.fromEmail },
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
      headers: message.headers,
    });
    status = 'sent';
    }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message.slice(0, 250) : 'SMTP send failed';
    console.error('[mailer] send failed:', errorMessage);
  }

  if (pool) {
    await pool
      .query(
        `INSERT INTO smtp_delivery_logs (id, recipient_email, subject, status, error_message)
         VALUES (UUID(), ?, ?, ?, ?)`,
        [message.to, message.subject.slice(0, 255), status, errorMessage],
      )
      .catch(() => undefined);
  }
  return status === 'sent';
}
