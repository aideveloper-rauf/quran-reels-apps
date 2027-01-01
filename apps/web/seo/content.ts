/**
 * The words of the built pages (seo-pages.ts): the text and translation of each surah and juz, the
 * dua, adhkar and hadith collections, the 99 Names. Everything is copied unchanged from the files the
 * site itself shows; nothing is written here except plain facts (counts, places, page numbers).
 */
import fs from 'node:fs';
import { SURAHS_114, type SurahSeed } from '../../api/src/database/surahs-data.ts';
import { JUZ_STARTS, juzOf } from '../src/components/listen/juzStarts.ts';
import { JUZ_NAMES } from '../src/seo-meta.ts';
import { MANZIL, TOTAL_AYAHS } from '../src/components/manzil/passages.ts';
import type { Qa } from '../src/seo-faq.ts';

const read = <T>(rel: string): T => JSON.parse(fs.readFileSync(new URL(rel, import.meta.url), 'utf8')) as T;
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** Text of a source that marks its own line breaks. */
const lines = (s: string) => esc(s.trim()).replace(/\s*\n+\s*/g, '<br>');

type Ayah = [text: string, juz: number, page: number];
const english = read<Record<string, Ayah[]>>('./data/en.sahih.json');
const arabicCache = new Map<number, string[]>();
/** Our verified Arabic, unchanged. Empty on a computer without the exported files. */
export function arabic(n: number): string[] {
  let a = arabicCache.get(n);
  if (!a) {
    const file = new URL(`../../edge/data/quran/ayahs/${n}.json`, import.meta.url);
    a = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')).ayahs as { textCanonical: string }[]).map((x) => x.textCanonical) : [];
    arabicCache.set(n, a);
  }
  return a;
}
export const surah = (n: number) => SURAHS_114[n - 1];
const SAHEEH = 'Translation: Saheeh International. A translation conveys the meaning; it is not the Quran itself.';

