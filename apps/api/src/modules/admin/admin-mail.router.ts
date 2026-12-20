/**
 * Email management for the admin panel: the mail server's domains, mailboxes and addresses
 * (aliases), its health and a deliverability check.
 *
 * The mail server (Postfix + Dovecot) reads its accounts from the `mailserver` database. The API
 * uses its own login there (MAILDB_USER), limited to reading domains and changing mailboxes and
 * aliases. Passwords are stored as SHA512-CRYPT, the scheme Dovecot expects, and never sent back.
 * Creating a mailbox, changing a password and deleting need a fresh two-factor code; every change
 * is written to the audit log.
 */
import { execFile } from 'node:child_process';
import { promises as dns } from 'node:dns';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { Router, type Request } from 'express';
import mysql from 'mysql2/promise';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireFreshCode } from '../../lib/mfa.js';

const run = promisify(execFile);
type Rows = mysql.RowDataPacket[];

let mailPool: mysql.Pool | null = null;
function mailDb(): mysql.Pool | null {
  if (!env.MAILDB_USER || !env.MAILDB_PASSWORD) return null;
  mailPool ??= mysql.createPool({
    host: env.MYSQL_HOST || '127.0.0.1',
    port: env.MYSQL_PORT,
    user: env.MAILDB_USER,
    password: env.MAILDB_PASSWORD,
    database: 'mailserver',
    charset: 'utf8mb4',
    timezone: 'Z',
    connectionLimit: 3,
    connectTimeout: 3000,
  });
  return mailPool;
}

/** Addresses the mail rules (RFC 2142) say every domain must keep. */
const REQUIRED = ['postmaster', 'abuse'];
const LOCAL = /^[a-z0-9](?:[a-z0-9._-]{0,62}[a-z0-9])?$/;
const EMAIL = /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,}$/;
const DKIM_SELECTOR = 'qs2026';
const WEBMAIL = [
  { name: 'Inbox', url: 'https://inbox.quranstudio.org', note: 'Quran Studio mail app' },
  { name: 'Webmail', url: 'https://webmail.quranstudio.org', note: 'Roundcube' },
];

class MailError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

/** SHA512-CRYPT with a random salt, via the system's openssl (password goes in on stdin, never in arguments). */
async function hashPassword(password: string): Promise<string> {
  const child = execFile('openssl', ['passwd', '-6', '-stdin']);
  const out = new Promise<string>((resolve, reject) => {
    let s = '';
    child.stdout?.on('data', (d) => (s += d));
    child.on('error', reject);
    child.on('close', (code) => (code === 0 && s.startsWith('$6$') ? resolve(s.trim()) : reject(new Error('Could not hash the password.'))));
  });
  child.stdin?.end(password + '\n');
  return out;
}

const passwordRule = z
  .string()
  .min(10, 'Use at least 10 characters for the password.')
  .max(128)
  .refine((p) => !/[\r\n]/.test(p), 'The password cannot contain line breaks.');

async function audit(req: Request, action: string, target: string, meta: object = {}) {
  const pool = getMysqlPool();
  if (!pool) return;
  await pool
    .query(`INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, ?, 'mail', ?, ?, ?)`, [
      req.authUser!.userId,
      action,
      target,
      JSON.stringify(meta),
      req.ip ?? null,
    ])
    .catch(() => undefined);
}

async function domainExists(db: mysql.Pool, domain: string): Promise<boolean> {
  const [r] = await db.query<Rows>('SELECT 1 FROM domain WHERE domain = ? AND active = 1', [domain]);
  return r.length > 0;
}

/**
 * Mailbox sizes and the send-queue length, written every 5 minutes by a root job
 * (/usr/local/sbin/quranstudio-mail-usage): the API's sandbox cannot read the mail folders or the queue.
 */
async function usage(): Promise<{ mailboxes: Record<string, number>; queued: number | null; updated: number | null }> {
  try {
    const j = JSON.parse(await readFile('/var/lib/quranstudio/mail-usage.json', 'utf8'));
    return { mailboxes: j.mailboxes ?? {}, queued: typeof j.queued === 'number' ? j.queued : null, updated: typeof j.updated === 'number' ? j.updated : null };
  } catch {
    return { mailboxes: {}, queued: null, updated: null };
  }
}

