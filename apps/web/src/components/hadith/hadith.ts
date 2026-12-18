/**
 * The Hadith Library's collections, seen as one kind of list: six books and Mishkat from HadithAPI, three small books
 * (public/hadith, from the public-domain hadith-api) and the hadith that HadeethEnc.com explains, by subject.
 */
import { fetchContent } from '../site/PageKit.tsx';

export type Two = [en: string, ar: string];
export interface Book {
  key: string;
  name: Two;
  by: Two;
  /** Year of the compiler's death, Hijri and CE. */
  died: [number, number];
  /** Its name in hadith-api (other translations) and in the search. */
  lib?: string;
  search?: string;
  file?: boolean;
  count: number;
}
export const BOOKS: Book[] = [
  { key: 'sahih-bukhari', name: ['Sahih al-Bukhari', 'صحيح البخاري'], by: ['Imam Muhammad ibn Ismaʿil al-Bukhari', 'الإمام محمد بن إسماعيل البخاري'], died: [256, 870], lib: 'bukhari', search: 'bukhari', count: 7276 },
  { key: 'sahih-muslim', name: ['Sahih Muslim', 'صحيح مسلم'], by: ['Imam Muslim ibn al-Hajjaj', 'الإمام مسلم بن الحجاج'], died: [261, 875], lib: 'muslim', search: 'muslim', count: 7564 },
  { key: 'abu-dawood', name: ['Sunan Abu Dawud', 'سنن أبي داود'], by: ['Imam Abu Dawud al-Sijistani', 'الإمام أبو داود السجستاني'], died: [275, 889], lib: 'abudawud', search: 'abudaud', count: 5274 },
  { key: 'al-tirmidhi', name: ["Jami' at-Tirmidhi", 'جامع الترمذي'], by: ['Imam Abu ʿIsa at-Tirmidhi', 'الإمام أبو عيسى الترمذي'], died: [279, 892], lib: 'tirmidhi', search: 'tirmizi', count: 3956 },
  { key: 'sunan-nasai', name: ["Sunan an-Nasa'i", 'سنن النسائي'], by: ["Imam Ahmad an-Nasa'i", 'الإمام أحمد النسائي'], died: [303, 915], lib: 'nasai', search: 'nesai', count: 5761 },
  { key: 'ibn-e-majah', name: ['Sunan Ibn Majah', 'سنن ابن ماجه'], by: ['Imam Ibn Majah al-Qazwini', 'الإمام ابن ماجه القزويني'], died: [273, 887], lib: 'ibnmajah', search: 'ibnmaja', count: 4341 },
  { key: 'malik', name: ["Muwatta' Malik", 'موطأ مالك'], by: ['Imam Malik ibn Anas', 'الإمام مالك بن أنس'], died: [179, 795], lib: 'malik', file: true, count: 1829 },
  { key: 'mishkat', name: ['Mishkat al-Masabih', 'مشكاة المصابيح'], by: ['Al-Khatib at-Tabrizi', 'الخطيب التبريزي'], died: [741, 1340], count: 6293 },
  { key: 'nawawi', name: ['40 Hadith an-Nawawi', 'الأربعون النووية'], by: ['Imam an-Nawawi', 'الإمام النووي'], died: [676, 1277], lib: 'nawawi', file: true, count: 42 },
  { key: 'qudsi', name: ['40 Hadith Qudsi', 'الأربعون القدسية'], by: ['a selection of hadith qudsi', 'مختارات من الأحاديث القدسية'], died: [0, 0], lib: 'qudsi', file: true, count: 40 },
];
export const bookOf = (key: string) => BOOKS.find((b) => b.key === key);

export interface Item {
  /** Collection key, or 'explained'. */
  book: string;
  number: string;
  ar: string;
  narrator?: string;
  en?: string;
  ur?: string;
  heading?: Two;
  grade?: string;
  chapter?: { no: string; name: Two };
  /** Its number at HadeethEnc, where the item itself comes from there. */
  explained?: number;
}
/** The source doubles some apostrophes. */
export const tidy = (s: string) => s.replace(/'{2,}/g, "'");
export const keyOf = (i: Item) => `${i.book}:${i.number}`;

// ---------- files ----------
const files = new Map<string, Promise<unknown>>();
function file<T>(name: string): Promise<T> {
  let p = files.get(name) as Promise<T> | undefined;
  if (!p) {
    p = fetch(`/hadith/${name}.json`).then((r) => {
      if (!r.ok) throw new Error('This collection could not be loaded.');
      return r.json() as Promise<T>;
    });
    files.set(name, p);
    p.catch(() => files.delete(name));
  }
  return p;
}
interface Small {
  s: Record<string, string>;
  h: [n: number, ar: string, en: string, section: number, grade: string][];
}
export interface Explained {
  c: [id: number, parent: number, en: string, ar: string][];
  h: [id: number, subjects: number[], en: string, ar: string, words: string][];
  /** Other wordings of some of them. */
  also: [id: number, words: string][];
}
export const loadExplained = () => file<Explained>('explained');

/** A subject with everything under it. */
export function under(x: Explained, subject: number) {
  const all = new Set([subject]);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [id, parent] of x.c) if (all.has(parent) && !all.has(id)) grew = Boolean(all.add(id));
  }
  return all;
}

