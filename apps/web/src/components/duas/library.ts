/**
 * Dua Library content: duas from the Quran (verified text, Saheeh International meaning, Mishary Alafasy's
 * recitation) and the adhkar of Hisn al-Muslim, sorted into the page's categories.
 * The recordings are on our own server; the site keeps a copy for when that server cannot be reached.
 */
import { useEffect, useState } from 'react';
import { loadHisn, type HisnChapter, type QuranRef } from '../adhkar/hisn.tsx';

export const HISN_ID_BASE = 100000;
export const QURANIC_ID_BASE = 200000;
/** Duas added by admins (admin.quranstudio.org → Content Management → Duas). */
export const CUSTOM_ID_BASE = 300000;
const AUDIO = 'https://audio.quranstudio.org/duas';

export interface LibraryDua {
  id: number;
  /** Name in the address bar: q12 (Quran) or h80 (Hisn al-Muslim). */
  slug: string;
  category: string;
  cats: string[];
  title: string;
  titleAr: string;
  /** Position inside its Hisn chapter, where the chapter has several. */
  part?: [number, number];
  arabic: string;
  transliteration?: string;
  translation?: string;
  source?: string;
  reference?: string;
  repeat?: number;
  hisn?: boolean;
  /** Hisn al-Muslim: Quran passages inside the dhikr. */
  quran?: QuranRef[][];
  /** Quranic duas: words of each ayah, surah and ayah numbers, word timings ([0, word, startMs, endMs] in one flat list). */
  ayahs?: string[][];
  surah?: string;
  surahAr?: string;
  ref?: string;
  t?: number[];
  audio?: string;
  /** The same recording on this site. */
  audioCopy?: string;
}

interface QuranicDua {
  id: number;
  title: string;
  titleAr: string;
  themes: string[];
  ref: string;
  ar: string[][];
  en: string;
  tr: string;
  surah: string;
  surahAr: string;
  t: number[];
  ms?: number;
}

/** Hisn al-Muslim chapters by category. A chapter may belong to two; what is in none goes to "Others". */
const CHAPTERS: Record<string, number[]> = {
  daily: [27, 28, 29, 1, 6, 7, 2, 3, 4, 5, 69, 70, 71, 72, 73, 74, 77, 82, 84, 85, 61, 62, 63, 64, 65, 66, 67, 110],
  worship: [8, 9, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 32, 33, 42, 26, 68, 130, 131, 107, 115, 116, 117, 118, 119, 120, 121, 127],
  family: [10, 11, 47, 48, 79, 80, 81],
  health: [49, 50, 124, 34, 35, 83, 51, 52],
  protection: [45, 128, 125, 39, 36, 37, 38, 30, 31, 40, 88, 92, 94, 111, 122, 126],
  travel: [95, 96, 97, 99, 100, 101, 102, 103, 104, 105],
  forgiveness: [129, 44, 86],
  rizq: [41, 98, 76, 90, 91],
  guidance: [26, 43, 46, 106, 123],
};

function build(quranic: QuranicDua[], hisn: Awaited<ReturnType<typeof loadHisn>>): LibraryDua[] {
  const fromQuran = quranic.map((d): LibraryDua => ({
    id: QURANIC_ID_BASE + d.id,
    slug: `q${d.id}`,
    category: d.themes[0],
    cats: ['quranic', ...d.themes],
    title: d.title,
    titleAr: d.titleAr,
    arabic: d.ar.map((w) => w.join(' ')).join(' '),
    ayahs: d.ar,
    transliteration: d.tr,
    translation: d.en,
    source: `Quran ${d.ref}`,
    surah: d.surah,
    surahAr: d.surahAr,
    ref: d.ref,
    t: d.t,
    audio: d.ms ? `${AUDIO}/quran/${d.id}.mp3` : undefined,
    audioCopy: d.ms ? `/audio/duas/${d.id}.mp3` : undefined,
  }));
  const byId = new Map(hisn.items.map((i) => [i.id, i]));
  const catsOf = (c: HisnChapter) => {
    const cats = Object.keys(CHAPTERS).filter((k) => CHAPTERS[k].includes(c.id));
    return cats.length ? cats : ['others'];
  };
  const fromHisn = hisn.chapters.flatMap((c) =>
    c.items.flatMap((id, i): LibraryDua[] => {
      const it = byId.get(id);
      if (!it) return [];
      const cats = catsOf(c);
      return [
        {
          id: HISN_ID_BASE + it.id,
          slug: `h${it.id}`,
          category: cats[0],
          cats: [...cats, 'sunnah'],
          title: c.en,
          titleAr: c.ar,
          part: c.items.length > 1 ? [i + 1, c.items.length] : undefined,
          arabic: it.ar,
          transliteration: it.tr,
          translation: it.en,
          source: `Hisn al-Muslim ${it.id}`,
          repeat: it.r,
          quran: it.q,
          hisn: true,
          audio: `${AUDIO}/hisn/${it.id}.mp3`,
          audioCopy: it.au,
        },
      ];
    }),
  );
  return [...fromQuran, ...fromHisn];
}