async function serviceStates(): Promise<{ name: string; label: string; active: boolean }[]> {
  const list = [
    ['postfix', 'Sending and receiving (Postfix)'],
    ['dovecot', 'Mailboxes (Dovecot)'],
    ['rspamd', 'Spam filter and DKIM signing (rspamd)'],
    ['zerone-mail', 'Inbox app'],
  ];
  return Promise.all(
    list.map(async ([name, label]) => {
      const r = await run('systemctl', ['is-active', name]).catch((e: { stdout?: string }) => ({ stdout: e.stdout ?? '' }));
      return { name, label, active: String(r.stdout).trim() === 'active' };
    }),
  );
}

type Check = { key: string; label: string; ok: boolean; value: string; fix: string | null };

export async function deliverability(domain: string): Promise<Check[]> {
  const txt = async (name: string) => (await dns.resolveTxt(name).catch(() => [] as string[][])).map((p) => p.join(''));
  const mailHost = `mail.${domain}`;
  const ips = await dns.resolve4(mailHost).catch(() => [] as string[]);
  const ip = ips[0] ?? '';
  const [mx, spf, dkim, dmarc, ptr] = await Promise.all([
    dns.resolveMx(domain).catch(() => []),
    txt(domain).then((t) => t.find((x) => x.startsWith('v=spf1')) ?? ''),
    txt(`${DKIM_SELECTOR}._domainkey.${domain}`).then((t) => t.find((x) => x.includes('p=')) ?? ''),
    txt(`_dmarc.${domain}`).then((t) => t.find((x) => x.startsWith('v=DMARC1')) ?? ''),
    ip ? dns.reverse(ip).catch(() => [] as string[]) : Promise.resolve([] as string[]),
  ]);
  const mxOk = mx.some((m) => m.exchange.toLowerCase() === mailHost);
  const spfOk = Boolean(spf) && (spf.includes(`ip4:${ip}`) || / mx( |$)/.test(spf)) && !spf.includes('+all');
  const ptrOk = ptr.some((p) => p.toLowerCase().replace(/\.$/, '') === mailHost);
  return [
    { key: 'mx', label: 'Mail server record (MX)', ok: mxOk, value: mx.map((m) => m.exchange).join(', ') || 'missing', fix: mxOk ? null : `Add an MX record for ${domain} pointing to ${mailHost}.` },
    { key: 'spf', label: 'Allowed senders (SPF)', ok: spfOk, value: spf || 'missing', fix: spfOk ? null : `Add a TXT record on ${domain}: v=spf1 ip4:${ip || 'SERVER_IP'} mx ~all` },
    { key: 'dkim', label: 'Signature key (DKIM)', ok: Boolean(dkim), value: dkim ? `${DKIM_SELECTOR} key published` : 'missing', fix: dkim ? null : `Publish the DKIM key as TXT ${DKIM_SELECTOR}._domainkey.${domain}.` },
    { key: 'dmarc', label: 'Policy (DMARC)', ok: Boolean(dmarc), value: dmarc || 'missing', fix: dmarc ? null : `Add a TXT record _dmarc.${domain}: v=DMARC1; p=quarantine; rua=mailto:postmaster@${domain}` },
    {
      key: 'ptr',
      label: 'Reverse name of the server (PTR)',
      ok: ptrOk,
      value: ptr.join(', ') || 'missing',
      fix: ptrOk ? null : `In the hosting panel (HostKey), set the reverse DNS (rDNS) of ${ip || 'the server IP'} to ${mailHost}. Gmail and Outlook send mail without it to spam.`,
    },
  ];
}

export const adminMailRouter = Router();

adminMailRouter.use('/mail', (_req, res, next) => {
  if (!mailDb()) {
    res.status(503).json({ error: { code: 'MAIL_DB_UNAVAILABLE', message: 'The mail database login is not configured on the server.' } });
    return;
  }
  next();
});

