/** Small hooks over what is kept on this device and the lists the app screens share. */
import { useCallback, useEffect, useState } from 'react';
import type { DiscoverEdition, DiscoverReciter, QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { listenStorage, type Bookmark, type ListenPrefs, type Playlist } from '../listen/listenData.ts';
import { TONE_KEY, TONES, type Tone } from './tone.ts';
import { useSay } from './ui.tsx';

export function usePrefs() {
  const [prefs, set] = useState<ListenPrefs>(() => listenStorage.prefs());
  const setPrefs = useCallback((p: Partial<ListenPrefs>) => {
    const next = { ...listenStorage.prefs(), ...p };
    listenStorage.savePrefs(next);
    set(next);
  }, []);
  return [prefs, setPrefs] as const;
}
export function useBookmarks() {
  const [list, set] = useState<Bookmark[]>(() => listenStorage.bookmarks());
  const save = useCallback((b: Bookmark[]) => {
    listenStorage.saveBookmarks(b);
    set(b);
  }, []);
  return [list, save] as const;
}
export function usePlaylists() {
  const [list, set] = useState<Playlist[]>(() => listenStorage.playlists());
  const save = useCallback((p: Playlist[]) => {
    listenStorage.savePlaylists(p);
    set(p);
  }, []);
  return [list, save] as const;
}

/** The reciters of Hafs, whom every player here can follow; `all` adds the other narrations, which play on the Qira'at page. */
export function useReciters(all = false) {
  const [list, setList] = useState<DiscoverReciter[]>([]);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.discover
      .reciters()
      .then((r) => setList(r.reciters.filter((x) => x.isQuranRecitation || (all && x.language === 'ar' && x.wholeSurahAudio))))
      .catch(() => setFailed(true));
  }, [all]);
  return { reciters: list, failed };
}
export function useEditions(type: 'translation' | 'tafsir') {
  const [list, setList] = useState<DiscoverEdition[]>([]);
  useEffect(() => {
    api.discover
      .editions({ format: 'text', type })
      .then((r) => setList(r.editions))
      .catch(() => undefined);
  }, [type]);
  return list;
}

/** English name of an edition; some lists give only the Arabic one. */
export const editionName = (e: DiscoverEdition | undefined, ar = false) => (!e ? '…' : ar || e.language === 'ar' ? e.name : /mukhtasar/.test(e.identifier) && /[ء-ي]/.test(e.englishName) ? 'Al-Mukhtasar' : e.englishName);

/** "1 note", "3 notes". */
export const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A reciter in an address: alafasy for ar.alafasy.hafs. */
export const slugOf = (id: string) => id.replace(/^ar\./, '').replace(/\.hafs$/, '');

export function useNames(surahs: QuranSurah[], reciters: DiscoverReciter[] = []) {
  const { ar } = useSay();
  return {
    surah: (n: number) => (ar ? surahs[n - 1]?.nameArabic : surahs[n - 1]?.nameTransliteration) ?? String(n),
    reciter: (id: string) => {
      const r = reciters.find((x) => x.identifier === id);
      return r ? (ar ? r.name : r.englishName) : (id.split('.')[1] ?? id);
    },
  };
}

/** Hours and minutes, short. */
export function spent(seconds: number, ar: boolean) {
  const m = Math.floor(seconds / 60);
  const h = Math.floor(m / 60);
  return ar ? (h ? `${h} س ${m % 60} د` : `${m} د`) : h ? `${h}h ${m % 60}m` : `${m}m`;
}

/* ---------- a copy in a file ---------- */

/** Only what the listener made or chose; never the session or any key. */
const KEPT = ['qlr.prefs.v1', 'qlr.bookmarks.v1', 'qlr.playlists.v1', 'qlr.progress.v1', 'qs.activity.v1', 'qs.notes.v1', 'qs.reciters.fav', 'qs.photo.v1', 'qs.goal.v1', 'qs.hifz.v1', 'qs.goals.v1', 'qs.reminders.v1', 'qs.courses.v1', 'qs.practice.v1', 'qs.quiz.log', 'qs.qiraat.progress', 'qs.kids.child', 'qs.kids.others', 'qs.duas.favourites', 'qs.adhkar.done', 'qs.worship.v1', 'qs.events.mine', TONE_KEY];
const LISTS = ['qlr.bookmarks.v1', 'qlr.playlists.v1', 'qs.notes.v1', 'qs.reciters.fav', 'qs.quiz.log', 'qs.kids.others', 'qs.duas.favourites', 'qs.events.mine'];
export function exportBackup(): string {
  const data: Record<string, unknown> = {};
  for (const k of KEPT) {
    const v = localStorage.getItem(k);
    if (v) data[k] = JSON.parse(v);
  }
  return JSON.stringify({ app: 'quran-studio', version: 1, savedAt: new Date().toISOString(), data });
}
/** Puts a saved copy back; false when the file is not ours. */
export function importBackup(text: string): boolean {
  try {
    const file = JSON.parse(text) as { app?: string; data?: Record<string, unknown> };
    if (file.app !== 'quran-studio' || !file.data || typeof file.data !== 'object') return false;
    const ok = Object.entries(file.data).filter(([k, v]) => {
      if (!KEPT.includes(k) || v === null || v === undefined) return false;
      if (LISTS.includes(k)) return Array.isArray(v);
      if (k === 'qs.photo.v1') return typeof v === 'string' && v.startsWith('data:image/');
      if (k === TONE_KEY) return TONES.includes(v as Tone);
      return typeof v === 'object' && !Array.isArray(v);
    });
    for (const [k, v] of ok) localStorage.setItem(k, JSON.stringify(v));
    return ok.length > 0;
  } catch {
    return false;
  }
}

export function saveFile(name: string, text: string, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

/** The phone's own share sheet, or the link copied. True: copied. */
export async function shareLink(title: string, url: string): Promise<boolean> {
  if (navigator.share) {
    await navigator.share({ title, url }).catch(() => undefined);
    return false;
  }
  await navigator.clipboard.writeText(url);
  return true;
}
