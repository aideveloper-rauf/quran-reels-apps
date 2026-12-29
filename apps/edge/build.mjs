/**
 * Builds the Cloudflare deployment:
 *   1. bundles src/worker.ts (reusing the API's Qurani.ai code, with the database and Node-only
 *      settings swapped for edge stubs) into .site-worker/worker.js
 *   2. assembles .site/ = the built website (apps/web/dist) + exported data under /_data
 *      + a compact search index built from the verified ayah files.
 * Run `npm --workspace=@quran-reels/web run build` first (with VITE_SITE_URL set).
 */
import { build } from 'esbuild';
import { cp, mkdir, readFile, readdir, rm, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const web = path.resolve(here, '../web/dist');
const data = path.resolve(here, 'data');
const site = path.resolve(here, '.site');

const stub = (name) => path.resolve(here, 'stubs', name);
const edgeStubs = {
  name: 'edge-stubs',
  setup(b) {
    b.onResolve({ filter: /config\/env\.js$/ }, () => ({ path: stub('env.ts') }));
    b.onResolve({ filter: /database\/mysql\.js$/ }, () => ({ path: stub('mysql.ts') }));
    b.onResolve({ filter: /^mysql2(\/promise)?$/ }, () => ({ path: stub('mysql2.ts') }));
  },
};

await build({
  entryPoints: [path.resolve(here, 'src/worker.ts')],
  outfile: path.resolve(here, '.site-worker/worker.js'),
  bundle: true,
  format: 'esm',
  platform: 'neutral',
  target: 'es2022',
  conditions: ['workerd', 'worker', 'browser', 'import'],
  mainFields: ['module', 'main'],
  external: ['node:*'],
  plugins: [edgeStubs],
  minify: true,
  logLevel: 'warning',
});

await access(path.join(web, 'index.html')).catch(() => {
  throw new Error('apps/web/dist is missing: build the website first.');
});
await access(path.join(data, 'quran/surahs.json')).catch(() => {
  throw new Error('apps/edge/data is missing: run scripts/export-data.mjs first.');
});

await rm(site, { recursive: true, force: true });
await cp(web, site, { recursive: true });
await cp(data, path.join(site, '_data'), { recursive: true });
await cp(path.join(here, '_headers'), path.join(site, '_headers'));
// Hisn al-Muslim recitations (HisnMuslim.com, metadata stripped), served from our own domain so the
// security policy stays 'self' only. Kept out of git (apps/edge/media/).
const hisnAudio = path.join(here, 'media/hisn-audio');
await access(path.join(hisnAudio, '75.mp3')).catch(() => {
  throw new Error('apps/edge/media/hisn-audio is missing: the Hisn al-Muslim recordings are needed.');
});
await cp(hisnAudio, path.join(site, 'audio/hisn'), { recursive: true });
// Quranic duas (made by duas/cut.py; also on audio.quranstudio.org).
await cp(path.join(here, 'media/dua-audio'), path.join(site, 'audio/duas'), { recursive: true });

// The Madinah Mushaf font and its word map (made by scripts/mushaf-font.mjs).
await access(path.join(here, 'media/qcf/p604.woff2')).catch(() => {
  throw new Error('apps/edge/media/qcf is missing: run scripts/mushaf-font.mjs first.');
});
await cp(path.join(here, 'media/qcf'), path.join(site, 'qcf'), { recursive: true });

// Compact verified-text search index (text copied unchanged from the exported files).
const index = [];
for (let n = 1; n <= 114; n++) {
  const { ayahs } = JSON.parse(await readFile(path.join(data, `quran/ayahs/${n}.json`), 'utf8'));
  for (const a of ayahs) index.push([a.id, a.editionId, a.surahNumber, a.ayahNumber, a.textCanonical]);
}
await writeFile(path.join(site, '_data/quran/search-index.json'), JSON.stringify(index));

let files = 0;
const walk = async (d) => {
  for (const e of await readdir(d, { withFileTypes: true })) e.isDirectory() ? await walk(path.join(d, e.name)) : files++;
};
await walk(site);
console.log(`[edge] worker bundled; .site has ${files} files (${index.length} ayahs indexed)`);
