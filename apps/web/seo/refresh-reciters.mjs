// The reciters' names for their own search pages (seo-pages.ts). Run after new recitations are published:
//   node apps/web/seo/refresh-reciters.mjs
import { writeFileSync } from 'node:fs';
const { reciters } = await (await fetch('https://quranstudio.org/api/v1/discover/reciters')).json();
const list = reciters
  .map((r) => ({
    slug: r.identifier.replace(/^ar\./, '').replace(/\.hafs$/, ''),
    en: r.englishName, ar: r.name, country: r.nationality ? [r.nationality.en, r.nationality.ar] : null,
    riwayah: r.narratorIdentifier.replace(/^quran-/, ''), type: r.recitationType, img: r.imageUrl?.startsWith('/') ? r.imageUrl : null, words: Boolean(r.hasWordByWordAudio || r.syncReady),
  }))
  .sort((a, b) => a.slug.localeCompare(b.slug));
writeFileSync(new URL('./reciters.json', import.meta.url), `[\n${list.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log(`${list.length} recitations`);
