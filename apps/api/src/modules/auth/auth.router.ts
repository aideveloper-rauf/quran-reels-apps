import crypto from 'node:crypto';
import argon2 from 'argon2';
import { Router, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import {
  LoginRequestSchema,
  RegisterRequestSchema,
  type AuthResponse,
  type UserProfile,
} from '@quran-reels/shared-types';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { buildActionEmail, sendMail } from '../../lib/mailer.js';
import { sha256Hex } from '../../lib/secrets.js';
import { checkSecondFactor, MFA_MESSAGES } from '../../lib/mfa.js';
import {
  decryptSecret,
  encryptSecret,
  hashBackupCode,
  mfaAvailable,
  mfaPendingKey,
  newBackupCodes,
  newTotpSecret,
  otpauthUri,
  verifyTotp,
} from '../../lib/totp.js';
import { noteMemberPlace } from '../../lib/newsletter/service.js';
import { getGeneralSettings, getUsersAccessSettings } from '../../lib/settings.js';
import { getUserPermissions, invalidateUserAccessCache, requireAuth } from '../../middleware/auth.js';

export const authRouter = Router();

export const REFRESH_COOKIE_NAME = 'qr_refresh';
const REFRESH_COOKIE_PATH = '/api/v1/auth';
const EMAIL_VERIFY_TTL_MS = 48 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

const ForgotPasswordSchema = z.object({ email: z.string().email().max(255) });
const ResetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(8).max(128),
});
const VerifyEmailSchema = z.object({ token: z.string().min(20).max(200) });

function dbUnavailable(res: Response): void {
  res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
}

/** Browser clients opt into cookie transport so the refresh token is never readable by JS. */
function wantsCookieTransport(req: Request): boolean {
  return String(req.headers['x-auth-transport'] ?? '').toLowerCase() === 'cookie';
}

function readCookie(req: Request, name: string): string {
  const header = req.headers.cookie;
  if (!header) return '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      try {
        return decodeURIComponent(part.slice(idx + 1).trim());
      } catch {
        return '';
      }
    }
  }
  return '';
}

function setRefreshCookie(res: Response, token: string, expiresAt: Date): void {
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
    expires: expiresAt,
  });
}

function clearRefreshCookie(res: Response): void {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
  });
}

function readRefreshToken(req: Request): string {
  const fromBody = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
  return fromBody || readCookie(req, REFRESH_COOKIE_NAME);
}

function signAccessToken(user: { id: string; email: string; roles: string[] }, mfa = false): string {
  return jwt.sign({ email: user.email, roles: user.roles, ...(mfa ? { mfa: true } : {}) }, env.JWT_SECRET, {
    subject: user.id,
    expiresIn: env.JWT_ACCESS_EXPIRES_SECONDS,
    algorithm: 'HS256',
  });
}

async function loadUserProfile(pool: mysql.Pool, userId: string): Promise<UserProfile | null> {
  const [userRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT id, email, display_name, email_verified_at FROM users WHERE id = ? AND is_active = TRUE',
    [userId],
  );
  if (userRows.length === 0) return null;

  const [prefRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT ui_language, theme, default_quran_edition_id FROM user_preferences WHERE user_id = ?',
    [userId],
  );

  const pref = prefRows[0];
  invalidateUserAccessCache(userId);
  const access = await getUserPermissions(userId);
  return {
    id: String(userRows[0].id),
    email: String(userRows[0].email),
    displayName: String(userRows[0].display_name),
    roles: access?.roles ?? [],
    permissions: access?.permissions ?? [],
    emailVerified: Boolean(userRows[0].email_verified_at),
    preferences: {
      uiLanguage: pref ? String(pref.ui_language) : 'en',
      theme: (pref?.theme as 'dark' | 'light' | 'system') ?? 'dark',
      defaultQuranEditionId: pref?.default_quran_edition_id ? String(pref.default_quran_edition_id) : null,
    },
  };
}

