/**
 * Collects the Talks and Nasheeds lists into data/media/*.json: latest and most watched videos of every channel and the chosen
 * playlists. Videos collected earlier stay listed. Run before a build: node apps/edge/scripts/media-feeds.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { CHANNELS, NOT_TALK, PLAYLISTS, feedUrl, merge, parseFeed, playlistUrl } from '../src/media.ts';

const dir = new URL('../data/media/', import.meta.url);
await mkdir(dir, { recursive: true });
const get = async (u) => {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(u, { headers: { Cookie: 'SOCS=CAI', 'Accept-Language': 'en' } });
      if (r.ok) return await r.text();
    } catch {
      /* again */
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  console.log('not available', u);
  return '';
};
for (const kind of ['talks', 'nasheeds']) {
  const file = new URL(`${kind}.json`, dir);
  const old = await readFile(file, 'utf8').then(JSON.parse, () => ({ items: [] }));
  const lists = [old.items];
  for (const c of CHANNELS[kind]) for (const l of ['UULF', 'UULP']) lists.push(parseFeed(await get(feedUrl(c, l)), kind, c));
  const playlists = [];
  for (const [id, ch, en, ar, cat] of PLAYLISTS[kind]) {
    const items = parseFeed(await get(playlistUrl(id)), kind, CHANNELS[kind].find((c) => c.key === ch), cat);
    lists.push(items);
    if (items.length) playlists.push({ id, ch, title: [en, ar], cat, items: items.map((i) => i.id) });
  }
  // Listed again with today's rules, so a changed rule also drops what was collected before.
  const known = new Map(CHANNELS[kind].map((c) => [c.key, c]));
  const items = merge(...lists).filter((i) => known.has(i.ch) && !known.get(i.ch).skip?.test(i.title) && !NOT_TALK.test(i.title));
  await writeFile(file, JSON.stringify({ updated: new Date().toISOString(), items, playlists }));
  const n = {};
  for (const i of items) for (const c of i.cats.length ? i.cats : ['-']) n[c] = (n[c] ?? 0) + 1;
  console.log(kind, items.length, 'videos', playlists.length, 'playlists', n, Object.fromEntries(CHANNELS[kind].map((c) => [c.key, items.filter((i) => i.ch === c.key).length])));
}