// ---------- lists ----------
export interface Chapter {
  no: string;
  name: Two;
  count?: number;
}
export async function loadChapters(book: string): Promise<Chapter[]> {
  if (book === 'explained') {
    const x = await loadExplained();
    return x.c.filter((c) => !c[1]).map(([id, , en, ar]) => {
      const all = under(x, id);
      return { no: String(id), name: [en, ar] as Two, count: x.h.filter((h) => h[1].some((c) => all.has(c))).length };
    });
  }
  if (bookOf(book)?.file) {
    const x = await file<Small>(book);
    return Object.entries(x.s).map(([no, en]) => ({ no, name: [en, `الكتاب ${Number(no).toLocaleString('ar-EG')}`] as Two, count: x.h.filter((h) => String(h[3]) === no).length }));
  }
  const r = await fetchContent<{ chapterNumber: string; chapterEnglish: string; chapterArabic?: string }[]>(`/hadith/${book}/chapters`);
  return r.data.map((c) => ({ no: c.chapterNumber, name: [tidy(c.chapterEnglish), c.chapterArabic || c.chapterEnglish] }));
}

export interface Where {
  book: string;
  chapter: string;
  grade: string;
}
interface ApiHadith {
  hadithNumber: string;
  englishNarrator?: string;
  hadithEnglish?: string;
  hadithUrdu?: string;
  hadithArabic?: string;
  headingEnglish?: string | null;
  headingArabic?: string | null;
  status?: string;
  chapter?: { chapterNumber: string; chapterEnglish: string; chapterArabic?: string };
}
const PAGE = 10; // as the API gives them

/** The hadith at a place (from 0) of a list, and how many the list has. */
export async function loadAt({ book, chapter, grade }: Where, at: number): Promise<{ item: Item | null; total: number }> {
  if (book === 'explained') {
    const x = await loadExplained();
    const wanted = chapter ? under(x, Number(chapter)) : null;
    const list = wanted ? x.h.filter((h) => h[1].some((c) => wanted.has(c))) : x.h;
    const h = list[Math.min(at, list.length - 1)];
    if (!h) return { item: null, total: 0 };
    const r = await fetchContent<{ hadeeth_ar?: string; hadeeth: string }>(`/hadeethenc/${h[0]}?lang=${h[2] ? 'en' : 'ar'}`);
    const subject = x.c.find((c) => c[0] === (chapter ? Number(chapter) : h[1][0]));
    return { item: { book, number: String(h[0]), explained: h[0], ar: r.data.hadeeth_ar || r.data.hadeeth, heading: [h[2] || h[3], h[3]], chapter: subject && { no: String(subject[0]), name: [subject[2], subject[3]] } }, total: list.length };
  }
  if (bookOf(book)?.file) {
    const x = await file<Small>(book);
    const want = { Sahih: /sahih/i, Hasan: /hasan/i, 'Da`eef': /da.?.?if/i }[grade];
    const list = x.h.filter((h) => (!chapter || String(h[3]) === chapter) && (!want || want.test(h[4])));
    const h = list[Math.min(at, list.length - 1)];
    return { item: h ? { book, number: String(h[0]), ar: h[1], en: h[2], grade: h[4], chapter: x.s[h[3]] ? { no: String(h[3]), name: [x.s[h[3]], `الكتاب ${h[3].toLocaleString('ar-EG')}`] } : undefined } : null, total: list.length };
  }
  const qs = new URLSearchParams({ page: String(Math.floor(at / PAGE) + 1), ...(chapter ? { chapter } : {}), ...(grade ? { status: grade } : {}) });
  const r = await fetchContent<{ hadiths: ApiHadith[]; total: number }>(`/hadith/${book}?${qs}`);
  const h = r.data.hadiths[Math.min(at % PAGE, r.data.hadiths.length - 1)];
  return { item: h ? fromApi(book, h) : null, total: r.data.total };
}
function fromApi(book: string, h: ApiHadith): Item {
  return {
    book, number: h.hadithNumber, ar: h.hadithArabic ?? '', narrator: h.englishNarrator, en: h.hadithEnglish, ur: h.hadithUrdu, grade: h.status,
    heading: h.headingEnglish || h.headingArabic ? [h.headingEnglish || h.headingArabic!, h.headingArabic || h.headingEnglish!] : undefined,
    chapter: h.chapter && { no: h.chapter.chapterNumber, name: [tidy(h.chapter.chapterEnglish), h.chapter.chapterArabic || h.chapter.chapterEnglish] },
  };
}

