/**
 * Exports the public reader's data from the running local API into apps/edge/data/, which the
 * Cloudflare Worker serves as static files:
 *   - verified Quran text (copied byte-for-byte from our database via /quran; never edited here)
 *   - ayah and word timings for the prepared reciters (computed by our own sync pipeline,
 *     which needs ffmpeg and the aligner and so cannot run on Cloudflare)
 *
 * Usage:  node apps/edge/scripts/export-data.mjs [--api http://localhost:4000/api/v1] [--reciters a,b]
 * Safe to re-run: finished files are skipped, so it resumes after an interruption.
 */
import { mkdir, readFile, readdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '..', 'data');
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const API = (arg('api') ?? 'http://localhost:4000/api/v1').replace(/\/+$/, '');

/** Popular Hafs reciters, in launch order. Only those with per-ayah and whole-surah audio are used. */
const LAUNCH_RECITERS = [
  'ar.alafasy.hafs',
  'ar.abdulbasitmurattal.hafs',
  'ar.abdulsamad.hafs',
  'ar.husary.hafs',
  'ar.minshawi.hafs',
  'ar.abdurrahmaansudais.hafs',
  'ar.saoodshuraym.hafs',
  'ar.mahermuaiqly.hafs',
  'ar.ghamdi.hafs',
  'ar.ahmedajamy.hafs',
  'ar.yasseraldossari.hafs',
  'ar.muhammadayyoub.hafs',
  'ar.shaatree.hafs',
  'ar.nasseralqatami.hafs',
  'ar.hudhaify.hafs',
  'ar.abdullahbasfar.hafs',
];

const exists = (p) => access(p).then(() => true, () => false);

async function getJson(url, attempts = 3) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url);
      const text = await res.text();
      if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 200)}`);
      return { text, json: JSON.parse(text) };
    } catch (err) {
      if (i >= attempts) throw new Error(`${url}: ${err.message}`);
      await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
}

async function save(rel, text) {
  const file = path.join(OUT, rel);
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, text);
}

async function exportQuran() {
  const surahs = await getJson(`${API}/quran/surahs`);
  if (surahs.json.surahs?.length !== 114) throw new Error('Expected 114 surahs from /quran/surahs.');
  await save('quran/surahs.json', surahs.text);
  await save('quran/editions.json', (await getJson(`${API}/quran/editions`)).text);
  for (let n = 1; n <= 114; n++) {
    const rel = `quran/ayahs/${n}.json`;
    if (await exists(path.join(OUT, rel))) continue;
    const { text, json } = await getJson(`${API}/quran/surahs/${n}/ayahs`);
    const expected = surahs.json.surahs[n - 1].ayahCount;
    if (json.ayahs?.length !== expected) throw new Error(`Surah ${n}: got ${json.ayahs?.length} ayahs, expected ${expected}.`);
    await save(rel, text); // exactly as the API returned it
  }
  console.log('[export] verified Quran text: 114 surahs');
}

async function exportReciter(reciter) {
  let done = 0;
  for (let n = 1; n <= 114; n++) {
    const a = `timings/${reciter}/${n}.json`;
    const w = `word-timings/${reciter}/${n}.json`;
    if (!(await exists(path.join(OUT, a)))) {
      const t = await getJson(`${API}/discover/timings?reciter=${reciter}&surah=${n}&v=4`);
      if (t.json.method === 'estimated') throw new Error(`${reciter} ${n}: only estimated ayah timings`);
      await save(a, t.text);
    }
    if (!(await exists(path.join(OUT, w)))) {
      const t = await getJson(`${API}/discover/word-timings?reciter=${reciter}&surah=${n}&v=8`);
      await save(w, t.text);
    }
    done++;
    if (n % 10 === 0) console.log(`[export] ${reciter}: ${n}/114`);
  }
  return done === 114;
}

/** prepared.json lists reciters whose 114 ayah-timing and word-timing files are all present. */
async function writePrepared() {
  const ready = [];
  const dir = path.join(OUT, 'timings');
  for (const r of (await readdir(dir).catch(() => [])).sort()) {
    const a = await readdir(path.join(dir, r)).catch(() => []);
    const w = await readdir(path.join(OUT, 'word-timings', r)).catch(() => []);
    if (a.length === 114 && w.length === 114) ready.push(r);
  }
  const order = (id) => (LAUNCH_RECITERS.indexOf(id) + 1 || 999);
  ready.sort((x, y) => order(x) - order(y));
  await save('prepared.json', JSON.stringify({ reciters: ready, generatedAt: new Date().toISOString() }));
  console.log(`[export] prepared reciters (${ready.length}): ${ready.join(', ')}`);
}

await exportQuran();
const wanted = arg('reciters')?.split(',') ?? LAUNCH_RECITERS;
const { json: rec } = await getJson(`${API}/discover/reciters`);
const usable = new Set(rec.reciters.filter((r) => r.perAyahAudio && r.wholeSurahAudio).map((r) => r.identifier));
for (const reciter of wanted) {
  if (!usable.has(reciter)) {
    console.log(`[export] skip ${reciter}: no per-ayah + whole-surah audio`);
    continue;
  }
  try {
    await exportReciter(reciter);
  } catch (err) {
    console.log(`[export] ${reciter} stopped: ${err.message}`);
  }
  await writePrepared();
}
await writePrepared();
console.log('[export] done');