async function issueTokens(
  pool: mysql.Pool,
  user: UserProfile,
  req: Request,
  res: Response,
  mfa = false,
): Promise<AuthResponse> {
  const accessToken = signAccessToken(user, mfa);
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  const access = await getUsersAccessSettings(pool);
  // Sliding idle timeout: each refresh issues a new token, so active users stay signed in.
  const lifetimeMs = Math.min(
    env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
    access.sessionTimeoutHours * 60 * 60 * 1000,
  );
  const expiresAt = new Date(Date.now() + lifetimeMs);

  await pool.query(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, mfa_at) VALUES (?, ?, ?, ?, ?)',
    [crypto.randomUUID(), user.id, sha256Hex(refreshToken), expiresAt, mfa ? new Date() : null],
  );

  // The city their newsletter's prayer times are for; signing in never waits for it or fails with it.
  void noteMemberPlace(pool, user.id, req.headers).catch(() => undefined);
  setRefreshCookie(res, refreshToken, expiresAt);
  const payload: AuthResponse = { accessToken, expiresInSeconds: env.JWT_ACCESS_EXPIRES_SECONDS, user };
  if (!wantsCookieTransport(req)) payload.refreshToken = refreshToken; // mobile / API clients
  return payload;
}

async function createActionToken(
  pool: mysql.Pool,
  userId: string,
  purpose: 'email_verify' | 'password_reset',
  ttlMs: number,
): Promise<string> {
  // Only one live token per purpose: older links stop working when a new one is requested.
  await pool.query(
    'UPDATE auth_action_tokens SET used_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND purpose = ? AND used_at IS NULL',
    [userId, purpose],
  );
  const token = crypto.randomBytes(32).toString('base64url');
  await pool.query(
    'INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)',
    [crypto.randomUUID(), userId, purpose, sha256Hex(token), new Date(Date.now() + ttlMs)],
  );
  return token;
}

