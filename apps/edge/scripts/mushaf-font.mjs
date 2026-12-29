/**
 * The King Fahd Complex mushaf font (QCF V2, 1421H print): one font for each of the 604 pages, one drawing for each word.
 * Writes apps/edge/media/qcf/ (kept out of git): p1..p604.woff2, unchanged, and w/<surah>.json, which says which drawing is
 * which word of OUR verified text. Every word is compared letter by letter first; one difference stops the script.
 *   node apps/edge/scripts/mushaf-font.mjs [folder with downloads]
 */
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../media/qcf');
const cache = path.resolve(process.argv[2] ?? path.join(here, '../media/qcf-api'));
mkdirSync(path.join(out, 'w'), { recursive: true });
mkdirSync(cache, { recursive: true });

const jobs = [];
for (let p = 1; p <= 604; p++) {
  jobs.push([`https://api.quran.com/api/v4/verses/by_page/${p}?words=true&word_fields=code_v2,text_uthmani,v2_page&per_page=50&mushaf=1`, path.join(cache, `${p}.json`)]);
  jobs.push([`https://quranhub.b-cdn.net/quran/fonts/qpc-v2/page/woff2/p${p}.woff2`, path.join(out, `p${p}.woff2`)]);
}
const get = async ([url, file]) => {
  if (existsSync(file) && statSync(file).size > 500) return;
  for (let k = 0; ; k++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return writeFileSync(file, Buffer.from(await r.arrayBuffer()));
    } catch (e) {
      if (k > 3) throw e;
      await new Promise((r) => setTimeout(r, 800 * (k + 1)));
    }
  }
};
await Promise.all(Array.from({ length: 10 }, async () => { while (jobs.length) await get(jobs.shift()); }));

// The letters alone: pause signs, vowel marks and the ways to write a hamza seat differ between the two spellings.
const letters = (s) => s.normalize('NFC').replace(/ٱ/g, 'ا').replace(/[^ء-غف-ي]/g, '');
// The word list writes these two in everyday spelling; their drawings were looked at and are ٱفْتَرَىٰهُ and أَنَّا.
const SAME = { '11:13:3': 'افتراه', '80:25:1': 'انا' };
const theirs = new Map();
for (let p = 1; p <= 604; p++) for (const v of JSON.parse(readFileSync(path.join(cache, `${p}.json`), 'utf8')).verses) theirs.set(v.verse_key, v.words);

const first = [];
const wrong = [];
let words = 0;
let last = 0;
for (let s = 1; s <= 114; s++) {
  const { ayahs } = JSON.parse(readFileSync(path.resolve(here, `../data/quran/ayahs/${s}.json`), 'utf8'));
  first.push(ayahs[0].words[0].id);
  const rows = [];
  for (const a of ayahs) {
    const ours = a.words.slice(a.ayahNumber === 1 && s !== 1 && s !== 9 ? 4 : 0);
    const all = theirs.get(`${s}:${a.ayahNumber}`);
    const q = all.filter((w) => w.char_type_name === 'word');
    const end = all.filter((w) => w.char_type_name === 'end');
    const pages = new Set(all.map((w) => w.v2_page));
    if (end.length !== 1 || pages.size !== 1) wrong.push(`${s}:${a.ayahNumber} end/pages`);
    const glyphs = [];
    let i = 0;
    for (const w of q) {
      // Two words of ours printed as one (بَعْدَ مَا, إِلْ يَاسِينَ): the drawing stands at the first.
      const [one, two] = [ours[i]?.tokenCanonical ?? '', ours[i + 1]?.tokenCanonical ?? ''];
      const same = letters(one) === letters(w.text_uthmani) || letters(w.text_uthmani) === SAME[`${s}:${a.ayahNumber}:${i + 1}`];
      const join = !same && letters(one + two) === letters(w.text_uthmani);
      if (!same && !join) wrong.push(`${s}:${a.ayahNumber}:${i + 1} ${one} / ${w.text_uthmani}`);
      if (join) console.log('joined', `${s}:${a.ayahNumber}`, ours[i].tokenCanonical, ours[i + 1].tokenCanonical);
      glyphs.push(w.code_v2.replace(/\s/g, ''));
      if (join) glyphs.push('');
      i += join ? 2 : 1;
    }
    if (i !== ours.length) wrong.push(`${s}:${a.ayahNumber} ${i} of ${ours.length} words`);
    for (const w of a.words) if (w.id <= last) wrong.push(`${s}:${a.ayahNumber} word ids`); else last = w.id;
    ours.forEach((w, k) => { if (w.id !== ours[0].id + k) wrong.push(`${s}:${a.ayahNumber} word ids`); });
    rows.push([all[0].v2_page, ours[0].id, ...glyphs, end[0].code_v2.replace(/\s/g, '')]);
    words += ours.length;
  }
  writeFileSync(path.join(out, 'w', `${s}.json`), JSON.stringify(rows));
}
if (wrong.length) {
  console.error(wrong.slice(0, 40).join('\n'));
  throw new Error(`${wrong.length} differences: the font is not usable with this text.`);
}
console.log(`${words} words of ${theirs.size} ayahs match. First word of each surah:\n${JSON.stringify(first)}`);