let loading: Promise<LibraryDua[]> | null = null;
const loadQuranic = () => import('../../data/quranic-duas.json').then((m) => m.default as unknown as QuranicDua[]);

interface AddedDua { id: number; title: string; titleAr?: string; arabic: string; transliteration?: string; translation: string; source: string; category: string }
/** Duas added by admins; the library still works if they cannot be loaded. */
const loadAdded = (): Promise<LibraryDua[]> =>
  fetch('/api/v1/site-content')
    .then((r) => (r.ok ? (r.json() as Promise<{ duas?: AddedDua[] }>) : { duas: [] }))
    .then((d) =>
      (d.duas ?? []).map((a): LibraryDua => ({
        id: CUSTOM_ID_BASE + a.id,
        slug: `c${a.id}`,
        category: a.category,
        cats: [a.category],
        title: a.title,
        titleAr: a.titleAr || a.title,
        arabic: a.arabic,
        transliteration: a.transliteration || undefined,
        translation: a.translation,
        source: a.source,
      })),
    )
    .catch(() => []);

/** All duas, without React: also used by the site's search. */
export function loadDuaLibrary(): Promise<LibraryDua[]> {
  loading ??= Promise.all([loadQuranic(), loadHisn(), loadAdded()])
    .then(([q, h, added]) => [...build(q, h), ...added])
    .catch((e) => {
      loading = null;
      throw e;
    });
  return loading;
}

export function useDuaLibrary() {
  const [duas, setDuas] = useState<LibraryDua[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    loadDuaLibrary().then((d) => alive && setDuas(d)).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  return { duas, failed };
}

/** A short dua from the Quran, the same for everyone on the same day (home page and Dua Library). */
function ofTheDay<T>(list: T[], arabic: (d: T) => string): T {
  const short = list.filter((d) => arabic(d).length <= 110);
  const now = new Date();
  return short[Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000) % short.length];
}
export const duaOfTheDay = (library: LibraryDua[]) => ofTheDay(library.filter((d) => d.ayahs), (d) => d.arabic);

/** For the home page: only the short list of Quranic duas is loaded. */
export function useDuaOfTheDay() {
  const [dua, setDua] = useState<{ slug: string; title: string; titleAr: string; arabic: string } | null>(null);
  useEffect(() => {
    let alive = true;
    loadQuranic()
      .then((list) => {
        const text = (d: QuranicDua) => d.ar.map((w) => w.join(' ')).join(' ');
        const d = ofTheDay(list, text);
        if (alive) setDua({ slug: `q${d.id}`, title: d.title, titleAr: d.titleAr, arabic: text(d) });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return dua;
}

/** Languages of the meaning. The Quranic duas have all of them; Hisn al-Muslim is published in Arabic and English. */
export const MEANINGS: { code: string; label: string; by: string; rtl?: boolean }[] = [
  { code: 'en', label: 'English', by: 'Saheeh International' },
  { code: 'ar', label: 'العربية', by: 'التفسير الميسر', rtl: true },
  { code: 'ur', label: 'اردو', by: 'Fateh Muhammad Jalandhry', rtl: true },
  { code: 'id', label: 'Bahasa Indonesia', by: 'Bahasa Indonesia' },
  { code: 'tr', label: 'Türkçe', by: 'Diyanet İşleri' },
  { code: 'fr', label: 'Français', by: 'Muhammad Hamidullah' },
  { code: 'ta', label: 'தமிழ்', by: 'Jan Trust Foundation' },
  { code: 'si', label: 'සිංහල', by: 'Naseem Ismail' },
  { code: 'bn', label: 'বাংলা', by: 'Muhiuddin Khan' },
];
type Meanings = { part: number[] } & Record<string, Record<string, string>>;
let meaningsLoading: Promise<Meanings> | null = null;

/** The meaning of a dua in the chosen language; `whole` = it covers the whole verse, of which the dua is a part. */
export function useMeanings(lang: string) {
  const [all, setAll] = useState<Meanings | null>(null);
  useEffect(() => {
    if (lang === 'en' || lang === 'off') return;
    let alive = true;
    meaningsLoading ??= import('../../data/quranic-dua-meanings.json').then((m) => m.default as unknown as Meanings);
    meaningsLoading.then((m) => alive && setAll(m)).catch(() => {
      meaningsLoading = null;
    });
    return () => {
      alive = false;
    };
  }, [lang]);
  return (d: LibraryDua): { text: string; lang: string; by?: string; rtl?: boolean; whole?: boolean; englishOnly?: boolean } | null => {
    if (lang === 'off') return null;
    const m = MEANINGS.find((x) => x.code === lang) ?? MEANINGS[0];
    if (d.ayahs && m.code !== 'en') {
      const id = d.id - QURANIC_ID_BASE;
      const text = all?.[m.code]?.[id];
      return text ? { text, lang: m.code, by: m.by, rtl: m.rtl, whole: all!.part.includes(id) } : null;
    }
    // An Arabic reader needs no English under an Arabic dua.
    if (!d.translation || m.code === 'ar') return null;
    return { text: d.translation, lang: 'en', by: d.ayahs ? m.by : undefined, englishOnly: m.code !== 'en' };
  };
}