/** Atomically consumes a token. Returns the user id, or null if invalid/expired/used. */
async function consumeActionToken(
  pool: mysql.Pool,
  token: string,
  purpose: 'email_verify' | 'password_reset',
): Promise<string | null> {
  const hash = sha256Hex(token);
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT id, user_id FROM auth_action_tokens
     WHERE token_hash = ? AND purpose = ? AND used_at IS NULL AND expires_at > CURRENT_TIMESTAMP(3)`,
    [hash, purpose],
  );
  if (rows.length === 0) return null;
  const [upd] = await pool.query<mysql.ResultSetHeader>(
    'UPDATE auth_action_tokens SET used_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND used_at IS NULL',
    [rows[0].id],
  );
  return upd.affectedRows === 1 ? String(rows[0].user_id) : null;
}

function appUrl(pathAndQuery: string): string {
  return `${env.APP_PUBLIC_URL.replace(/\/+$/, '')}${pathAndQuery}`;
}

async function sendVerificationEmail(pool: mysql.Pool, user: { id: string; email: string; displayName: string }) {
  const token = await createActionToken(pool, user.id, 'email_verify', EMAIL_VERIFY_TTL_MS);
  const { appName } = await getGeneralSettings(pool);
  const mail = buildActionEmail({
    appName,
    greetingName: user.displayName,
    intro: 'Please confirm your email address to activate your account.',
    actionLabel: 'Verify my email',
    actionUrl: appUrl(`/verify-email?token=${encodeURIComponent(token)}`),
    footer: 'This link expires in 48 hours. If you did not create an account, you can ignore this email.',
  });
  return sendMail({ to: user.email, subject: `Verify your email — ${appName}`, ...mail });
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);

    const parsed = RegisterRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid registration input.', details: parsed.error.flatten() },
      });
      return;
    }

    const access = await getUsersAccessSettings(pool);
    if ((await getGeneralSettings(pool)).maintenanceMode) {
      res.status(503).json({
        error: { code: 'MAINTENANCE_MODE', message: 'Registration is paused while the studio is under maintenance.' },
      });
      return;
    }
    if (!access.allowSelfRegistration) {
      res.status(403).json({
        error: {
          code: 'REGISTRATION_CLOSED',
          message: 'New account registration is currently disabled. Please contact the administrator.',
        },
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [existing] = await pool.query<mysql.RowDataPacket[]>('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
      });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
    const displayName = parsed.data.displayName.trim();

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)', [
        userId,
        email,
        passwordHash,
        displayName,
      ]);
      await conn.query('INSERT INTO user_preferences (user_id) VALUES (?)', [userId]);
      // Configured default role (never 'admin'), falling back to the basic 'user' role.
      const [roleRows] = await conn.query<mysql.RowDataPacket[]>(
        "SELECT id FROM roles WHERE name = ? AND name <> 'admin' LIMIT 1",
        [access.defaultRole],
      );
      if (roleRows.length > 0) {
        await conn.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [userId, roleRows[0].id]);
      } else {
        await conn.query(
          `INSERT INTO user_roles (user_id, role_id) SELECT ?, id FROM roles WHERE name = 'user' LIMIT 1`,
          [userId],
        );
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await sendVerificationEmail(pool, { id: userId, email, displayName }).catch((err) =>
      console.error('[auth] verification email failed:', err instanceof Error ? err.message : err),
    );

    if (access.requireEmailVerification) {
      res.status(201).json({
        verificationRequired: true,
        message: 'Account created. Check your inbox and verify your email address to sign in.',
      });
      return;
    }

    const profile = await loadUserProfile(pool, userId);
    if (!profile) throw new Error('Failed to load newly created user.');
    res.status(201).json(await issueTokens(pool, profile, req, res));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);

    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid login credentials format.' } });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, password_hash, is_active, email_verified_at FROM users WHERE email = ?',
      [email],
    );
    // Verify against a dummy hash when the user is missing to keep timing uniform.
    const hash = rows.length > 0 ? String(rows[0].password_hash) : DUMMY_HASH;
    const valid = await argon2.verify(await hash, parsed.data.password).catch(() => false);
    if (rows.length === 0 || !valid || !rows[0].is_active) {
      res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
      return;
    }

    const access = await getUsersAccessSettings(pool);
    if (access.requireEmailVerification && !rows[0].email_verified_at) {
      res.status(403).json({
        error: {
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Please verify your email address first. Check your inbox for the verification link.',
        },
      });
      return;
    }

    const profile = await loadUserProfile(pool, String(rows[0].id));
    if (!profile) {
      res.status(401).json({ error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' } });
      return;
    }

    // Two-factor on: the password is right, but the session starts only after the code.
    const [mfaRows] = await pool.query<mysql.RowDataPacket[]>('SELECT totp_enabled_at FROM users WHERE id = ?', [profile.id]);
    if (mfaRows[0]?.totp_enabled_at) {
      const mfaToken = jwt.sign({ typ: 'mfa-pending' }, mfaPendingKey(), { subject: profile.id, expiresIn: 300, algorithm: 'HS256' });
      res.status(200).json({ mfaRequired: true, mfaToken });
      return;
    }

    res.status(200).json(await issueTokens(pool, profile, req, res));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);

    const rawToken = readRefreshToken(req);
    if (!rawToken) {
      res.status(401).json({ error: { code: 'NO_SESSION', message: 'No active session.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, user_id, expires_at, revoked_at, mfa_at FROM refresh_tokens WHERE token_hash = ?',
      [sha256Hex(rawToken)],
    );

    if (rows.length === 0 || rows[0].revoked_at !== null || new Date(rows[0].expires_at) <= new Date()) {
      if (
        rows.length > 0 &&
        rows[0].revoked_at !== null &&
        Date.now() - new Date(rows[0].revoked_at).getTime() > 60_000
      ) {
        // Reuse of a token rotated more than a minute ago signals theft: revoke the whole session.
        // (A reuse within seconds is normally two browser tabs refreshing at once.)
        await pool.query(
          'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND revoked_at IS NULL',
          [rows[0].user_id],
        );
      }
      clearRefreshCookie(res);
      res.status(401).json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Session expired. Please sign in again.' } });
      return;
    }

    const [upd] = await pool.query<mysql.ResultSetHeader>(
      'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE id = ? AND revoked_at IS NULL',
      [rows[0].id],
    );
    if (upd.affectedRows === 0) {
      clearRefreshCookie(res);
      res.status(401).json({ error: { code: 'INVALID_REFRESH_TOKEN', message: 'Session expired. Please sign in again.' } });
      return;
    }

    const profile = await loadUserProfile(pool, String(rows[0].user_id));
    if (!profile) {
      clearRefreshCookie(res);
      res.status(401).json({ error: { code: 'ACCOUNT_UNAVAILABLE', message: 'User account is inactive.' } });
      return;
    }

    res.status(200).json(await issueTokens(pool, profile, req, res, Boolean(rows[0].mfa_at)));
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    const rawToken = readRefreshToken(req);
    if (pool && rawToken) {
      await pool.query('UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE token_hash = ?', [
        sha256Hex(rawToken),
      ]);
    }
    clearRefreshCookie(res);
    res.status(200).json({ loggedOut: true });
  } catch (err) {
    next(err);
  }
});

// --- Password reset ---------------------------------------------------------

authRouter.post('/forgot-password', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'A valid email address is required.' } });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, display_name FROM users WHERE email = ? AND is_active = TRUE',
      [email],
    );
    if (rows.length > 0) {
      const userId = String(rows[0].id);
      const token = await createActionToken(pool, userId, 'password_reset', PASSWORD_RESET_TTL_MS);
      const { appName } = await getGeneralSettings(pool);
      const mail = buildActionEmail({
        appName,
        greetingName: String(rows[0].display_name),
        intro: 'We received a request to reset your password.',
        actionLabel: 'Reset my password',
        actionUrl: appUrl(`/reset-password?token=${encodeURIComponent(token)}`),
        footer: 'This link expires in 1 hour and can be used once. If you did not request this, you can ignore this email.',
      });
      await sendMail({ to: email, subject: `Reset your password — ${appName}`, ...mail });
      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, ip_address)
         VALUES (?, 'user.password.reset_requested', 'user', ?, ?)`,
        [userId, userId, req.ip ?? null],
      );
    }

    // Identical response whether or not the account exists (no user enumeration).
    res.json({ sent: true, message: 'If an account exists for that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/reset-password', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const parsed = ResetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Password must be 8–128 characters and the link must be valid.' },
      });
      return;
    }

    const userId = await consumeActionToken(pool, parsed.data.token, 'password_reset');
    if (!userId) {
      res.status(400).json({
        error: { code: 'INVALID_OR_EXPIRED_TOKEN', message: 'This reset link is invalid or has expired. Request a new one.' },
      });
      return;
    }

    const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });
    // A reset link proves inbox ownership, so it also verifies the email.
    await pool.query(
      'UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP(3)) WHERE id = ?',
      [passwordHash, userId],
    );
    // Sign out every existing session after a password change.
    await pool.query(
      'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE user_id = ? AND revoked_at IS NULL',
      [userId],
    );
    invalidateUserAccessCache(userId);
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, ip_address)
       VALUES (?, 'user.password.reset', 'user', ?, ?)`,
      [userId, userId, req.ip ?? null],
    );
    clearRefreshCookie(res);
    res.json({ reset: true, message: 'Your password has been updated. Please sign in.' });
  } catch (err) {
    next(err);
  }
});

// --- Email verification -----------------------------------------------------

authRouter.post('/verify-email', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const parsed = VerifyEmailSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Verification link is invalid.' } });
      return;
    }
    const userId = await consumeActionToken(pool, parsed.data.token, 'email_verify');
    if (!userId) {
      res.status(400).json({
        error: { code: 'INVALID_OR_EXPIRED_TOKEN', message: 'This verification link is invalid or has expired.' },
      });
      return;
    }
    await pool.query(
      'UPDATE users SET email_verified_at = COALESCE(email_verified_at, CURRENT_TIMESTAMP(3)) WHERE id = ?',
      [userId],
    );
    res.json({ verified: true, message: 'Your email address has been verified. You can now sign in.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/resend-verification', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const parsed = ForgotPasswordSchema.safeParse(req.body);
    if (parsed.success) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id, email, display_name FROM users WHERE email = ? AND is_active = TRUE AND email_verified_at IS NULL',
        [parsed.data.email.trim().toLowerCase()],
      );
      if (rows.length > 0) {
        await sendVerificationEmail(pool, {
          id: String(rows[0].id),
          email: String(rows[0].email),
          displayName: String(rows[0].display_name),
        });
      }
    }
    res.json({ sent: true, message: 'If the account needs verification, a new link has been sent.' });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/change-password', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const nextPw = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (nextPw.length < 8 || nextPw.length > 128) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'New password must be 8–128 characters.' } });
      return;
    }
    const userId = req.authUser!.userId;
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT password_hash FROM users WHERE id = ?', [userId]);
    const ok = rows.length > 0 && (await argon2.verify(String(rows[0].password_hash), current).catch(() => false));
    if (!ok) {
      res.status(400).json({ error: { code: 'INVALID_CURRENT_PASSWORD', message: 'Current password is incorrect.' } });
      return;
    }
    const passwordHash = await argon2.hash(nextPw, { type: argon2.argon2id });
    await pool.query('UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, userId]);
    // Keep the current device signed in; revoke every other session.
    const currentRefresh = readRefreshToken(req);
    await pool.query(
      `UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3)
       WHERE user_id = ? AND revoked_at IS NULL AND token_hash <> ?`,
      [userId, currentRefresh ? sha256Hex(currentRefresh) : ''],
    );
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, ip_address)
       VALUES (?, 'user.password.change', 'user', ?, ?)`,
      [userId, userId, req.ip ?? null],
    );
    res.json({ changed: true, message: 'Password updated. Other devices have been signed out.' });
  } catch (err) {
    next(err);
  }
});

