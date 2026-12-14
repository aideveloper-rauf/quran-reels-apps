/**
 * Hisn al-Muslim (Fortress of the Muslim, by Sa'id ibn Wahf al-Qahtani) from HisnMuslim.com:
 * 132 chapters, 267 adhkar with Arabic, transliteration, English, repeat count and audio.
 * The text is republished as given, with one exception: wherever a dhikr quotes the Quran
 * (marked ﴿…﴾ in the book), the verses are shown from our verified Quran text, never retyped.
 */
import { Fragment, useEffect, useState } from 'react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { splitBasmala } from '../home/MushafView.tsx';

/** One Quran passage: surah s, ayah a (to b), or words w[0]..w[1] of a single ayah. */
export interface QuranRef {
  s: number;
  a: number;
  b?: number;
  w?: [number, number];
}
export interface HisnItem {
  id: number;
  c: number;
  ar: string;
  tr: string;
  en: string;
  r: number;
  au: string;
  q?: QuranRef[][];
}
export interface HisnChapter {
  id: number;
  en: string;
  ar: string;
  au: string;
  items: number[];
}
export interface HisnData {
  source: string;
  chapters: HisnChapter[];
  items: HisnItem[];
}

export const HISN_CREDIT = 'Hisn al-Muslim (Fortress of the Muslim) by Sa‘id ibn Wahf al-Qahtani — text, translation and audio from HisnMuslim.com';
export const HISN_URL = 'https://www.hisnmuslim.com/';

/** Daily Adhkar sets → Hisn al-Muslim chapters. */
export const HISN_SETS: Record<string, number[]> = {
  morning: [27],
  evening: [27],
  after_prayer: [25],
  sleep: [28, 29, 30, 31, 1],
  travel: [95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105],
  home: [10, 11, 2, 3, 5, 69, 70, 47, 48, 81],
  dhikr: [130, 131, 129, 107, 84, 85],
  protection: [45, 128, 88, 125, 39, 40, 126, 122, 94],
};

let loading: Promise<HisnData> | null = null;
export function loadHisn(): Promise<HisnData> {
  loading ??= import('../../data/hisn-muslim.json').then((m) => m.default as unknown as HisnData);
  return loading;
}
export function useHisn() {
  const [data, setData] = useState<HisnData | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadHisn()
      .then((d) => alive && setData(d))
      .catch(() => alive && setError('The adhkar could not be loaded. Please try again.'));
    return () => {
      alive = false;
    };
  }, []);
  return { data, error };
}

/** The Arabic without the Quran passages, for short previews in lists. */
export const previewArabic = (ar: string) => ar.replace(/﴿\{\{q\d+\}\}﴾/g, '﴿…﴾');

const surahCache = new Map<number, Promise<QuranAyah[]>>();
function surahAyahs(n: number) {
  let p = surahCache.get(n);
  if (!p) {
    p = api.getSurahAyahs(n).then((r) => r.ayahs);
    surahCache.set(n, p);
    p.catch(() => surahCache.delete(n));
  }
  return p;
}

const arNum = (n: number) => n.toLocaleString('ar-EG');

/** Verified words for one reference, as [ayah number, text] pairs. */
async function resolve(ref: QuranRef): Promise<[number, string][]> {
  const ayahs = await surahAyahs(ref.s);
  const out: [number, string][] = [];
  for (let n = ref.a; n <= (ref.b ?? ref.a); n += 1) {
    const ayah = ayahs.find((x) => x.ayahNumber === n);
    if (!ayah) continue;
    let words = splitBasmala(ayah).rest;
    if (ref.w) words = (ayah.words ?? []).filter((w) => w.wordPosition >= ref.w![0] && w.wordPosition <= ref.w![1]);
    out.push([n, words.length ? words.map((w) => w.tokenCanonical).join(' ') : ayah.textCanonical]);
  }
  return out;
}

/** A Quran passage drawn from our verified text, with ayah numbers. */
function VerifiedPassage({ refs }: { refs: QuranRef[] }) {
  const [parts, setParts] = useState<{ ref: QuranRef; ayahs: [number, string][] }[] | null>(null);
  const [failed, setFailed] = useState(false);
  const key = JSON.stringify(refs);
  useEffect(() => {
    let alive = true;
    setParts(null);
    Promise.all(refs.map(async (ref) => ({ ref, ayahs: await resolve(ref) })))
      .then((p) => alive && setParts(p))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  if (failed) return <span className="text-base text-[#9FB0C2]">[{refs.map((r) => `${r.s}:${r.a}${r.b ? `–${r.b}` : ''}`).join(', ')}]</span>;
  if (!parts) return <span className="inline-block h-6 w-24 animate-pulse rounded bg-white/10 align-middle" aria-label="Loading the verses" />;
  return (
    <span className="text-[#FDE9B0]" title={`Quran ${refs.map((r) => `${r.s}:${r.a}${r.b ? `–${r.b}` : ''}`).join(', ')} — verified text`}>
      {parts.map(({ ref, ayahs }) =>
        ayahs.map(([n, text]) => (
          <Fragment key={`${ref.s}:${n}`}>
            {text}
            {!ref.w && (
              <span className="mx-1 inline-flex h-[1.35em] min-w-[1.35em] items-center justify-center rounded-full border border-[#D4AF6A]/70 px-1 align-middle text-[0.55em] text-[#F5D27A]" aria-label={`Ayah ${n}`}>
                {arNum(n)}
              </span>
            )}{' '}
          </Fragment>
        )),
      )}
    </span>
  );
}

/** The Arabic of a dhikr, with its Quran passages from the verified text. */
export function HisnArabic({ ar, q }: { ar: string; q?: QuranRef[][] }) {
  if (!q?.length) return <>{ar}</>;
  const parts = ar.split(/\{\{q(\d+)\}\}/);
  return (
    <>
      {parts.map((p, i) => (i % 2 === 1 ? <VerifiedPassage key={i} refs={q[Number(p)] ?? []} /> : <Fragment key={i}>{p}</Fragment>))}
    </>
  );
}
