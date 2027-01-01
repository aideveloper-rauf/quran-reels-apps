// Checks every page of a build before it goes live: node apps/web/seo/check-pages.mjs   (after `vite build`)
// Sitemap and files agree; one h1, one canonical (its own address), own title and description; working inner
// links; valid JSON-LD; language versions that name each other; the Arabic equal to our verified files.
import { existsSync, readFileSync } from 'node:fs';
const dist = new URL('../dist/', import.meta.url);
const map = readFileSync(new URL('sitemap.xml', dist), 'utf8');
const site = /<loc>(https?:\/\/[^/]+)/.exec(map)[1];
const urls = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].slice(site.length));
const bad = [];
const seen = { title: new Map(), description: new Map() };
const known = new Set(urls);
const words = [];
const one = (html, re) => [...html.matchAll(re)].map((m) => m[1]);
for (const u of urls) {
  const [p, q] = u.split('?');
  const file = new URL(`.${q ? '/_ar' : ''}${p === '/' ? '' : p}/index.html`, dist);
  if (!existsSync(file)) { bad.push(`${u}: no file`); continue; }
  const html = readFileSync(file, 'utf8');
  const say = (t) => bad.push(`${u}: ${t}`);
  if (one(html, /(<h1)[ >]/g).length !== 1) say('not exactly one h1');
  const can = one(html, /rel="canonical" href="([^"]+)"/g);
  if (can.length !== 1 || can[0] !== site + u) say(`canonical ${can}`);
  const alt = one(html, /hreflang="[^"]+" href="([^"]+)"/g).map((h) => h.slice(site.length));
  if (alt.length && (!alt.includes(u) || alt.some((a) => !known.has(a)))) say('language versions do not match the sitemap');
  if (q && !alt.length) say('Arabic without language links');
  for (const k of ['title', 'description']) {
    const v = one(html, k === 'title' ? /<title>([^<]+)<\/title>/g : /name="description" content="([^"]+)"/g)[0];
    if (!v) say(`no ${k}`);
    else if (seen[k].has(v)) say(`same ${k} as ${seen[k].get(v)}`);
    else seen[k].set(v, u);
  }
  try { for (const j of one(html, /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) JSON.parse(j); } catch { say('JSON-LD'); }
  const main = /<main [\s\S]*<\/main>/.exec(html)?.[0] ?? '';
  for (const h of one(main, /href="(\/[^"#]*)"/g)) {
    const [hp, hq] = h.replaceAll('&amp;', '&').split('?');
    const target = hq?.includes('lang=ar') ? `${hp}?lang=ar` : hp;
    if (!known.has(target)) say(`link to ${h}`);
  }
  if (/undefined|NaN|\{\{/.test(main)) say('a hole in the text');
  words.push([main.replace(/<[^>]+>/g, ' ').split(/\s+/).length, u]);
  const s = /^\/quran\/(\d+)$/.exec(p);
  if (s) {
    const verified = JSON.parse(readFileSync(new URL(`../../edge/data/quran/ayahs/${s[1]}.json`, import.meta.url), 'utf8')).ayahs;
    const shown = one(main, /class="q">([^<]+) \(\d+\)</g);
    // The Bismillah stands on its own line above ayah 1.
    const above = one(main, /class="q">([^<(]+)<\/p>/g);
    if (above.length !== (['1', '9'].includes(s[1]) ? 0 : 1) || above.some((x) => x.replace(/[^\u0621-\u064A\u0671 ]/g, '') !== 'بسم ٱلله ٱلرحمن ٱلرحيم')) say('Bismillah');
    if (above.length) shown[0] = `${above[0]} ${shown[0]}`;
    if (shown.length !== verified.length || verified.some((a, i) => a.textCanonical !== shown[i])) say('the Arabic is not our verified text');
  }
}
words.sort((a, b) => a[0] - b[0]);
console.log(`${urls.length} pages, ${bad.length} problems. Shortest: ${words.slice(0, 8).map((w) => w.join(' ')).join(', ')}`);
for (const b of [...new Set(bad)].slice(0, 40)) console.log(b);
process.exit(bad.length ? 1 : 0);