/** One hadith by its number in a book ("123"), or null when the book has no such number. */
export async function loadNumber(book: string, number: string): Promise<Item | null> {
  const n = number.trim().toLowerCase();
  if (bookOf(book)?.file) {
    const x = await file<Small>(book);
    const h = x.h.find((h) => String(h[0]).toLowerCase() === n);
    return h ? { book, number: String(h[0]), ar: h[1], en: h[2], grade: h[4], chapter: x.s[h[3]] ? { no: String(h[3]), name: [x.s[h[3]], `الكتاب ${h[3].toLocaleString('ar-EG')}`] } : undefined } : null;
  }
  try {
    const r = await fetchContent<{ hadiths: ApiHadith[]; total: number }>(`/hadith/${book}?number=${encodeURIComponent(n)}`);
    const h = r.data.hadiths.find((x) => x.hadithNumber.toLowerCase() === n) ?? r.data.hadiths[0];
    return h ? fromApi(book, h) : null;
  } catch {
    return null;
  }
}

/** "bukhari 123", "muslim 45", "123": the book (by a word of its name) and the number. */
export function readNumber(text: string): { book: string | null; number: string } | null {
  const t = text.trim().toLowerCase().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const m = t.match(/^(.*?)[\s#:.,-]*(?:no\.?|number|رقم)?\s*([0-9]{1,5}[a-z]?)$/i);
  if (!m) return null;
  const words = m[1].replace(/sahih|sunan|jami|al-|an-|at-|imam|صحيح|سنن|جامع/g, '').trim();
  if (!words) return { book: null, number: m[2] };
  const book = BOOKS.find((b) => [b.key, b.lib, b.search, b.name[0].toLowerCase(), b.name[1]].some((n) => n && (n.includes(words) || words.includes(n.replace(/^(sahih|sunan|jami'?) (al-|an-|at-)?/, '')))));
  return book ? { book: book.key, number: m[2] } : null;
}

// ---------- finding the explanation of a hadith ----------
const wordsOf = (s: string) =>
  s
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064a')
    .replace(/\u0629/g, '\u0647')
    .replace(/[^\u0621-\u064a\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
/** What stands in nearly every hadith says nothing about which one it is. */
const COMMON = new Set(
  'قال قالت قالوا فقال فقالت يقول تقول رسول الله النبي لله والله صلي عليه وسلم رضي عنه عنها عنهما عنهم تعالي انه انها كان كانت سمعت سمع حدثنا حدثني اخبرنا اخبرني مرفوعا رواه يوم هذا هذه ذلك الذي التي ابن ابي ابو ابا بنت عبد علي الي حتي اذا الا ولا وما فلا'.split(' '),
);
const telling = (words: string[]) => words.filter((w) => !COMMON.has(w));
let known: { of: Explained; list: [number, string[]][] } | null = null;

/**
 * The explained hadith with the same wording, or null: nearly all of its telling words must stand in this hadith, in the
 * same order, and make up most of it, so that an explanation is never shown under a different hadith.
 */
export function findExplained(x: Explained, arabic: string): number | null {
  if (known?.of !== x) known = { of: x, list: [...x.h.map((h): [number, string] => [h[0], h[4]]), ...x.also].map(([id, words]) => [id, telling(words.split(' '))]) };
  const H = telling(wordsOf(arabic));
  const set = new Set(H);
  const pairs = new Set(H.slice(1).map((w, i) => `${H[i]} ${w}`));
  let best: [number, number] | null = null;
  for (const [id, M] of known.list) {
    if (M.length < 3) continue;
    const short = M.length < 6;
    let misses = Math.floor(M.length * (short ? 0 : 0.15));
    for (const w of M) if (!set.has(w) && --misses < 0) break;
    if (misses < 0) continue;
    let run = 0;
    for (let i = 1; i < M.length; i++) if (pairs.has(`${M[i - 1]} ${M[i]}`)) run++;
    const order = run / (M.length - 1);
    if (order < (short ? 1 : 0.72)) continue;
    // Before its first words stand the narrators; after them it must be most of what is said.
    const first = H.findIndex((w, i) => w === M[0] && H[i + 1] === M[1]);
    const part = Math.min(1, M.length / (H.length - Math.max(0, first)));
    if (part < 0.55) continue;
    const score = order + part;
    if (!best || score > best[1]) best = [id, score];
  }
  return best && best[0];
}
