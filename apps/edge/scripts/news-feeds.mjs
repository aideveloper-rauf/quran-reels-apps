/**
 * Collects the news list into data/media/news.json, so the page has news at once and keeps what left the feeds (60 days).
 * Run before a build: node apps/edge/scripts/news-feeds.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { FEEDS, liveNews } from '../src/news.ts';

const dir = new URL('../data/media/', import.meta.url);
await mkdir(dir, { recursive: true });
const file = new URL('news.json', dir);
const old = await readFile(file, 'utf8').then((t) => JSON.parse(t).data ?? { items: [] }, () => ({ items: [] }));
const by = new Map(old.items.map((i) => [i.url, i]));
for (const f of FEEDS) {
  try {
    const { items } = await liveNews(f.key);
    for (const i of items) by.set(i.url, i);
    console.log(f.key, items.length);
  } catch (e) {
    console.log(f.key, 'not available', e.message);
  }
}
const since = new Date(Date.now() - 60 * 864e5).toISOString();
const items = [...by.values()].filter((i) => i.at > since).sort((a, b) => (a.at < b.at ? 1 : -1));
await writeFile(file, JSON.stringify({ data: { sources: FEEDS.map(({ key, name, site, lang }) => ({ key, name, site, lang })), items }, sources: [] }));
const n = (k) => items.reduce((o, i) => ((o[i[k]] = (o[i[k]] ?? 0) + 1), o), {});
console.log(items.length, n('cat'), n('region'), n('lang'));
if (process.argv[2]) for (const i of items) console.log(i.cat.padEnd(9), i.region.padEnd(9), i.src.padEnd(13), i.title.slice(0, 110));