export const h2 = (t: string) => `<h2 class="mt-8 text-xl font-bold">${esc(t)}</h2>`;
const AR = 'lang="ar" dir="rtl"';
export const link = (to: string, text: string, ar = false) => `<a href="${to}${ar ? (to.includes('?') ? '&amp;' : '?') + 'lang=ar' : ''}">${esc(text)}</a>`;
export const list = (items: string[]) => `<ul class="mt-2 space-y-1">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;
export const fold = (title: string, inner: string, open = false) => `<details${open ? ' open' : ''}><summary>${esc(title)}</summary>${inner}</details>`;
export const faqHtml = (qa: readonly Qa[], ar: boolean) => (qa.length ? `${h2(ar ? 'أسئلة وأجوبة' : 'Questions and answers')}${qa.map(([q, a]) => `<details><summary><h3>${esc(q)}</h3></summary><p>${esc(a)}</p></details>`).join('')}` : '');

/** Ayahs from..to of one surah: Arabic, and on the English pages the translation under it. */
function ayahs(n: number, from: number, to: number, ar: boolean): string {
  const text = arabic(n);
  const out: string[] = [];
  for (let i = from; i <= to; i += 1) {
    // Our files keep the Bismillah in ayah 1; as in the Mushaf it stands above the surah (in Al-Fatihah it is ayah 1 itself).
    const [bismillah, rest] = i === 1 && n !== 1 && n !== 9 ? [/^(?:\S+ ){4}/.exec(text[0] ?? '')?.[0] ?? '', text[0]?.replace(/^(?:\S+ ){4}/, '')] : ['', text[i - 1]];
    if (bismillah) out.push(`<p ${AR} class="q">${esc(bismillah.trim())}</p>`);
    if (rest) out.push(`<p ${AR} class="q">${esc(rest)} (${i})</p>`);
    if (!ar) out.push(`<p>${n}:${i} ${esc(english[n][i - 1][0])}</p>`);
  }
  return out.join('');
}

// ---------- surahs ----------
const range = (a: number, b: number) => (a === b ? `${a}` : `${a}–${b}`);
export function surahFacts(s: SurahSeed) {
  const rows = english[s.number];
  const juz: [number, number] = [juzOf(s.number, 1), juzOf(s.number, s.ayahs)];
  const pages: [number, number] = [rows[0][2], rows[rows.length - 1][2]];
  return { juz, pages };
}
export function surahFaq(s: SurahSeed, ar: boolean): Qa[] {
  const { juz, pages } = surahFacts(s);
  const makki = s.place === 'makkah';
  if (ar)
    return [
      [`كم عدد آيات سورة ${s.arabic}؟`, `عدد آيات سورة ${s.arabic} ${s.ayahs}، وهي السورة رقم ${s.number} في ترتيب المصحف.`],
      [`هل سورة ${s.arabic} مكية أم مدنية؟`, `سورة ${s.arabic} ${makki ? 'مكية' : 'مدنية'}.`],
      [`في أي جزء وأي صفحة تقع سورة ${s.arabic}؟`, `تقع في الجزء ${range(...juz)} وفي الصفحة ${range(...pages)} من مصحف المدينة (604 صفحات).`],
    ];
  return [
    [`How many ayahs are in Surah ${s.translit}?`, `Surah ${s.translit} has ${s.ayahs} ayahs (verses). It is surah number ${s.number} of the 114 surahs of the Quran.`],
    [`What does the name ${s.translit} mean?`, `The name of the surah (${s.arabic}) is translated here as “${s.english}”.`],
    [`Was Surah ${s.translit} revealed in Makkah or Madinah?`, `Surah ${s.translit} is ${makki ? 'a Makki surah: it was revealed in the Makkan period' : 'a Madani surah: it was revealed in the Madinan period'}.`],
    [`In which juz and on which page is Surah ${s.translit}?`, `It is in juz ${range(...juz)}, on page ${range(...pages)} of the 604-page Madinah mushaf.`],
    [`Can I listen to Surah ${s.translit} online and download it?`, `Yes. Press play on this page to listen to Surah ${s.translit} with the words lit as they are recited, choose from more than 160 reciters, or download the MP3. It is free and needs no account.`],
  ];
}
export function surahBody(s: SurahSeed, ar: boolean): string {
  const { juz, pages } = surahFacts(s);
  const juzLinks = Array.from({ length: juz[1] - juz[0] + 1 }, (_, i) => juz[0] + i);
  const near = [s.number - 1, s.number + 1].filter((n) => n >= 1 && n <= 114).map(surah);
  const popular = [1, 2, 18, 32, 36, 55, 56, 67, 78, 112].filter((n) => n !== s.number && !near.some((x) => x.number === n)).map(surah);
  const name = (x: SurahSeed) => (ar ? `سورة ${x.arabic}` : `Surah ${x.translit} (${x.arabic})`);
  const facts = ar
    ? [`رقم السورة: ${s.number}`, `عدد الآيات: ${s.ayahs}`, `النزول: ${s.place === 'makkah' ? 'مكية' : 'مدنية'}`, `الجزء: ${range(...juz)}`, `صفحات المصحف: ${range(...pages)}`]
    : [`Surah number: ${s.number} of 114`, `Ayahs: ${s.ayahs}`, `Revealed: ${s.place === 'makkah' ? 'Makkah' : 'Madinah'}`, `Juz: ${range(...juz)}`, `Mushaf page: ${range(...pages)} of 604`];
  return [
    list(facts.map(esc)),
    fold(ar ? `نص سورة ${s.arabic} كاملًا` : `Surah ${s.translit}: Arabic text and English translation (${s.ayahs} ayahs)`, ayahs(s.number, 1, s.ayahs, ar) + (ar ? '' : `<p><small>${SAHEEH}</small></p>`), s.ayahs <= 11),
    faqHtml(surahFaq(s, ar), ar),
    h2(ar ? 'تابع القراءة' : 'Continue reading'),
    list([...near, ...popular].map((x) => link(`/quran/${x.number}`, name(x), ar))),
    list([...juzLinks.map((j) => link(`/juz/${j}`, ar ? `الجزء ${j}` : `Juz ${j}`, ar)), link('/quran', ar ? 'كل السور' : 'All 114 surahs', ar), link('/reciters', ar ? 'كل القرّاء' : 'All reciters', ar)]),
  ].join('\n  ');
}

// ---------- juz ----------
export interface Passage { s: SurahSeed; from: number; to: number }
export function juzPassages(j: number): Passage[] {
  const [s0, a0] = JUZ_STARTS[j - 1];
  const [s1, a1] = JUZ_STARTS[j] ?? [115, 1];
  const out: Passage[] = [];
  for (let n = s0; n <= Math.min(s1, 114); n += 1) {
    const from = n === s0 ? a0 : 1;
    const to = n === s1 ? a1 - 1 : surah(n).ayahs;
    if (to >= from) out.push({ s: surah(n), from, to });
  }
  return out;
}
const juzWord = (j: number, ar: boolean) => (ar ? `الجزء ${j}${JUZ_NAMES[j] ? ` (${JUZ_NAMES[j][1]})` : ''}` : `Juz ${j}${JUZ_NAMES[j] ? ` (${JUZ_NAMES[j][0]})` : ''}`);
const juzSpan = (j: number, ar: boolean) => {
  const p = juzPassages(j);
  const [a, b] = [p[0], p[p.length - 1]];
  return ar ? `من سورة ${a.s.arabic} (${a.from}) إلى سورة ${b.s.arabic} (${b.to})` : `Surah ${a.s.translit} (${a.s.number}:${a.from}) to Surah ${b.s.translit} (${b.s.number}:${b.to})`;
};
export function juzFaq(j: number, ar: boolean): Qa[] {
  const p = juzPassages(j);
  const count = p.reduce((n, x) => n + x.to - x.from + 1, 0);
  const first = english[p[0].s.number][p[0].from - 1][2];
  return ar
    ? [
        [`من أين يبدأ الجزء ${j} وأين ينتهي؟`, `يمتد الجزء ${j} ${juzSpan(j, true)}.`],
        [`كم آية في الجزء ${j}؟`, `في الجزء ${j} ${count} آية بالعدّ الكوفي، ويبدأ من الصفحة ${first} في مصحف المدينة.`],
      ]
    : [
        [`Where does juz ${j} start and end?`, `Juz ${j} runs from ${juzSpan(j, false)}.`],
        [`How many ayahs are in juz ${j}?`, `Juz ${j} has ${count} ayahs in the Kufan count of the Hafs mushaf. It begins on page ${first} of the 604-page Madinah mushaf.`],
        [`Which surahs are in juz ${j}?`, `${p.map((x) => `${x.s.translit}${x.from === 1 && x.to === x.s.ayahs ? '' : ` (${x.from}–${x.to})`}`).join(', ')}.`],
      ];
}
export function juzBody(j: number, ar: boolean): string {
  const p = juzPassages(j);
  const at = (x: Passage) => `/quran/${x.s.number}${x.from > 1 ? `?ayah=${x.from}` : ''}`;
  return [
    `<p>${esc(ar ? `${juzWord(j, true)}: ${juzSpan(j, true)}. اقرأ النص العثماني الموثّق أو افتح السورة للاستماع إلى التلاوة.` : `${juzWord(j, false)} of the Quran runs from ${juzSpan(j, false)}. Read it here in Arabic with English translation, or open a surah to listen to the recitation with every word lit.`)}</p>`,
    h2(ar ? 'سور هذا الجزء' : `Surahs in juz ${j}`),
    list(p.map((x) => `${link(at(x), ar ? `سورة ${x.s.arabic}` : `Surah ${x.s.translit} (${x.s.arabic})`, ar)} · ${ar ? 'الآيات' : 'ayahs'} ${range(x.from, x.to)}`)),
    h2(ar ? 'النص' : 'Read'),
    p.map((x) => fold(ar ? `سورة ${x.s.arabic} (${range(x.from, x.to)})` : `Surah ${x.s.translit}, ayahs ${range(x.from, x.to)}`, ayahs(x.s.number, x.from, x.to, ar))).join(''),
    ar ? '' : `<p><small>${SAHEEH}</small></p>`,
    faqHtml(juzFaq(j, ar), ar),
    h2(ar ? 'أجزاء القرآن الثلاثون' : 'All 30 juz'),
    juzList(ar, j),
  ].join('\n  ');
}
export const juzList = (ar: boolean, skip = 0) => list(Array.from({ length: 30 }, (_, i) => i + 1).filter((j) => j !== skip).map((j) => `${link(`/juz/${j}`, juzWord(j, ar), ar)} · ${esc(juzSpan(j, ar))}`));

// ---------- collections ----------
interface QDua { title: string; titleAr: string; ref: string; ar: string[][]; en: string; tr: string; surah: string }
export const quranicDuas = read<QDua[]>('../src/data/quranic-duas.json');
interface Hisn { chapters: { id: number; en: string; ar: string; items: number[] }[]; items: { id: number; ar: string; tr: string; en: string; r: number; q?: { s: number; a: number; b?: number }[][] }[] }
const hisn = read<Hisn>('../src/data/hisn-muslim.json');
const names = read<{ number: number; arabic: string; transliteration: string; english: string; meaning: string }[]>('./data/names.json');
type HadithRow = [n: number, ar: string, en: string, chapter: number, grade: string];
const hadithFile = (f: string) => read<{ h: HadithRow[] }>(`../public/hadith/${f}.json`).h;

const verseUrl = (ref: string) => {
  const [s, a] = ref.split(/[:-]/);
  return `/quran/${s}?ayah=${a}`;
};
export const duasBody = () =>
  quranicDuas
    .map((d) => `<h3>${esc(d.title)}</h3><p ${AR} class="q">${esc(d.ar.map((l) => l.join(' ')).join(' '))}</p><p><i>${lines(d.tr)}</i></p><p>${lines(d.en)}</p><p>${link(verseUrl(d.ref), `Quran ${d.ref}, Surah ${d.surah}`)}</p>`)
    .join('\n  ') + `<p><small>${SAHEEH}</small></p>`;

/** Some chapters of Hisn al-Muslim. Where a dhikr is an ayah, the ayah is linked and not copied. */
export function hisnBody(ids: number[]): string {
  const item = new Map(hisn.items.map((i) => [i.id, i]));
  return ids
    .map((id) => hisn.chapters.find((c) => c.id === id)!)
    .map((c) =>
      fold(
        c.en,
        `<p ${AR}>${esc(c.ar)}</p><ol>${c.items
          .map((n) => item.get(n)!)
          .map((i) => {
            const refs = (i.q ?? []).flat();
            const words = refs.length
              ? `<p>${refs.map((r) => link(`/quran/${r.s}${r.a > 1 ? `?ayah=${r.a}` : ''}`, `Quran ${r.s}:${r.a}${r.b ? `–${r.b}` : ''}`)).join(', ')}</p>`
              : `<p ${AR} class="q">${esc(i.ar)}</p><p><i>${esc(i.tr)}</i></p>`;
            // The source prints whole surahs with link marks in their translation: the link above leads to them.
            const meaning = /\]\s*\(/.test(i.en) ? i.tr : i.en;
            return `<li>${words}<p>${esc(meaning)}${i.r > 1 ? ` (${i.r} times)` : ''}</p></li>`;
          })
          .join('')}</ol>`,
      ),
    )
    .join('') + '<p><small>Text and translation: Hisn al-Muslim (Fortress of the Muslim) by Sa‘id ibn Wahf al-Qahtani, from HisnMuslim.com.</small></p>';
}
export const hadithBody = (f: 'nawawi' | 'qudsi') =>
  hadithFile(f)
    .map(([n, ar, en]) => `<h3 id="hadith-${n}">Hadith ${n}</h3><p ${AR} class="q">${lines(ar)}</p><p>${lines(en)}</p>`)
    .join('\n  ');
export const hadithCount = (f: 'nawawi' | 'qudsi') => hadithFile(f).length;
export const namesBody = () => `<ol class="names">${names.map((n) => `<li><b ${AR}>${esc(n.arabic)}</b> <strong>${esc(n.transliteration)}</strong> — ${esc(n.english)}</li>`).join('')}</ol>`;
export const kursiBody = () => {
  // Each meaning covers one or more words of the ayah.
  const words = read<Record<string, [number, string][]>>('../../edge/data/quran/meanings/2.json')['255'];
  const tokens = arabic(2)[254].split(' ');
  if (words.reduce((n, w) => n + w[0], 0) !== tokens.length) throw new Error('[seo] Ayatul Kursi: the word meanings do not fit the words');
  let at = 0;
  const pairs = words.map(([n, meaning]) => `<li><b ${AR}>${esc(tokens.slice(at, (at += n)).join(' '))}</b> ${esc(meaning.replace(/[\s,-]+$/, ''))}</li>`);
  return `<p ${AR} class="q">${esc(arabic(2)[254])}</p>${h2('Translation of Ayatul Kursi')}<p>${esc(english[2][254][0])}</p>${h2('Meaning word by word')}<ol class="names">${pairs.join('')}</ol><p><small>${SAHEEH} Word meanings: GlobalQuran.</small></p>`;
};
/** Chapters of Hisn al-Muslim that people open the Dua Library for. */
export const duaChapters = () => list(hisn.chapters.map((c) => `${esc(c.en)} <span ${AR}>${esc(c.ar)}</span>`));

/** What a section really holds, for the pages whose content the app loads later. */
export function sectionExtra(route: string, ar: boolean): string {
  const s = (ns: number[]) => list(ns.map((n) => link(`/quran/${n}`, ar ? `سورة ${surah(n).arabic}` : `Surah ${surah(n).translit} (${surah(n).arabic}) — ${surah(n).english}`, ar)));
  switch (route) {
    case '/manzil':
      return `${h2(ar ? 'آيات المنزل كاملة' : 'Full Manzil: Arabic text and English translation')}<p>${esc(ar ? `${TOTAL_AYAHS} آية من ${MANZIL.length} سورة، بالترتيب.` : `${TOTAL_AYAHS} ayahs from ${MANZIL.length} surahs, in the order they are recited.`)}</p>${MANZIL.map((m) => {
        const where = m.ranges.map(([a, b]) => range(a, b)).join(ar ? '، ' : ', ');
        return `<h3>${link(`/quran/${m.surah}`, ar ? `سورة ${surah(m.surah).arabic} (${where})` : `Surah ${surah(m.surah).translit} ${where}`, ar)}</h3>${m.ranges.map(([a, b]) => ayahs(m.surah, a, b, ar)).join('')}`;
      }).join('')}${ar ? '' : `<p>${esc(SAHEEH)}</p>`}`;
    case '/juz':
      return h2(ar ? 'أجزاء القرآن الثلاثون' : 'All 30 juz of the Quran') + juzList(ar);
    case '/listen':
      return h2(ar ? 'سور يكثر الاستماع إليها' : 'Surahs people often listen to') + s([1, 2, 18, 19, 36, 55, 56, 67, 73, 78, 112]) + `<p>${link('/reciters', ar ? 'كل القرّاء' : 'All 160+ reciters', ar)} · ${link('/quran', ar ? 'كل السور' : 'All 114 surahs', ar)}</p>`;
    case '/kids/quran':
      return h2(ar ? 'سور قصيرة للأطفال' : 'Short surahs for children') + s([1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 103]);
    case '/duas':
      return ar ? '' : `${h2(`${quranicDuas.length} duas from the Quran`)}<p>${link('/quranic-duas', 'Read all of them with Arabic, transliteration and meaning')}</p>${list(quranicDuas.map((d) => `${esc(d.title)} (${link(verseUrl(d.ref), d.ref)})`))}${fold(`Hisn al-Muslim: ${hisn.chapters.length} chapters of duas in this library`, duaChapters())}`;
    case '/daily-adhkar':
      return ar ? '' : `${h2('The adhkar with Arabic, transliteration and meaning')}${hisnBody([27, 25, 28])}`;
    case '/hadith':
      return ar ? '' : `${h2('Short collections to read first')}${list([link('/40-hadith-nawawi', 'The 40 Hadith of an-Nawawi, in Arabic and English'), link('/40-hadith-qudsi', '40 Hadith Qudsi, in Arabic and English')])}`;
    case '/ummah':
      return ar ? '' : `${h2('The 99 Names of Allah')}<p>${link('/99-names-of-allah', 'All 99 Names with Arabic, transliteration and meaning')}</p>`;
    default:
      return '';
  }
}