adminMailRouter.get('/mail', async (_req, res, next) => {
  try {
    const db = mailDb()!;
    const [[domains], [mailboxes], [aliases], measured, services] = await Promise.all([
      db.query<Rows>('SELECT domain, description, active, created FROM domain ORDER BY domain'),
      db.query<Rows>('SELECT username, name, quota, active, created, modified FROM mailbox ORDER BY username'),
      db.query<Rows>('SELECT address, goto, active, created, modified FROM alias ORDER BY address'),
      usage(),
      serviceStates(),
    ]);
    const sizes = measured.mailboxes;
    const boxes = new Set(mailboxes.map((m) => String(m.username)));
    res.json({
      domains: domains.map((d) => ({ domain: d.domain, description: d.description, active: Boolean(d.active), created: d.created })),
      mailboxes: mailboxes.map((m) => ({
        address: m.username,
        name: m.name,
        quotaBytes: Number(m.quota),
        usedBytes: sizes[String(m.username)] ?? null,
        active: Boolean(m.active),
        created: m.created,
        modified: m.modified,
      })),
      // A mailbox's own delivery entry (address -> itself) is part of the mailbox, not a separate address.
      aliases: aliases
        .filter((a) => !(boxes.has(String(a.address)) && String(a.goto) === String(a.address)))
        .map((a) => ({
          address: a.address,
          goto: String(a.goto).split(',').map((g) => g.trim()).filter(Boolean),
          active: Boolean(a.active),
          required: REQUIRED.includes(String(a.address).split('@')[0]),
          created: a.created,
          modified: a.modified,
        })),
      services,
      queued: measured.queued,
      measuredAt: measured.updated ? new Date(measured.updated * 1000).toISOString() : null,
      webmail: WEBMAIL,
      imap: { host: `mail.${String(domains[0]?.domain ?? 'quranstudio.org')}`, imapPort: 993, smtpPort: 587, security: 'SSL/TLS (993), STARTTLS (587)' },
    });
  } catch (err) {
    next(err);
  }
});

adminMailRouter.get('/mail/deliverability', async (req, res, next) => {
  try {
    const domain = String(req.query.domain ?? 'quranstudio.org').toLowerCase();
    if (!(await domainExists(mailDb()!, domain))) throw new MailError(404, 'NOT_FOUND', 'That domain is not on the mail server.');
    res.json({ domain, checks: await deliverability(domain), checkedAt: new Date().toISOString() });
  } catch (err) {
    next(err);
  }
});

const NewMailbox = z.object({
  localPart: z.string().trim().toLowerCase().regex(LOCAL, 'Use letters, numbers, dots, dashes or underscores for the address.'),
  domain: z.string().trim().toLowerCase(),
  name: z.string().trim().max(120).default(''),
  password: passwordRule,
  quotaMb: z.coerce.number().int().min(0).max(51200).default(2048),
});

