/**
 * Backup & Maintenance for the admin panel, read-only: the encrypted backups in R2 (backups/YYYY-MM-DD/,
 * made by /usr/local/sbin/quranstudio-backup), whether the scheduled jobs can run, and server upkeep.
 */
import { execFile } from 'node:child_process';
import { access, readFile, statfs } from 'node:fs/promises';
import os from 'node:os';
import { promisify } from 'node:util';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';
import { listStoredObjects } from '../../providers/object-storage/r2.js';

const run = promisify(execFile);
const CRON_FILE = '/etc/cron.d/quranstudio';

/** What each scheduled line in /etc/cron.d/quranstudio does, in plain words. */
const KNOWN: Record<string, string> = {
  'quranstudio-backup': 'Nightly encrypted backup of the databases and mailboxes to R2',
  'cleanup-expired.ts': 'Removes expired videos and uploads',
  'r2-usage-check.ts': 'Checks R2 storage use stays inside the free plan',
  'quranstudio-cf-firewall': 'Updates the Cloudflare address list in the firewall',
};

async function exists(p: string) {
  return access(p).then(
    () => true,
    () => false,
  );
}

async function unitState(u: string) {
  try {
    const { stdout } = await run('systemctl', ['show', u, '-p', 'ActiveState', '-p', 'LoadState'], { timeout: 4000 });
    const m = Object.fromEntries(stdout.trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    return { loaded: m.LoadState === 'loaded', active: m.ActiveState === 'active' };
  } catch {
    return { loaded: false, active: false };
  }
}

/** "10 2 * * *" → "every day at 02:10 UTC" (only the forms used in our cron file). */
function when(min: string, hour: string, dow: string): string {
  if (hour === '*') return `every hour at :${min.padStart(2, '0')}`;
  const t = `${hour.padStart(2, '0')}:${min.padStart(2, '0')} UTC`;
  if (dow !== '*') return `every ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][Number(dow) % 7] ?? 'week'} at ${t}`;
  return `every day at ${t}`;
}

export const adminBackupRouter = Router();

adminBackupRouter.get('/backup', async (_req, res, next) => {
  try {
    const [objects, cronText, cron, crond, rebootNeeded, disk, dbSize] = await Promise.all([
      listStoredObjects('backups/').catch(() => null),
      readFile(CRON_FILE, 'utf8').catch(() => ''),
      unitState('cron.service'),
      exists('/usr/sbin/cron'),
      exists('/var/run/reboot-required'),
      statfs('/').then((s) => ({ totalBytes: s.blocks * s.bsize, freeBytes: s.bavail * s.bsize })).catch(() => null),
      (async () => {
        const pool = getMysqlPool();
        if (!pool) return null;
        const [rows] = await pool.query<mysql.RowDataPacket[]>(
          `SELECT table_schema db, SUM(data_length + index_length) b FROM information_schema.tables WHERE table_schema IN ('quran_reels','mailserver','roundcube','zerone_mail') GROUP BY table_schema`,
        );
        return rows.map((r) => ({ name: String(r.db), bytes: Number(r.b) }));
      })().catch(() => null),
    ]);

    const byDay = new Map<string, { date: string; files: { name: string; bytes: number; at: string | null }[] }>();
    for (const o of objects ?? []) {
      const m = /^backups\/(\d{4}-\d{2}-\d{2})\/(.+)$/.exec(o.key);
      if (!m) continue;
      const d = byDay.get(m[1]) ?? { date: m[1], files: [] };
      d.files.push({ name: m[2], bytes: o.size, at: o.lastModified });
      byDay.set(m[1], d);
    }
    const backups = [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date));

    const jobs = cronText
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && /^[\d*]/.test(l))
      .map((l) => {
        const [min, hour, , , dow, user, ...cmd] = l.split(/\s+/);
        const command = cmd.join(' ');
        const key = Object.keys(KNOWN).find((k) => command.includes(k));
        return { what: key ? KNOWN[key] : command.split('|')[0].trim().slice(0, 80), schedule: when(min, hour, dow), user };
      });

    res.json({
      backups,
      r2Reachable: objects !== null,
      scheduler: { installed: crond && cron.loaded, running: cron.active },
      jobs,
      keepDays: 7,
      included: ['Database: accounts, projects, community, settings, logs (quran_reels)', 'Mail databases and webmail (mailserver, roundcube, zerone_mail)', 'Mailboxes (all stored email)'],
      notIncluded: [
        'Recitation audio: our own copy can be made again from mp3quran.net',
        'Word timings files on this server (/srv/recitation-data)',
        'Website and code: kept on GitHub and Cloudflare, not needed in the backup',
      ],
      server: {
        disk,
        databases: dbSize,
        rebootNeeded,
        uptimeSec: os.uptime(),
        apiUptimeSec: process.uptime(),
        node: process.version,
        load: os.loadavg(),
        cpus: os.cpus().length,
      },
    });
  } catch (err) {
    next(err);
  }
});
