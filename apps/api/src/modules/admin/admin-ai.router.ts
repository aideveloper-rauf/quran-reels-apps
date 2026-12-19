/**
 * AI & Automation for the admin panel, read-only: word sync (words highlighted while a recitation plays),
 * the recitations still being measured, the automatic jobs on this server, and the AI provider setting.
 * Word sync files: /srv/recitation-data (made by /opt/recitations/publish.py and import_timings.py).
 */
import { execFile } from 'node:child_process';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { getMysqlPool } from '../../database/mysql.js';

const run = promisify(execFile);
const DATA = process.env.RECITATION_DATA_DIR ?? '/srv/recitation-data';
const CATALOG = process.env.RECITATIONS_CATALOG ?? '/opt/recitations/catalog.json';

/** The automatic jobs, with what each one does in plain words. */
const JOBS: { unit: string; name: string; what: string; every: string }[] = [
  { unit: 'recitation-publish', name: 'Publish word sync and audio', what: 'Checks finished word timings and copied recitations, and publishes them', every: 'every hour' },
  { unit: 'timings-import', name: 'Import published word timings', what: 'Takes new word timings from mp3quran.net', every: 'every day' },
  { unit: 'feeds', name: 'News, talks and nasheeds', what: 'Collects new articles and videos from the chosen sources', every: 'every hour' },
  { unit: 'wordsync-waker', name: 'Word sync worker wake-up', what: 'Starts the word sync server again after its rest', every: 'every few minutes' },
];

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, 'utf8')) as T;
  } catch {
    return null;
  }
}

async function unit(name: string) {
  const props = async (u: string) => {
    try {
      const { stdout } = await run('systemctl', ['show', u, '-p', 'ActiveState', '-p', 'LastTriggerUSec', '-p', 'Result', '-p', 'ExecMainExitTimestamp', '-p', 'LoadState'], { timeout: 4000 });
      return Object.fromEntries(stdout.trim().split('\n').map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]));
    } catch {
      return {} as Record<string, string>;
    }
  };
  const [timer, service] = await Promise.all([props(`${name}.timer`), props(`${name}.service`)]);
  const when = (v?: string) => {
    if (!v || v === 'n/a' || v === '0') return null;
    const t = Date.parse(v.replace(/^\w{3} /, '').replace(' UTC', 'Z').replace(' ', 'T'));
    return Number.isNaN(t) ? null : new Date(t).toISOString();
  };
  return {
    installed: timer.LoadState === 'loaded',
    on: timer.ActiveState === 'active',
    lastRun: when(timer.LastTriggerUSec),
    lastResult: service.Result ?? null,
  };
}

let cache: { at: number; data: unknown } | null = null;

export const adminAiRouter = Router();

adminAiRouter.get('/ai', async (_req, res, next) => {
  try {
    if (cache && Date.now() - cache.at < 60 * 1000) {
      res.json(cache.data);
      return;
    }
    const catalog = (await readJson<{ id: string; englishName: string; name: string; narrator: string; style?: string }[]>(CATALOG)) ?? [];
    const parts = (await readJson<Record<string, string>>(path.join(DATA, 'parts.json'))) ?? {};
    const reciters = [];
    for (const r of catalog) {
      let words = 0;
      try {
        words = (await readdir(path.join(DATA, 'word-times', r.id))).filter((f) => f.endsWith('.json')).length;
      } catch {
        /* none yet */
      }
      const rep = await readJson<{ source?: string; finished?: string; published?: boolean; surahs?: number; held?: Record<string, unknown> }>(path.join(DATA, 'reports', `${r.id}.json`));
      const from = parts[r.id] ? Number(parts[r.id]) : null;
      reciters.push({
        id: r.id,
        name: r.englishName,
        arabic: r.name,
        narrator: r.narrator,
        style: r.style ?? null,
        surahsWithWords: words,
        source: rep?.source ?? (from ? 'measured by us' : null),
        finishedAt: rep?.finished ?? null,
        held: rep?.held ? Object.keys(rep.held).length : 0,
        measuring: from ? { fromSurah: from, done: Math.max(0, 115 - from) } : null,
      });
    }
    const jobs = await Promise.all(JOBS.map(async (j) => ({ ...j, ...(await unit(j.unit)) })));

    let ai: { providers: { id: string; name: string; model: string | null; enabled: boolean }[] } = { providers: [] };
    const pool = getMysqlPool();
    if (pool) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>("SELECT value_json FROM system_settings WHERE setting_key = 'ai_llm'");
      const v = rows[0]?.value_json;
      const value = (typeof v === 'string' ? JSON.parse(v) : v) as { providers?: Record<string, unknown>[] } | undefined;
      ai = {
        // names and models only: keys never leave the server
        providers: (value?.providers ?? []).map((p) => ({
          id: String(p.id ?? ''),
          name: String(p.name ?? p.id ?? 'Provider'),
          model: p.model ? String(p.model) : null,
          enabled: p.enabled !== false,
        })),
      };
    }
    const data = { reciters, jobs, ai, surahs: 114 };
    cache = { at: Date.now(), data };
    res.json(data);
  } catch (err) {
    next(err);
  }
});