adminMailRouter.post('/mail/mailboxes', requireFreshCode, async (req, res, next) => {
  try {
    const p = NewMailbox.safeParse(req.body);
    if (!p.success) throw new MailError(400, 'VALIDATION_ERROR', p.error.issues[0]?.message ?? 'Check the form.');
    const db = mailDb()!;
    const { localPart, domain, name, password, quotaMb } = p.data;
    if (!(await domainExists(db, domain))) throw new MailError(400, 'NO_DOMAIN', 'That domain is not on the mail server.');
    const address = `${localPart}@${domain}`;
    const [taken] = await db.query<Rows>('SELECT (SELECT COUNT(*) FROM mailbox WHERE username = ?) + (SELECT COUNT(*) FROM alias WHERE address = ?) AS n', [address, address]);
    if (Number(taken[0].n) > 0) throw new MailError(409, 'TAKEN', `${address} is already used by a mailbox or an address.`);
    const hash = await hashPassword(password);
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO mailbox (username, password, name, maildir, quota, local_part, domain, created, modified, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), 1)`,
        [address, hash, name, `${domain}/${localPart}/`, quotaMb * 1024 * 1024, localPart, domain],
      );
      await conn.query('INSERT INTO alias (address, goto, domain, created, modified, active) VALUES (?, ?, ?, NOW(), NOW(), 1)', [address, address, domain]);
      await conn.commit();
    } catch (e) {
      await conn.rollback();
      throw e;
    } finally {
      conn.release();
    }
    await audit(req, 'mail.mailbox.created', address, { quotaMb });
    res.status(201).json({ address });
  } catch (err) {
    next(err);
  }
});

const MailboxChange = z.object({
  name: z.string().trim().max(120).optional(),
  quotaMb: z.coerce.number().int().min(0).max(51200).optional(),
  active: z.boolean().optional(),
});

adminMailRouter.patch('/mail/mailboxes/:address', async (req, res, next) => {
  try {
    const address = String(req.params.address).toLowerCase();
    const p = MailboxChange.safeParse(req.body);
    if (!p.success) throw new MailError(400, 'VALIDATION_ERROR', p.error.issues[0]?.message ?? 'Check the form.');
    const sets: string[] = [];
    const vals: unknown[] = [];
    if (p.data.name !== undefined) (sets.push('name = ?'), vals.push(p.data.name));
    if (p.data.quotaMb !== undefined) (sets.push('quota = ?'), vals.push(p.data.quotaMb * 1024 * 1024));
    if (p.data.active !== undefined) (sets.push('active = ?'), vals.push(p.data.active ? 1 : 0));
    if (!sets.length) throw new MailError(400, 'NOTHING', 'Nothing to change.');
    const db = mailDb()!;
    const [r] = await db.query<mysql.ResultSetHeader>(`UPDATE mailbox SET ${sets.join(', ')}, modified = NOW() WHERE username = ?`, [...vals, address]);
    if (!r.affectedRows) throw new MailError(404, 'NOT_FOUND', 'Mailbox not found.');
    if (p.data.active !== undefined) await db.query('UPDATE alias SET active = ?, modified = NOW() WHERE address = ? AND goto = ?', [p.data.active ? 1 : 0, address, address]);
    await audit(req, 'mail.mailbox.updated', address, p.data);
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminMailRouter.post('/mail/mailboxes/:address/password', requireFreshCode, async (req, res, next) => {
  try {
    const address = String(req.params.address).toLowerCase();
    const p = passwordRule.safeParse(req.body?.password);
    if (!p.success) throw new MailError(400, 'VALIDATION_ERROR', p.error.issues[0]?.message ?? 'Check the password.');
    const [r] = await mailDb()!.query<mysql.ResultSetHeader>('UPDATE mailbox SET password = ?, modified = NOW() WHERE username = ?', [await hashPassword(p.data), address]);
    if (!r.affectedRows) throw new MailError(404, 'NOT_FOUND', 'Mailbox not found.');
    await audit(req, 'mail.mailbox.password_changed', address);
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminMailRouter.delete('/mail/mailboxes/:address', requireFreshCode, async (req, res, next) => {
  try {
    const address = String(req.params.address).toLowerCase();
    const db = mailDb()!;
    const [users] = await db.query<Rows>("SELECT address FROM alias WHERE address <> ? AND FIND_IN_SET(?, REPLACE(goto, ' ', ''))", [address, address]);
    if (users.length)
      throw new MailError(409, 'IN_USE', `These addresses deliver to this mailbox: ${users.map((u) => u.address).join(', ')}. Send them to another mailbox first.`);
    const [r] = await db.query<mysql.ResultSetHeader>('DELETE FROM mailbox WHERE username = ?', [address]);
    if (!r.affectedRows) throw new MailError(404, 'NOT_FOUND', 'Mailbox not found.');
    await db.query('DELETE FROM alias WHERE address = ? AND goto = ?', [address, address]);
    await audit(req, 'mail.mailbox.deleted', address);
    res.json({ deleted: true, note: 'The stored messages stay on the server (in the mail folder) until removed by hand.' });
  } catch (err) {
    next(err);
  }
});

const AliasBody = z.object({
  goto: z
    .array(z.string().trim().toLowerCase().regex(EMAIL, 'Each destination must be an email address.'))
    .min(1, 'Add at least one destination.')
    .max(20),
  active: z.boolean().default(true),
});

async function checkLocalDestinations(db: mysql.Pool, goto: string[]) {
  const [doms] = await db.query<Rows>('SELECT domain FROM domain');
  const ours = new Set(doms.map((d) => String(d.domain)));
  for (const g of goto) {
    if (!ours.has(g.split('@')[1])) continue;
    const [r] = await db.query<Rows>('SELECT (SELECT COUNT(*) FROM mailbox WHERE username = ?) + (SELECT COUNT(*) FROM alias WHERE address = ?) AS n', [g, g]);
    if (!Number(r[0].n)) throw new MailError(400, 'NO_DESTINATION', `${g} does not exist on the mail server.`);
  }
}

adminMailRouter.post('/mail/aliases', async (req, res, next) => {
  try {
    const p = AliasBody.extend({
      localPart: z.string().trim().toLowerCase().regex(LOCAL, 'Use letters, numbers, dots, dashes or underscores for the address.'),
      domain: z.string().trim().toLowerCase(),
    }).safeParse(req.body);
    if (!p.success) throw new MailError(400, 'VALIDATION_ERROR', p.error.issues[0]?.message ?? 'Check the form.');
    const db = mailDb()!;
    const { localPart, domain, goto, active } = p.data;
    if (!(await domainExists(db, domain))) throw new MailError(400, 'NO_DOMAIN', 'That domain is not on the mail server.');
    const address = `${localPart}@${domain}`;
    const [taken] = await db.query<Rows>('SELECT (SELECT COUNT(*) FROM mailbox WHERE username = ?) + (SELECT COUNT(*) FROM alias WHERE address = ?) AS n', [address, address]);
    if (Number(taken[0].n) > 0) throw new MailError(409, 'TAKEN', `${address} is already used.`);
    await checkLocalDestinations(db, goto);
    await db.query('INSERT INTO alias (address, goto, domain, created, modified, active) VALUES (?, ?, ?, NOW(), NOW(), ?)', [address, goto.join(','), domain, active ? 1 : 0]);
    await audit(req, 'mail.alias.created', address, { goto });
    res.status(201).json({ address });
  } catch (err) {
    next(err);
  }
});

adminMailRouter.put('/mail/aliases/:address', async (req, res, next) => {
  try {
    const address = String(req.params.address).toLowerCase();
    const p = AliasBody.safeParse(req.body);
    if (!p.success) throw new MailError(400, 'VALIDATION_ERROR', p.error.issues[0]?.message ?? 'Check the form.');
    const db = mailDb()!;
    const [box] = await db.query<Rows>('SELECT 1 FROM mailbox WHERE username = ?', [address]);
    if (box.length) throw new MailError(400, 'IS_MAILBOX', 'This is a mailbox; change it in Mailboxes.');
    if (!p.data.active && REQUIRED.includes(address.split('@')[0])) throw new MailError(400, 'REQUIRED', `${address} must stay on: mail services use it to report problems.`);
    await checkLocalDestinations(db, p.data.goto);
    const [r] = await db.query<mysql.ResultSetHeader>('UPDATE alias SET goto = ?, active = ?, modified = NOW() WHERE address = ?', [p.data.goto.join(','), p.data.active ? 1 : 0, address]);
    if (!r.affectedRows) throw new MailError(404, 'NOT_FOUND', 'Address not found.');
    await audit(req, 'mail.alias.updated', address, p.data);
    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminMailRouter.delete('/mail/aliases/:address', requireFreshCode, async (req, res, next) => {
  try {
    const address = String(req.params.address).toLowerCase();
    if (REQUIRED.includes(address.split('@')[0])) throw new MailError(400, 'REQUIRED', `${address} must stay: mail services use it to report problems.`);
    const db = mailDb()!;
    const [box] = await db.query<Rows>('SELECT 1 FROM mailbox WHERE username = ?', [address]);
    if (box.length) throw new MailError(400, 'IS_MAILBOX', 'This is a mailbox; delete it in Mailboxes.');
    const [r] = await db.query<mysql.ResultSetHeader>('DELETE FROM alias WHERE address = ?', [address]);
    if (!r.affectedRows) throw new MailError(404, 'NOT_FOUND', 'Address not found.');
    await audit(req, 'mail.alias.deleted', address);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// Readable answers for the errors above (anything else goes to the app's error handler).
adminMailRouter.use('/mail', (err: unknown, _req: Request, res: import('express').Response, next: import('express').NextFunction) => {
  if (err instanceof MailError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  next(err);
});
