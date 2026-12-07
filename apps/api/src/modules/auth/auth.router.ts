import crypto from 'node:crypto';
import argon2 from 'argon2';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import type mysql from 'mysql2/promise';
import {
  LoginRequestSchema,
  RegisterRequestSchema,
  type AuthResponse,
  type UserProfile,
} from '@quran-reels/shared-types';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { getUserPermissions, invalidateUserAccessCache } from '../../middleware/auth.js';

export const authRouter = Router();

function hashRefreshToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user: { id: string; email: string; roles: string[] }): string {
  return jwt.sign(
    { email: user.email, roles: user.roles },
    env.JWT_SECRET,
    {
      subject: user.id,
      expiresIn: env.JWT_ACCESS_EXPIRES_SECONDS,
      algorithm: 'HS256',
    },
  );
}

async function loadUserProfile(
  pool: mysql.Pool,
  userId: string,
): Promise<UserProfile | null> {
  const [userRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT id, email, display_name FROM users WHERE id = ? AND is_active = TRUE',
    [userId],
  );
  if (userRows.length === 0) return null;

  const [roleRows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT r.name FROM roles r
     INNER JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = ?`,
    [userId],
  );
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
    roles: roleRows.map((r) => String(r.name)),
    permissions: access?.permissions ?? [],
    preferences: {
      uiLanguage: pref ? String(pref.ui_language) : 'en',
      theme: (pref?.theme as 'dark' | 'light' | 'system') ?? 'dark',
      defaultQuranEditionId: pref?.default_quran_edition_id
        ? String(pref.default_quran_edition_id)
        : null,
    },
  };
}

async function issueTokens(pool: mysql.Pool, user: UserProfile): Promise<AuthResponse> {
  const accessToken = signAccessToken(user);
  const refreshToken = crypto.randomBytes(48).toString('base64url');
  const tokenHash = hashRefreshToken(refreshToken);
  const expiresAt = new Date(
    Date.now() + env.JWT_REFRESH_EXPIRES_DAYS * 24 * 60 * 60 * 1000,
  );

  await pool.query(
    'INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
    [crypto.randomUUID(), user.id, tokenHash, expiresAt],
  );

  return {
    accessToken,
    refreshToken,
    expiresInSeconds: env.JWT_ACCESS_EXPIRES_SECONDS,
    user,
  };
}

async function isSelfRegistrationAllowed(pool: mysql.Pool): Promise<boolean> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT value_json FROM system_settings WHERE setting_key = 'users_access'",
  );
  if (rows.length === 0) return true;
  try {
    const val =
      typeof rows[0].value_json === 'string'
        ? (JSON.parse(rows[0].value_json) as Record<string, unknown>)
        : ((rows[0].value_json ?? {}) as Record<string, unknown>);
    return val.allowSelfRegistration !== false;
  } catch {
    return true;
  }
}

authRouter.post('/register', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = RegisterRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid registration input.',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    if (!(await isSelfRegistrationAllowed(pool))) {
      res.status(403).json({
        error: {
          code: 'REGISTRATION_CLOSED',
          message: 'New account registration is currently disabled. Please contact the administrator.',
        },
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [existing] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM users WHERE email = ?',
      [email],
    );
    if (existing.length > 0) {
      res.status(409).json({
        error: { code: 'EMAIL_EXISTS', message: 'An account with this email already exists.' },
      });
      return;
    }

    const userId = crypto.randomUUID();
    const passwordHash = await argon2.hash(parsed.data.password, { type: argon2.argon2id });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'INSERT INTO users (id, email, password_hash, display_name) VALUES (?, ?, ?, ?)',
        [userId, email, passwordHash, parsed.data.displayName.trim()],
      );
      await conn.query('INSERT INTO user_preferences (user_id) VALUES (?)', [userId]);
      await conn.query(
        `INSERT INTO user_roles (user_id, role_id)
         SELECT ?, id FROM roles WHERE name = 'user' LIMIT 1`,
        [userId],
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    const profile = await loadUserProfile(pool, userId);
    if (!profile) {
      throw new Error('Failed to load newly created user.');
    }

    const tokens = await issueTokens(pool, profile);
    res.status(201).json(tokens);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = LoginRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid login credentials format.' },
      });
      return;
    }

    const email = parsed.data.email.trim().toLowerCase();
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, password_hash, is_active FROM users WHERE email = ?',
      [email],
    );
    if (rows.length === 0 || !rows[0].is_active) {
      res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      });
      return;
    }

    const valid = await argon2.verify(String(rows[0].password_hash), parsed.data.password);
    if (!valid) {
      res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
      });
      return;
    }

    const profile = await loadUserProfile(pool, String(rows[0].id));
    if (!profile) {
      res.status(401).json({
        error: { code: 'INVALID_CREDENTIALS', message: 'Account unavailable.' },
      });
      return;
    }

    const tokens = await issueTokens(pool, profile);
    res.status(200).json(tokens);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const rawToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (!rawToken) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'refreshToken is required.' },
      });
      return;
    }

    const tokenHash = hashRefreshToken(rawToken);
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, user_id, expires_at, revoked_at
       FROM refresh_tokens WHERE token_hash = ?`,
      [tokenHash],
    );

    if (
      rows.length === 0 ||
      rows[0].revoked_at !== null ||
      new Date(rows[0].expires_at) <= new Date()
    ) {
      res.status(401).json({
        error: { code: 'INVALID_REFRESH_TOKEN', message: 'Refresh token is invalid or expired.' },
      });
      return;
    }

    // Rotate refresh token
    await pool.query('UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE id = ?', [
      rows[0].id,
    ]);

    const profile = await loadUserProfile(pool, String(rows[0].user_id));
    if (!profile) {
      res.status(401).json({
        error: { code: 'ACCOUNT_UNAVAILABLE', message: 'User account is inactive.' },
      });
      return;
    }

    const tokens = await issueTokens(pool, profile);
    res.status(200).json(tokens);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    const rawToken = typeof req.body?.refreshToken === 'string' ? req.body.refreshToken : '';
    if (pool && rawToken) {
      await pool.query(
        'UPDATE refresh_tokens SET revoked_at = CURRENT_TIMESTAMP(3) WHERE token_hash = ?',
        [hashRefreshToken(rawToken)],
      );
    }
    res.status(200).json({ loggedOut: true });
  } catch (err) {
    next(err);
  }
});
