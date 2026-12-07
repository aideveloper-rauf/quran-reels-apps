import mysql from 'mysql2/promise';
import { env, isMysqlConfigured } from '../config/env.js';

let pool: mysql.Pool | null = null;

export function getMysqlPool(): mysql.Pool | null {
  if (!isMysqlConfigured()) {
    return null;
  }

  if (!pool) {
    pool = mysql.createPool({
      host: env.MYSQL_HOST,
      port: env.MYSQL_PORT,
      user: env.MYSQL_USER,
      password: env.MYSQL_PASSWORD,
      database: env.MYSQL_DATABASE,
      charset: 'utf8mb4',
      timezone: 'Z',
      waitForConnections: true,
      connectionLimit: 10,
      connectTimeout: 3000,
    });
  }

  return pool;
}

export async function closeMysqlPool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function checkMysqlHealth(): Promise<{
  status: 'ok' | 'unconfigured' | 'error';
  latencyMs: number | null;
  version: string | null;
  message: string;
}> {
  const dbPool = getMysqlPool();
  if (!dbPool) {
    return {
      status: 'unconfigured',
      latencyMs: null,
      version: null,
      message: 'MySQL environment variables are not configured.',
    };
  }

  const start = Date.now();
  try {
    const [rows] = await dbPool.query<mysql.RowDataPacket[]>('SELECT VERSION() AS version');
    const latencyMs = Date.now() - start;
    const version = rows[0]?.version ? String(rows[0].version) : null;
    return {
      status: 'ok',
      latencyMs,
      version,
      message: 'Connected to MySQL.',
    };
  } catch (err) {
    // Never leak driver errors (host names, user names) on the public health endpoint in production.
    if (err instanceof Error) console.error('[MySQL health]', err.message);
    const message =
      process.env.NODE_ENV === 'production'
        ? 'Database connection failed.'
        : err instanceof Error
          ? err.message
          : 'Unknown MySQL connection error';
    return {
      status: 'error',
      latencyMs: Date.now() - start,
      version: null,
      message,
    };
  }
}
