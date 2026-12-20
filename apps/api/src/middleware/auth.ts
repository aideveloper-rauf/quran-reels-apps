import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { getMysqlPool } from '../database/mysql.js';
import { getGeneralSettings } from '../lib/settings.js';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  roles: string[];
  permissions: string[];
  /** The session was started with a confirmed two-factor code. */
  mfa?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

/**
 * Built-in permission sets used when a role has no explicit row in `role_permissions`.
 * Kept in one place so the admin UI, the /me endpoint and route guards agree.
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: [
    'manage_settings',
    'manage_users',
    'manage_quran_data',
    'manage_training',
    'use_ai_alignment',
    'export_4k',
    'upload_custom_audio',
    'moderate_content',
  ],
  moderator: ['manage_quran_data', 'moderate_content', 'use_ai_alignment', 'upload_custom_audio'],
  editor: ['use_ai_alignment', 'export_4k', 'upload_custom_audio', 'moderate_content'],
  creator: ['use_ai_alignment', 'export_4k', 'upload_custom_audio'],
  user: ['upload_custom_audio'],
};

interface AccessSnapshot {
  isActive: boolean;
  roles: string[];
  permissions: string[];
  expiresAt: number;
}

// Short-lived cache so role changes and suspensions take effect within seconds
// without hitting MySQL on every single request.
const ACCESS_CACHE_TTL_MS = 15_000;
const accessCache = new Map<string, AccessSnapshot>();

export function invalidateUserAccessCache(userId?: string): void {
  if (userId) accessCache.delete(userId);
  else accessCache.clear();
}

async function loadAccessSnapshot(pool: mysql.Pool, userId: string): Promise<AccessSnapshot> {
  const cached = accessCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) return cached;

  const [userRows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT is_active FROM users WHERE id = ?',
    [userId],
  );
  const [roleRows] = await pool.query<mysql.RowDataPacket[]>(
    `SELECT r.name, rp.permissions_json
     FROM user_roles ur
     INNER JOIN roles r ON r.id = ur.role_id
     LEFT JOIN role_permissions rp ON rp.role_id = r.id
     WHERE ur.user_id = ?`,
    [userId],
  );

  const roles: string[] = [];
  const permissions = new Set<string>();
  for (const row of roleRows) {
    const name = String(row.name);
    roles.push(name);
    let perms: string[] = DEFAULT_ROLE_PERMISSIONS[name] ?? [];
    if (row.permissions_json) {
      try {
        const parsed =
          typeof row.permissions_json === 'string'
            ? (JSON.parse(row.permissions_json) as unknown)
            : (row.permissions_json as unknown);
        if (Array.isArray(parsed)) perms = parsed.map(String);
      } catch {
        // fall back to defaults
      }
    }
    perms.forEach((p) => permissions.add(p));
  }
  // Admins always hold every permission, even if their role row was edited.
  if (roles.includes('admin')) {
    DEFAULT_ROLE_PERMISSIONS.admin.forEach((p) => permissions.add(p));
  }

  const snapshot: AccessSnapshot = {
    isActive: userRows.length > 0 && Boolean(userRows[0].is_active),
    roles,
    permissions: Array.from(permissions),
    expiresAt: Date.now() + ACCESS_CACHE_TTL_MS,
  };
  accessCache.set(userId, snapshot);
  return snapshot;
}

export async function getUserPermissions(userId: string): Promise<{ roles: string[]; permissions: string[] } | null> {
  const pool = getMysqlPool();
  if (!pool) return null;
  const snap = await loadAccessSnapshot(pool, userId);
  return { roles: snap.roles, permissions: snap.permissions };
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  let decoded: { sub: string; email: string; roles: string[]; mfa?: boolean; typ?: string };
  try {
    decoded = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] }) as {
      sub: string;
      email: string;
      roles: string[];
      mfa?: boolean;
      typ?: string;
    };
    // Only plain access tokens sign requests (no special-purpose token is ever accepted here).
    if (decoded.typ) throw new Error('not an access token');
  } catch {
    res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Access token is invalid or expired.' },
    });
    return;
  }

  if (!decoded?.sub) {
    res.status(401).json({
      error: { code: 'INVALID_TOKEN', message: 'Access token is invalid or expired.' },
    });
    return;
  }

  const pool = getMysqlPool();
  if (!pool) {
    // No database: downstream handlers will answer 503; trust token claims only for routing.
    const roles = Array.isArray(decoded.roles) ? decoded.roles : [];
    req.authUser = {
      userId: decoded.sub,
      email: decoded.email,
      roles,
      permissions: roles.flatMap((r) => DEFAULT_ROLE_PERMISSIONS[r] ?? []),
      mfa: decoded.mfa === true,
    };
    next();
    return;
  }

  // Roles and account status are always resolved from the database, never from the
  // (possibly stale) token, so suspensions and role revocations apply immediately.
  loadAccessSnapshot(pool, decoded.sub)
    .then((snap) => {
      if (!snap.isActive) {
        res.status(401).json({
          error: { code: 'ACCOUNT_UNAVAILABLE', message: 'This account is suspended or no longer exists.' },
        });
        return;
      }
      req.authUser = {
        userId: decoded.sub,
        email: decoded.email,
        roles: snap.roles,
        permissions: snap.permissions,
        mfa: decoded.mfa === true,
      };
      if (snap.roles.includes('admin') || (req.method === 'GET' && req.originalUrl.split('?')[0] === '/api/v1/me')) {
        next();
        return;
      }
      return getGeneralSettings(pool).then((general) => {
        if (general.maintenanceMode) {
          res.status(503).json({
            error: {
              code: 'MAINTENANCE_MODE',
              message: 'The studio is temporarily under maintenance. Please try again shortly.',
            },
          });
          return;
        }
        next();
      });
    })
    .catch(next);
}

export function requireRole(roleName: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
      return;
    }
    if (!req.authUser.roles.includes(roleName)) {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You do not have access to this resource.' },
      });
      return;
    }
    next();
  };
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({
        error: { code: 'UNAUTHORIZED', message: 'Authentication required.' },
      });
      return;
    }
    if (!req.authUser.roles.includes('admin') && !req.authUser.permissions.includes(permission)) {
      res.status(403).json({
        error: {
          code: 'PERMISSION_DENIED',
          message: 'Your account does not have permission for this action. Contact an administrator.',
        },
      });
      return;
    }
    next();
  };
}