const DUMMY_HASH = argon2.hash('timing-equalizer-not-a-real-password', { type: argon2.argon2id });

// ---------------------------------------------------------------------------------------------
// Two-factor sign-in (authenticator app). Required for the admin panel; optional for everyone else.
// ---------------------------------------------------------------------------------------------

async function auditAuth(pool: mysql.Pool, req: Request, userId: string, action: string, meta: object = {}) {
  await pool
    .query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address) VALUES (?, ?, 'user', ?, ?, ?)`,
      [userId, action, userId, JSON.stringify(meta), req.ip ?? null],
    )
    .catch(() => undefined);
}

async function passwordMatches(pool: mysql.Pool, userId: string, password: unknown): Promise<boolean> {
  if (typeof password !== 'string' || !password) return false;
  const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT password_hash FROM users WHERE id = ?', [userId]);
  return rows.length > 0 && (await argon2.verify(String(rows[0].password_hash), password).catch(() => false));
}

/** Ends the session this request came from (its refresh token), so a new one replaces it. */
async function endCurrentSession(pool: mysql.Pool, req: Request): Promise<void> {
  const raw = readRefreshToken(req);
  if (raw) await pool.query('UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE token_hash = ? AND revoked_at IS NULL', [sha256Hex(raw)]);
}

const MfaLoginSchema = z.object({
  mfaToken: z.string().min(20).max(1000),
  code: z.string().max(12).optional(),
  backupCode: z.string().max(20).optional(),
});

/** Second step of signing in: the code from the authenticator app (or a backup code). */
authRouter.post('/mfa/login', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const parsed = MfaLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Enter the 6-digit code.' } });
      return;
    }
    let userId: string;
    try {
      const d = jwt.verify(parsed.data.mfaToken, mfaPendingKey(), { algorithms: ['HS256'] }) as { sub?: string; typ?: string };
      if (d.typ !== 'mfa-pending' || !d.sub) throw new Error('wrong token');
      userId = d.sub;
    } catch {
      res.status(401).json({ error: { code: 'MFA_EXPIRED', message: 'This sign-in took too long. Please enter your password again.' } });
      return;
    }
    const r = await checkSecondFactor(pool, userId, parsed.data);
    if (!r.ok) {
      await auditAuth(pool, req, userId, 'auth.mfa.failed', { reason: r.code });
      res.status(r.code === 'MFA_LOCKED' ? 429 : 401).json({ error: { code: r.code, message: MFA_MESSAGES[r.code] } });
      return;
    }
    const profile = await loadUserProfile(pool, userId);
    if (!profile) {
      res.status(401).json({ error: { code: 'ACCOUNT_UNAVAILABLE', message: 'User account is inactive.' } });
      return;
    }
    if (r.usedBackup) await auditAuth(pool, req, userId, 'auth.mfa.backup_used', { left: r.backupLeft });
    res.status(200).json({ ...(await issueTokens(pool, profile, req, res, true)), ...(r.usedBackup ? { backupCodesLeft: r.backupLeft } : {}) });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/mfa/status', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT totp_enabled_at, totp_backup_json FROM users WHERE id = ?', [req.authUser!.userId]);
    const raw = rows[0]?.totp_backup_json;
    const backups = Array.isArray(raw) ? raw : typeof raw === 'string' ? JSON.parse(raw) : [];
    res.json({
      available: mfaAvailable(),
      enabled: Boolean(rows[0]?.totp_enabled_at),
      enabledAt: rows[0]?.totp_enabled_at ?? null,
      backupCodesLeft: backups.length,
      sessionVerified: Boolean(req.authUser!.mfa),
    });
  } catch (err) {
    next(err);
  }
});

/** Step 1 of turning it on: confirm the password, get a new secret for the authenticator app. */
authRouter.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    if (!mfaAvailable()) {
      res.status(503).json({ error: { code: 'MFA_UNAVAILABLE', message: 'Two-factor sign-in is not configured on the server yet.' } });
      return;
    }
    const userId = req.authUser!.userId;
    if (!(await passwordMatches(pool, userId, req.body?.password))) {
      res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Your password is not right.' } });
      return;
    }
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT email, totp_enabled_at FROM users WHERE id = ?', [userId]);
    if (rows[0]?.totp_enabled_at) {
      res.status(409).json({ error: { code: 'MFA_ALREADY_ON', message: 'Two-factor sign-in is already on.' } });
      return;
    }
    const secret = newTotpSecret();
    await pool.query('UPDATE users SET totp_pending_enc = ? WHERE id = ?', [encryptSecret(secret), userId]);
    res.json({ secret: secret.replace(/(.{4})/g, '$1 ').trim(), otpauthUri: otpauthUri(secret, String(rows[0].email)) });
  } catch (err) {
    next(err);
  }
});

/** Step 2: the first code from the app proves it is set up; the session becomes a two-factor one. */
authRouter.post('/mfa/enable', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const userId = req.authUser!.userId;
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT totp_pending_enc, totp_enabled_at FROM users WHERE id = ?', [userId]);
    if (rows[0]?.totp_enabled_at) {
      res.status(409).json({ error: { code: 'MFA_ALREADY_ON', message: 'Two-factor sign-in is already on.' } });
      return;
    }
    if (!rows[0]?.totp_pending_enc) {
      res.status(400).json({ error: { code: 'MFA_NO_SETUP', message: 'Start the setup again.' } });
      return;
    }
    const pending = String(rows[0].totp_pending_enc);
    const step = verifyTotp(decryptSecret(pending), String(req.body?.code ?? ''), null);
    if (step === null) {
      res.status(400).json({ error: { code: 'MFA_INVALID', message: MFA_MESSAGES.MFA_INVALID } });
      return;
    }
    const codes = newBackupCodes();
    await pool.query(
      `UPDATE users SET totp_secret_enc = ?, totp_pending_enc = NULL, totp_enabled_at = CURRENT_TIMESTAMP(3),
         totp_last_step = ?, totp_backup_json = ? WHERE id = ?`,
      [pending, step, JSON.stringify(codes.map(hashBackupCode)), userId],
    );
    await auditAuth(pool, req, userId, 'auth.mfa.enabled');
    const profile = await loadUserProfile(pool, userId);
    await endCurrentSession(pool, req);
    res.json({ backupCodes: codes, auth: profile ? await issueTokens(pool, profile, req, res, true) : null });
  } catch (err) {
    next(err);
  }
});

/** New backup codes (the old ones stop working). Needs a current code. */
authRouter.post('/mfa/backup-codes', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const userId = req.authUser!.userId;
    const r = await checkSecondFactor(pool, userId, { code: req.body?.code });
    if (!r.ok) {
      res.status(r.code === 'MFA_LOCKED' ? 429 : 400).json({ error: { code: r.code, message: MFA_MESSAGES[r.code] } });
      return;
    }
    const codes = newBackupCodes();
    await pool.query('UPDATE users SET totp_backup_json = ? WHERE id = ?', [JSON.stringify(codes.map(hashBackupCode)), userId]);
    await auditAuth(pool, req, userId, 'auth.mfa.backup_renewed');
    res.json({ backupCodes: codes });
  } catch (err) {
    next(err);
  }
});

/** Turning it off needs the password and a current code; every session loses its two-factor mark. */
authRouter.post('/mfa/disable', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) return dbUnavailable(res);
    const userId = req.authUser!.userId;
    if (!(await passwordMatches(pool, userId, req.body?.password))) {
      res.status(401).json({ error: { code: 'INVALID_PASSWORD', message: 'Your password is not right.' } });
      return;
    }
    const r = await checkSecondFactor(pool, userId, { code: req.body?.code, backupCode: req.body?.backupCode });
    if (!r.ok) {
      res.status(r.code === 'MFA_LOCKED' ? 429 : 400).json({ error: { code: r.code, message: MFA_MESSAGES[r.code] } });
      return;
    }
    await pool.query(
      `UPDATE users SET totp_secret_enc = NULL, totp_pending_enc = NULL, totp_enabled_at = NULL, totp_last_step = NULL, totp_backup_json = NULL WHERE id = ?`,
      [userId],
    );
    await pool.query('UPDATE refresh_tokens SET mfa_at = NULL WHERE user_id = ?', [userId]);
    await auditAuth(pool, req, userId, 'auth.mfa.disabled');
    res.json({ disabled: true });
  } catch (err) {
    next(err);
  }
});
