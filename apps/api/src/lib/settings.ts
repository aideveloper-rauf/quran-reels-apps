import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../database/mysql.js';
import { decryptJsonSecrets } from './secrets.js';

/**
 * Runtime-enforced subset of the admin System Settings. Defaults here must match the
 * defaults shown in the Admin Panel (DEFAULT_SYSTEM_SETTINGS in admin.router.ts).
 */
export interface UsersAccessSettings {
  allowSelfRegistration: boolean;
  defaultRole: string;
  requireEmailVerification: boolean;
  maxProjectsPerUser: number;
  sessionTimeoutHours: number;
}

export interface GeneralSettings {
  appName: string;
  maintenanceMode: boolean;
}

export interface SmtpSettings {
  enabled: boolean;
  host: string;
  port: number;
  encryption: string;
  username: string;
  fromEmail: string;
  fromName: string;
  password: string;
}

const USERS_ACCESS_DEFAULTS: UsersAccessSettings = {
  allowSelfRegistration: true,
  defaultRole: 'creator',
  requireEmailVerification: false,
  maxProjectsPerUser: 50,
  sessionTimeoutHours: 24,
};

const GENERAL_DEFAULTS: GeneralSettings = {
  appName: 'AI Quran Reels Creator',
  maintenanceMode: false,
};

const CACHE_TTL_MS = 15_000;
const cache = new Map<string, { value: Record<string, unknown>; secrets: Record<string, string>; expiresAt: number }>();

export function invalidateSettingsCache(key?: string): void {
  if (key) cache.delete(key);
  else cache.clear();
}

async function readRaw(
  pool: mysql.Pool,
  key: string,
): Promise<{ value: Record<string, unknown>; secrets: Record<string, string> }> {
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit;
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT value_json, encrypted_secrets_json FROM system_settings WHERE setting_key = ?',
    [key],
  );
  let value: Record<string, unknown> = {};
  let secrets: Record<string, string> = {};
  if (rows.length > 0) {
    try {
      value =
        typeof rows[0].value_json === 'string'
          ? (JSON.parse(rows[0].value_json) as Record<string, unknown>)
          : ((rows[0].value_json ?? {}) as Record<string, unknown>);
    } catch {
      value = {};
    }
    secrets = decryptJsonSecrets(rows[0].encrypted_secrets_json ? String(rows[0].encrypted_secrets_json) : null);
  }
  const entry = { value, secrets, expiresAt: Date.now() + CACHE_TTL_MS };
  cache.set(key, entry);
  return entry;
}

function num(v: unknown, fallback: number, min: number, max: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
}

export async function getUsersAccessSettings(pool = getMysqlPool()): Promise<UsersAccessSettings> {
  if (!pool) return USERS_ACCESS_DEFAULTS;
  const { value: v } = await readRaw(pool, 'users_access');
  return {
    allowSelfRegistration: v.allowSelfRegistration !== false,
    defaultRole:
      typeof v.defaultRole === 'string' && /^[a-z0-9_-]{1,50}$/.test(v.defaultRole) && v.defaultRole !== 'admin'
        ? v.defaultRole
        : USERS_ACCESS_DEFAULTS.defaultRole,
    requireEmailVerification: v.requireEmailVerification === true,
    maxProjectsPerUser: num(v.maxProjectsPerUser, USERS_ACCESS_DEFAULTS.maxProjectsPerUser, 1, 100000),
    sessionTimeoutHours: num(v.sessionTimeoutHours, USERS_ACCESS_DEFAULTS.sessionTimeoutHours, 1, 24 * 365),
  };
}

export async function getGeneralSettings(pool = getMysqlPool()): Promise<GeneralSettings> {
  if (!pool) return GENERAL_DEFAULTS;
  const { value: v } = await readRaw(pool, 'general');
  return {
    appName: typeof v.appName === 'string' && v.appName.trim() ? v.appName.trim().slice(0, 120) : GENERAL_DEFAULTS.appName,
    maintenanceMode: v.maintenanceMode === true,
  };
}

export async function getSmtpSettings(pool = getMysqlPool()): Promise<SmtpSettings | null> {
  if (!pool) return null;
  const { value: v, secrets } = await readRaw(pool, 'smtp');
  if (v.enabled !== true || typeof v.host !== 'string' || !v.host) return null;
  return {
    enabled: true,
    host: v.host,
    port: num(v.port, 587, 1, 65535),
    encryption: typeof v.encryption === 'string' ? v.encryption : 'TLS',
    username: typeof v.username === 'string' ? v.username : '',
    fromEmail: typeof v.fromEmail === 'string' && v.fromEmail ? v.fromEmail : String(v.username ?? ''),
    fromName: typeof v.fromName === 'string' && v.fromName ? v.fromName : GENERAL_DEFAULTS.appName,
    password: secrets.password ?? '',
  };
}
