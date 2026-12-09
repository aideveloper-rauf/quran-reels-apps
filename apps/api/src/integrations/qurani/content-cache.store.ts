/**
 * MySQL-backed second-tier cache for provider content (table `content_cache`, migration 012).
 * Never throws to callers: any database problem disables the tier and requests go upstream.
 */
import crypto from 'node:crypto';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';

export interface PersistentEntry {
  value: unknown;
  storedAt: number;
  expiresAt: number;
}

export interface PersistentCache {
  get(key: string): Promise<PersistentEntry | null>;
  set(key: string, value: unknown, json: string, ttlMs: number, now: number): Promise<void>;
  readonly enabled: boolean;
  hits: number;
}

/** Payloads above this size stay in memory only (a whole manzil is ~0.5 MB). */
const MAX_PERSIST_BYTES = 2 * 1024 * 1024;

export class MysqlContentCache implements PersistentCache {
  hits = 0;
  private disabled = false;

  constructor(
    private readonly provider: string,
    private readonly poolFactory: () => mysql.Pool | null = getMysqlPool,
  ) {}

  get enabled(): boolean {
    return !this.disabled && this.poolFactory() !== null;
  }

  private hash(key: string) {
    return crypto.createHash('sha256').update(`${this.provider}:${key}`).digest('hex');
  }

  private fail(err: unknown) {
    const code = (err as { code?: string })?.code;
    // Missing table (migration not run) or no access: stop trying for this process.
    if (code === 'ER_NO_SUCH_TABLE' || code === 'ER_TABLEACCESS_DENIED_ERROR' || code === 'ER_BAD_DB_ERROR') {
      this.disabled = true;
      console.warn(`[content-cache] persistent cache disabled (${code}). Run "npm --workspace=@quran-reels/api run db:migrate".`);
    } else {
      console.warn('[content-cache]', (err as Error)?.message ?? err);
    }
  }

  async get(key: string): Promise<PersistentEntry | null> {
    const pool = this.disabled ? null : this.poolFactory();
    if (!pool) return null;
    try {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT payload_json, fetched_at, expires_at FROM content_cache WHERE key_hash = ? LIMIT 1',
        [this.hash(key)],
      );
      if (rows.length === 0) return null;
      const row = rows[0];
      return {
        value: JSON.parse(String(row.payload_json)),
        storedAt: new Date(row.fetched_at).getTime(),
        expiresAt: new Date(row.expires_at).getTime(),
      };
    } catch (err) {
      this.fail(err);
      return null;
    }
  }

  async set(key: string, _value: unknown, json: string, ttlMs: number, now: number): Promise<void> {
    const pool = this.disabled ? null : this.poolFactory();
    if (!pool) return;
    const bytes = Buffer.byteLength(json, 'utf8');
    if (bytes > MAX_PERSIST_BYTES) return;
    try {
      await pool.query(
        `INSERT INTO content_cache (key_hash, provider, cache_key, payload_json, payload_bytes, fetched_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE payload_json = VALUES(payload_json), payload_bytes = VALUES(payload_bytes),
           fetched_at = VALUES(fetched_at), expires_at = VALUES(expires_at)`,
        [this.hash(key), this.provider, key.slice(0, 1024), json, bytes, new Date(now), new Date(now + ttlMs)],
      );
    } catch (err) {
      this.fail(err);
    }
  }
}
