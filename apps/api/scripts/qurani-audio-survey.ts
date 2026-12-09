/**
 * Re-checks which Qurani.ai audio editions really have files on the CDN and rewrites
 * src/integrations/qurani/audio-catalog.ts. Run occasionally (takes ~7 minutes, ~28k HEAD
 * requests at modest concurrency):  npm --workspace=@quran-reels/api run qurani:audio-survey
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SURAHS_114 } from '../src/database/surahs-data.js';

const API = 'https://api.qurani.ai/gw/qh/v1';
const here = path.dirname(fileURLToPath(import.meta.url));
const target = path.resolve(here, '../src/integrations/qurani/audio-catalog.ts');

const firstGlobal: number[] = [];
let g = 1;
for (const s of SURAHS_114) {
  firstGlobal.push(g);
  g += s.ayahs;
}

async function head(url: string): Promise<boolean> {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20_000) });
      if (r.status === 200) return true;
      if (r.status === 404 || r.status === 403) return false;
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  return false;
}

async function pool<T>(items: T[], n: number, fn: (x: T) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

const eds = ((await (await fetch(`${API}/edition/format/audio`)).json()) as { data: Array<{ identifier: string; type: string }> }).data;
const ids = [...new Set(eds.filter((e) => e.type !== 'wordbyword').map((e) => e.identifier))];
const stats = new Map<string, { surah: number; first: number; last: number }>();
const jobs: Array<() => Promise<void>> = [];

await pool(ids, 6, async (id) => {
  const res = (await fetch(`${API}/surah/1/${id}`, { signal: AbortSignal.timeout(30_000) }).then((x) => x.json()).catch(() => null)) as
    | { data?: { audio?: string; ayahs?: Array<{ audio?: string }> } }
    | null;
  const st = { surah: 0, first: 0, last: 0 };
  stats.set(id, st);
  const surahTpl = res?.data?.audio?.replace(/\/1\.mp3$/, '/{n}.mp3');
  const ayahTpl = res?.data?.ayahs?.[0]?.audio?.replace(/\/1\.mp3$/, '/{n}.mp3');
  if (surahTpl) for (let n = 1; n <= 114; n++) jobs.push(async () => void ((await head(surahTpl.replace('{n}', String(n)))) && st.surah++));
  if (ayahTpl)
    for (let n = 0; n < 114; n++) {
      jobs.push(async () => void ((await head(ayahTpl.replace('{n}', String(firstGlobal[n])))) && st.first++));
      jobs.push(async () => void ((await head(ayahTpl.replace('{n}', String(firstGlobal[n] + SURAHS_114[n].ayahs - 1)))) && st.last++));
    }
});
await pool(jobs, 24, (f) => f());

const perAyah = ids.filter((id) => stats.get(id)!.first === 114 && stats.get(id)!.last === 114).sort();
const wholeSurah = ids.filter((id) => stats.get(id)!.surah === 114).sort();
const list = (a: string[]) => `[\n${a.map((x) => `  '${x}',`).join('\n')}\n]`;
const old = fs.readFileSync(target, 'utf8');
const header = old.slice(0, old.indexOf('export const AUDIO_CATALOG_DATE'));
const date = new Date().toISOString().slice(0, 10);
fs.writeFileSync(
  target,
  `${header.replace(/verified on \d{4}-\d{2}-\d{2}/, `verified on ${date}`)}export const AUDIO_CATALOG_DATE = '${date}';

/** Editions with a per-ayah file for every ayah of the Quran (exact ayah timing possible). */
export const PER_AYAH_AUDIO = new Set<string>(${list(perAyah)});

/** Editions with a whole-surah file for all 114 surahs. */
export const WHOLE_SURAH_AUDIO = new Set<string>(${list(wholeSurah)});
`,
);
console.log(`${ids.length} editions: ${wholeSurah.length} complete whole-surah, ${perAyah.length} complete per-ayah.`);
