/** Word by word data: meanings of a surah's words, and a word's root and grammar. */
import { useEffect, useState } from 'react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { splitBasmala } from '../home/MushafView.tsx';
import type { Two } from './ui.tsx';

export interface WordInfo {
  location: string;
  text: string;
  root: string | null;
  kind: Two | null;
  features: Two[];
  pattern: string | null;
  audio: string;
}
export interface RootInfo {
  root: string;
  total: number;
  surahs: number;
  forms: Array<{ text: string; location: string }>;
  places: string[];
}
const cache = new Map<string, Promise<unknown>>();
function get<T>(path: string): Promise<T> {
  let p = cache.get(path);
  if (!p) {
    p = fetch(`/api/v1/quran/${path}`).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))));
    p.catch(() => cache.delete(path));
    cache.set(path, p);
  }
  return p as Promise<T>;
}
function useGet<T>(path: string | null) {
  const [state, setState] = useState<{ path: string | null; data: T | null; failed: boolean }>({ path: null, data: null, failed: false });
  useEffect(() => {
    if (!path) return;
    let alive = true;
    get<T>(path)
      .then((data) => alive && setState({ path, data, failed: false }))
      .catch(() => alive && setState({ path, data: null, failed: true }));
    return () => {
      alive = false;
    };
  }, [path]);
  return state.path === path ? state : { path, data: null, failed: false };
}

export type Meanings = Record<string, Array<[count: number, text: string]>>;
export const useMeanings = (surah: number) => useGet<Meanings>(`meanings/${surah}`).data;

const letters = (s: string) => s.normalize('NFD').replace(/[^ء-ي]/g, '').replace(/[اأإآىويءئؤـ]/g, '');
/** The word's analysis, only when the source's word has the letters of ours. */
export function useWordInfo(surah: number, ayah: number, position: number, text: string | undefined) {
  const r = useGet<WordInfo>(text ? `word/${surah}:${ayah}:${position}` : null);
  const differs = Boolean(r.data && text && letters(r.data.text) !== letters(text));
  return { info: differs ? null : r.data, failed: r.failed || differs };
}
export const useRootInfo = (root: string | null | undefined) => useGet<RootInfo>(root ? `root/${encodeURIComponent(root)}` : null);

export interface WordGroup {
  words: QuranAyah['words'];
  meaning: string | null;
  /** Place of the first word in the ayah, from 1, without the opening Bismillah. */
  position: number;
}
/** The words of an ayah, those that are explained together kept together. */
export function groupsOf(ayah: QuranAyah, meanings: Meanings | null): WordGroup[] {
  const words = splitBasmala(ayah).rest;
  const m = meanings?.[ayah.ayahNumber];
  if (!m || m.reduce((n, [c]) => n + c, 0) !== words.length) return words.map((w, i) => ({ words: [w], meaning: null, position: i + 1 }));
  let i = 0;
  return m.map(([count, meaning]) => {
    const g = { words: words.slice(i, i + count), meaning, position: i + 1 };
    i += count;
    return g;
  });
}

/** Latin letters for root letters, as in common Arabic-English dictionaries. */
const LATIN: Record<string, string> = { ء: 'ʾ', أ: 'ʾ', ا: 'A', ب: 'B', ت: 'T', ث: 'Th', ج: 'J', ح: 'Ḥ', خ: 'Kh', د: 'D', ذ: 'Dh', ر: 'R', ز: 'Z', س: 'S', ش: 'Sh', ص: 'Ṣ', ض: 'Ḍ', ط: 'Ṭ', ظ: 'Ẓ', ع: 'ʿ', غ: 'Gh', ف: 'F', ق: 'Q', ك: 'K', ل: 'L', م: 'M', ن: 'N', ه: 'H', و: 'W', ي: 'Y' };
export const latinRoot = (root: string) => [...root].map((c) => LATIN[c] ?? c).join('-');

let voice: HTMLAudioElement | null = null;
/** Says one word. */
export function sayWord(url: string) {
  voice?.pause();
  voice = new Audio(url);
  void voice.play().catch(() => undefined);
}
