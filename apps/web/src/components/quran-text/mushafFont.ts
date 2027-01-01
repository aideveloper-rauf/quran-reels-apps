/**
 * The Madinah Mushaf typeface (King Fahd Complex, 1421H print). It has one font for each page of the mushaf and one drawing
 * for each word, so a word is shown by its place in the Quran, not by its letters. /qcf/w/<surah>.json says which drawing is
 * which word of our verified text (made and compared by apps/edge/scripts/mushaf-font.mjs). Until a page's font has
 * arrived, or without a connection, the same word stands there in the text font.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react';

export interface Glyph {
  page: number;
  family: string;
  g: string;
}
/** The first word id of each surah in our text. */
const FIRST = [133,162,6283,9768,13519,16327,19381,22705,23943,26441,28278,30199,31980,32838,33672,34331,36179,37739,39322,40287,41626,42799,44077,45131,46451,47348,48670,49825,51259,52239,53060,53610,53986,55277,56164,56943,57672,58537,59274,60450,61673,62471,63335,64169,64519,65011,65658,66201,66765,67116,67493,67857,68173,68537,68883,69238,69621,70199,70675,71124,71476,71701,71880,72064,72309,72600,72853,73190,73494,73756,73977,74207,74496,74699,74958,75126,75373,75558,75735,75918,76055,76163,76247,76420,76531,76644,76709,76785,76881,77022,77108,77166,77241,77285,77316,77354,77430,77464,77562,77602,77646,77686,77718,77736,77773,77800,77821,77850,77864,77894,77917,77944,77963,77990];
const surahOf = (word: number) => {
  let s = FIRST.length;
  while (s > 1 && FIRST[s - 1] > word) s -= 1;
  return s;
};

const words = new Map<number, Glyph>();
const ayahs = new Map<string, { words: Glyph; end: Glyph }>();
const surahs = new Set<number>();
const pages = new Map<number, 'loading' | 'ready'>();
let on = false;
const listeners = new Set<() => void>();
const tell = () => {
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/**
 * The first words of a visit stay unseen (index.css, .q-wait) until their fonts are there, so the lines do not jump as each
 * font arrives. Never longer than 1.5 seconds: after that the text font shows, as it does on a slow or lost connection.
 */
let waiting = true;
let pending = 0;
let limit = 0;
function show() {
  waiting = false;
  window.clearTimeout(limit);
  document.documentElement.classList.remove('q-wait');
}
function begin() {
  pending += 1;
  if (waiting && !limit) limit = window.setTimeout(show, 1500);
}
/** After the list of words the browser needs a moment to say which pages are near the screen. */
function done(wait = 0) {
  pending -= 1;
  if (waiting) window.setTimeout(() => pending === 0 && show(), wait);
}

export function setMushafFont(use: boolean) {
  if (on === use) return;
  on = use;
  document.documentElement.classList.toggle('q-wait', use && waiting);
  tell();
}

const family = (page: number) => `QCF2-${page}`;
type Row = [page: number, firstWord: number, ...glyphs: string[]];

/** A file that did not come is asked for again, a little later each time. */
const tries = new Map<string, number>();
function again(key: string, load: () => void) {
  const n = (tries.get(key) ?? 0) + 1;
  tries.set(key, n);
  if (n < 8) window.setTimeout(load, Math.min(60_000, 1500 * 2 ** n));
}

function loadSurah(s: number) {
  if (surahs.has(s) || s < 1 || s > 114) return;
  surahs.add(s);
  begin();
  fetch(`/qcf/w/${s}.json`)
    .then((r) => (r.ok ? (r.json() as Promise<Row[]>) : Promise.reject(new Error(String(r.status)))))
    .then((rows) => {
      // The Bismillah that opens a surah is drawn like 1:1.
      if (s !== 1 && s !== 9) ['ﱁ', 'ﱂ', 'ﱃ', 'ﱄ'].forEach((g, i) => words.set(FIRST[s - 1] + i, { page: 1, family: family(1), g }));
      rows.forEach(([page, first, ...all], i) => {
        const f = { page, family: family(page) };
        const end = all.pop()!;
        // In four ayahs two words are one drawing (إِلْ يَاسِينَ): each of them alone stays text, or one would be shown empty.
        all.forEach((g, k) => g && all[k + 1] !== '' && words.set(first + k, { ...f, g }));
        ayahs.set(`${s}:${i + 1}`, { words: { ...f, g: all.filter(Boolean).join(' ') }, end: { ...f, g: end } });
      });
      tell();
    })
    .catch(() => {
      surahs.delete(s);
      again(`w${s}`, () => loadSurah(s));
    })
    .finally(() => done(150));
}

function loadPage(page: number) {
  if (pages.has(page) || typeof FontFace === 'undefined') return;
  pages.set(page, 'loading');
  begin();
  // The line metrics of the text font: a line does not grow or move when the drawing takes the place of the text.
  const font = new FontFace(family(page), `url(/qcf/p${page}.woff2)`, { ascentOverride: '136%', descentOverride: '73%', lineGapOverride: '0%' });
  font
    .load()
    .then(() => {
      document.fonts.add(font);
      pages.set(page, 'ready');
      tell();
    })
    .catch(() => {
      pages.delete(page);
      again(`p${page}`, () => loadPage(page));
    })
    .finally(() => done());
}

// A long surah has up to 48 pages: only those near the screen are fetched.
const watched = new WeakMap<Element, number>();
let eye: IntersectionObserver | null = null;
function watch(el: Element, page: number) {
  if (typeof IntersectionObserver === 'undefined') return loadPage(page), () => undefined;
  eye ??= new IntersectionObserver(
    (seen) => {
      for (const e of seen) if (e.isIntersecting) loadPage(watched.get(e.target)!);
    },
    { rootMargin: '900px 0px' },
  );
  watched.set(el, page);
  eye.observe(el);
  return () => eye!.unobserve(el);
}

/** `always`: also while the reader uses another font (the sample in the list of fonts). */
function useGlyph(surah: number, find: () => Glyph | undefined, always = false) {
  const ref = useRef<HTMLSpanElement>(null);
  const glyph = useSyncExternalStore(subscribe, () => (on || always ? find() : undefined), () => undefined);
  const ready = useSyncExternalStore(subscribe, () => Boolean(glyph) && pages.get(glyph!.page) === 'ready', () => false);
  const use = useSyncExternalStore(subscribe, () => on || always, () => false);
  useEffect(() => {
    if (use) loadSurah(surah);
  }, [use, surah]);
  useEffect(() => {
    if (glyph && !ready && ref.current) return watch(ref.current, glyph.page);
  }, [glyph, ready]);
  return { ref, glyph: ready ? glyph : undefined };
}
export const useWordGlyph = (id: number) => useGlyph(surahOf(id), () => words.get(id));
export const useAyahGlyphs = (surah: number, ayah: number, part: 'words' | 'end', always = false) => useGlyph(surah, () => ayahs.get(`${surah}:${ayah}`)?.[part], always);

/** The drawing of a word when it is on the screen now. */
export const glyphNow = (id: number) => {
  const g = on ? words.get(id) : undefined;
  return g && pages.get(g.page) === 'ready' ? g : undefined;
};
