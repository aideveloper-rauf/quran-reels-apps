/**
 * Notifications for the admin panel: email delivery (every email is logged in smtp_delivery_logs),
 * the emails the site sends by itself, the mail settings (password never sent back) and a test email.
 * Mail settings are saved with the existing PUT /admin/settings/smtp.
 */
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';
import { buildActionEmail, sendMail } from '../../lib/mailer.js';
import { getGeneralSettings } from '../../lib/settings.js';

type Rows = mysql.RowDataPacket[];

/** The emails Quran Studio sends by itself (texts as in auth.router.ts). */
const TEMPLATES = [
  {
    key: 'verify',
    name: 'Email Verification',
    subject: 'Verify your email',
    when: 'After someone creates an account, or asks for the link again',
    intro: 'Please confirm your email address to activate your account.',
    action: 'Verify my email',
    footer: 'This link expires in 48 hours. If you did not create an account, you can ignore this email.',
  },
  {
    key: 'reset',
    name: 'Password Reset',
    subject: 'Reset your password',
    when: 'When someone asks to reset a forgotten password',
    intro: 'We received a request to reset your password.',
    action: 'Reset my password',
    footer: 'This link expires in 1 hour and can be used once. If you did not request this, you can ignore this email.',
  },
] as const;

const TEST_SUBJECT = 'Test email';

export const adminNotifyRouter = Router();

adminNotifyRouter.get('/notifications', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }
    const [[totals], [prev], [days], [logs], [bySubject], [smtpRows], general, [[members]]] = await Promise.all([
      pool.query<Rows>(`SELECT COUNT(*) total, COALESCE(SUM(status = 'sent'), 0) sent, COALESCE(SUM(status = 'failed'), 0) failed,
                              COALESCE(SUM(created_at > NOW() - INTERVAL 30 DAY), 0) last30, MAX(created_at) lastAt FROM smtp_delivery_logs`),
      pool.query<Rows>(`SELECT COUNT(*) n FROM smtp_delivery_logs WHERE created_at > NOW() - INTERVAL 60 DAY AND created_at <= NOW() - INTERVAL 30 DAY`),
      pool.query<Rows>(`SELECT DATE_FORMAT(created_at, '%Y-%m-%d') d, SUM(status = 'sent') sent, SUM(status = 'failed') failed
                        FROM smtp_delivery_logs WHERE created_at > CURRENT_DATE - INTERVAL 30 DAY GROUP BY d ORDER BY d`),
      pool.query<Rows>(`SELECT id, recipient_email, subject, status, error_message, created_at FROM smtp_delivery_logs ORDER BY created_at DESC LIMIT 100`),
      pool.query<Rows>(`SELECT subject, COUNT(*) n, MAX(created_at) lastAt FROM smtp_delivery_logs WHERE status = 'sent' GROUP BY subject`),
      pool.query<Rows>(`SELECT value_json, encrypted_secrets_json IS NOT NULL hasSecrets, updated_at FROM system_settings WHERE setting_key = 'smtp'`),
      getGeneralSettings(pool),
      pool.query<Rows>(`SELECT COUNT(*) n FROM community_members`),
    ]);
    const t = totals[0];
    const raw = smtpRows[0]?.value_json;
    const v = (typeof raw === 'string' ? JSON.parse(raw) : raw ?? {}) as Record<string, unknown>;
    const host = typeof v.host === 'string' ? v.host : '';
    const count = (prefix: string) => {
      const m = bySubject.filter((r) => String(r.subject).startsWith(prefix));
      return { sent: m.reduce((s, r) => s + Number(r.n), 0), lastAt: m.length ? new Date(Math.max(...m.map((r) => +new Date(r.lastAt)))).toISOString() : null };
    };
    res.json({
      appName: general.appName,
      totals: {
        total: Number(t.total),
        sent: Number(t.sent),
        failed: Number(t.failed),
        last30: Number(t.last30),
        prev30: Number(prev[0].n),
        lastAt: t.lastAt ? new Date(t.lastAt).toISOString() : null,
      },
      days: days.map((r) => ({ date: String(r.d), sent: Number(r.sent), failed: Number(r.failed) })),
      logs: logs.map((l) => ({
        id: String(l.id),
        to: String(l.recipient_email),
        subject: String(l.subject),
        status: String(l.status),
        error: l.error_message ? String(l.error_message) : null,
        at: new Date(l.created_at).toISOString(),
      })),
      smtp: {
        enabled: v.enabled === true && Boolean(host),
        host,
        port: Number(v.port ?? 587),
        encryption: typeof v.encryption === 'string' ? v.encryption : 'TLS',
        username: typeof v.username === 'string' ? v.username : '',
        fromEmail: typeof v.fromEmail === 'string' ? v.fromEmail : '',
        fromName: typeof v.fromName === 'string' ? v.fromName : '',
        viaApi: host.trim().toLowerCase() === 'api.brevo.com',
        hasPassword: Boolean(smtpRows[0]?.hasSecrets),
        updatedAt: smtpRows[0] ? new Date(smtpRows[0].updated_at).toISOString() : null,
      },
      templates: [
        ...TEMPLATES.map((x) => ({ ...x, subject: `${x.subject} — ${general.appName}`, ...count(x.subject) })),
      ],
      tests: count(TEST_SUBJECT),
      communityMembers: Number(members.n),
    });
  } catch (err) {
    next(err);
  }
});

/** Sends a real test email to the signed-in admin's own address, through the saved mail settings. */
adminNotifyRouter.post('/notifications/test-email', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    const { appName } = await getGeneralSettings(pool);
    const mail = buildActionEmail({
      appName,
      greetingName: 'Admin',
      intro: 'This is a test email from the admin panel. If you can read it, email delivery works.',
      actionLabel: 'Open the admin panel',
      actionUrl: 'https://admin.quranstudio.org/notifications',
      footer: 'You receive this because you pressed "Send test email" in the admin panel.',
    });
    const sent = await sendMail({ to: req.authUser!.email, subject: `${TEST_SUBJECT} — ${appName}`, ...mail });
    if (pool) {
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, 'admin.notifications.test_email', 'smtp', 'smtp', ?, ?)`,
        [req.authUser!.userId, JSON.stringify({ sent }), req.ip ?? null],
      );
    }
    res.json({ sent, to: req.authUser!.email });
  } catch (err) {
    next(err);
  }
});
