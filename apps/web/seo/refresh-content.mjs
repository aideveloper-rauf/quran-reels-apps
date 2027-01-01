// Saves what the built pages quote, from our own public API (the same words the site shows):
//   data/en.sahih.json   Saheeh International, one line for each ayah, with its juz and mushaf page
//   data/names.json      the 99 Names of Allah
// Run by hand when a source changes: node apps/web/seo/refresh-content.mjs
import { writeFile } from 'node:fs/promises';
const api = 'https://quranstudio.org/api/v1';
const get = async (p) => {
  const r = await fetch(api + p);
  if (!r.ok) throw new Error(`${p}: ${r.status}`);
  return r.json();
};
const out = {};
let total = 0;
const todo = Array.from({ length: 114 }, (_, i) => i + 1);
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let n; (n = todo.shift()); ) {
      const s = await get(`/discover/surah/${n}?edition=en.sahih`);
      if (s.edition.identifier !== 'en.sahih' || s.ayahs.length !== s.ayahs[0].surah.numberOfAyahs) throw new Error(`surah ${n} is not complete`);
      s.ayahs.forEach((a, i) => {
        if (a.numberInSurah !== i + 1 || !a.text?.trim()) throw new Error(`surah ${n}, ayah ${i + 1} is wrong`);
      });
      out[n] = s.ayahs.map((a) => [a.text.trim(), a.juz, a.page]);
      total += s.ayahs.length;
    }
  }),
);
if (total !== 6236) throw new Error(`${total} ayahs, not 6236`);
const { names } = (await get('/content/names')).data;
if (names.length !== 99) throw new Error(`${names.length} names, not 99`);
const here = new URL('./data/', import.meta.url);
await writeFile(new URL('en.sahih.json', here), JSON.stringify(out));
await writeFile(new URL('names.json', here), JSON.stringify(names, null, 1));
console.log(`${total} ayahs, ${names.length} names`);
