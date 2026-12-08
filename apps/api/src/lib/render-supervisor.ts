import { spawn, type ChildProcess } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { getMysqlPool } from '../database/mysql.js';

/**
 * Keeps a render worker available.
 *
 * Render jobs are processed by `workers/render-worker` (FFmpeg + headless Chrome), which records a
 * heartbeat in system_settings. If jobs are waiting and no worker has beaten in the last
 * 20 seconds, the API starts one as a child process. In production a systemd service normally runs
 * the worker, so autostart defaults to off there (RENDER_WORKER_AUTOSTART=true turns it on).
 * Two workers are safe: a job is claimed atomically by exactly one of them.
 */

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const HEARTBEAT_FRESH_MS = 20_000;
let child: ChildProcess | null = null;
let startedAt = 0;

export function renderWorkerAutostartEnabled(): boolean {
  if (env.RENDER_WORKER_AUTOSTART) return env.RENDER_WORKER_AUTOSTART === 'true';
  return env.NODE_ENV !== 'production';
}

export async function renderWorkerAlive(pool: mysql.Pool): Promise<boolean> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT value_json FROM system_settings WHERE setting_key = 'render_worker_heartbeat' LIMIT 1",
  );
  if (rows.length === 0) return false;
  const v = (typeof rows[0].value_json === 'string' ? JSON.parse(rows[0].value_json) : rows[0].value_json) as { at?: string };
  const at = v?.at ? Date.parse(v.at) : 0;
  return Date.now() - at < HEARTBEAT_FRESH_MS;
}

/** Starts a worker if jobs are queued and none is alive. Never throws. */
export async function ensureRenderWorker(): Promise<'running' | 'started' | 'idle' | 'disabled'> {
  try {
    if (!renderWorkerAutostartEnabled()) return 'disabled';
    const pool = getMysqlPool();
    if (!pool) return 'idle';
    if (child && child.exitCode === null) return 'running';
    // A worker we just started needs a moment to write its first heartbeat.
    if (Date.now() - startedAt < HEARTBEAT_FRESH_MS) return 'running';
    if (await renderWorkerAlive(pool)) return 'running';
    const [queued] = await pool.query<mysql.RowDataPacket[]>("SELECT COUNT(*) AS n FROM render_jobs WHERE status = 'queued'");
    if (Number(queued[0]?.n ?? 0) === 0) return 'idle';

    const tsxCli = createRequire(import.meta.url).resolve('tsx/cli');
    child = spawn(process.execPath, [tsxCli, path.join('workers', 'render-worker', 'src', 'worker.ts')], {
      cwd: REPO_ROOT,
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    startedAt = Date.now();
    const prefix = (buf: Buffer) => buf.toString().trimEnd().split('\n').map((l) => `[render-worker] ${l}`).join('\n');
    child.stdout?.on('data', (b: Buffer) => console.log(prefix(b)));
    child.stderr?.on('data', (b: Buffer) => console.error(prefix(b)));
    child.on('exit', (code) => {
      console.warn(`[render-worker] exited (${code})`);
      child = null;
    });
    console.log(`[render-worker] started automatically (pid ${child.pid}) for queued render jobs`);
    return 'started';
  } catch (err) {
    console.error('[render-worker] could not be started:', err instanceof Error ? err.message : err);
    return 'idle';
  }
}

/** Periodic check so jobs queued while no worker ran are still picked up. */
export function startRenderWorkerSupervisor(): void {
  if (!renderWorkerAutostartEnabled()) return;
  const t = setInterval(() => void ensureRenderWorker(), 15_000);
  t.unref();
  void ensureRenderWorker();
  const stop = () => {
    if (child && child.exitCode === null) child.kill();
  };
  process.once('exit', stop);
  process.once('SIGINT', () => {
    stop();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    stop();
    process.exit(0);
  });
}
