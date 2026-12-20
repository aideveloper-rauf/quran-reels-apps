/**
 * Checking a user's second factor (authenticator code or one-time backup code), with a per-account
 * lock: 5 wrong codes in 15 minutes block code entry for that account for 15 minutes, whatever
 * network the guesses come from. Used at sign-in and before risky admin actions.
 */
import type { NextFunction, Request, Response } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../database/mysql.js';
import { decryptSecret, hashBackupCode, verifyTotp } from './totp.js';

const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const fails = new Map<string, { count: number; first: number }>();

function locked(userId: string): boolean {
  const f = fails.get(userId);
  if (!f) return false;
  if (Date.now() - f.first > WINDOW_MS) {
    fails.delete(userId);
    return false;
  }
  return f.count >= MAX_FAILS;
}

function noteFail(userId: string): void {
  const f = fails.get(userId);
  if (!f || Date.now() - f.first > WINDOW_MS) fails.set(userId, { count: 1, first: Date.now() });
  else f.count += 1;
}

export type SecondFactorResult = { ok: true; usedBackup: boolean; backupLeft: number } | { ok: false; code: 'MFA_LOCKED' | 'MFA_INVALID' | 'MFA_NOT_ENABLED' };

export async function checkSecondFactor(
  pool: mysql.Pool,
  userId: string,
  input: { code?: unknown; backupCode?: unknown },
): Promise<SecondFactorResult> {
  if (locked(userId)) return { ok: false, code: 'MFA_LOCKED' };
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT totp_secret_enc, totp_enabled_at, totp_last_step, totp_backup_json FROM users WHERE id = ?',
    [userId],
  );
  const u = rows[0];
  if (!u?.totp_enabled_at || !u.totp_secret_enc) return { ok: false, code: 'MFA_NOT_ENABLED' };
  const backups: string[] = Array.isArray(u.totp_backup_json)
    ? u.totp_backup_json
    : typeof u.totp_backup_json === 'string'
      ? JSON.parse(u.totp_backup_json)
      : [];

  if (typeof input.code === 'string' && input.code.trim()) {
    const step = verifyTotp(decryptSecret(String(u.totp_secret_enc)), input.code, u.totp_last_step === null ? null : Number(u.totp_last_step));
    if (step !== null) {
      // Conditional update: two requests racing with the same code cannot both pass.
      const [upd] = await pool.query<mysql.ResultSetHeader>(
        'UPDATE users SET totp_last_step = ? WHERE id = ? AND (totp_last_step IS NULL OR totp_last_step < ?)',
        [step, userId, step],
      );
      if (upd.affectedRows === 1) {
        fails.delete(userId);
        return { ok: true, usedBackup: false, backupLeft: backups.length };
      }
    }
  } else if (typeof input.backupCode === 'string' && input.backupCode.trim()) {
    const h = hashBackupCode(input.backupCode);
    if (backups.includes(h)) {
      const left = backups.filter((b) => b !== h);
      const [upd] = await pool.query<mysql.ResultSetHeader>(
        'UPDATE users SET totp_backup_json = ? WHERE id = ? AND JSON_CONTAINS(totp_backup_json, JSON_QUOTE(?))',
        [JSON.stringify(left), userId, h],
      );
      if (upd.affectedRows === 1) {
        fails.delete(userId);
        return { ok: true, usedBackup: true, backupLeft: left.length };
      }
    }
  }
  noteFail(userId);
  return { ok: false, code: locked(userId) ? 'MFA_LOCKED' : 'MFA_INVALID' };
}

export const MFA_MESSAGES: Record<string, string> = {
  MFA_LOCKED: 'Too many wrong codes. Code entry for this account is paused for 15 minutes.',
  MFA_INVALID: 'That code is not right. Use the current 6-digit code from your authenticator app.',
  MFA_NOT_ENABLED: 'Two-factor sign-in is not set up for this account.',
};

/** Admin pages: the session must have been started with a confirmed code. */
export async function requireMfaSession(req: Request, res: Response, next: NextFunction): Promise<void> {
  const pool = getMysqlPool();
  let enabled = false;
  if (pool && req.authUser) {
    // Checked every time, so turning two-factor off ends admin access at once.
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT totp_enabled_at FROM users WHERE id = ?', [req.authUser.userId]);
    enabled = Boolean(rows[0]?.totp_enabled_at);
  }
  if (enabled && req.authUser?.mfa) return next();
  res.status(403).json({
    error: enabled
      ? { code: 'MFA_REQUIRED', message: 'Sign in again with your two-factor code to use the admin panel.' }
      : { code: 'MFA_SETUP_REQUIRED', message: 'Set up two-factor sign-in to use the admin panel.' },
  });
}

/** Risky admin actions: a fresh code in the X-MFA-Code header, on top of the two-factor session. */
export async function requireFreshCode(req: Request, res: Response, next: NextFunction): Promise<void> {
  const pool = getMysqlPool();
  if (!pool || !req.authUser) {
    res.status(503).json({ error: { code: 'DB_UNAVAILABLE', message: 'Database unavailable.' } });
    return;
  }
  const code = req.header('x-mfa-code');
  if (!code) {
    res.status(428).json({ error: { code: 'MFA_CODE_NEEDED', message: 'Enter a current code from your authenticator app to confirm this action.' } });
    return;
  }
  const r = await checkSecondFactor(pool, req.authUser.userId, { code });
  if (!r.ok) {
    res.status(r.code === 'MFA_LOCKED' ? 429 : 403).json({ error: { code: r.code, message: MFA_MESSAGES[r.code] } });
    return;
  }
  next();
}
