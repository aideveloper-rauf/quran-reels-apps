/**
 * What the listener has read and heard, kept on this device only: seconds per day, sessions for the history, and which
 * ayahs of each surah. Every number on the progress, history and profile screens is counted from here.
 */
import { useMemo } from 'react';
import { useLocalState } from '../site/PageKit.tsx';

export type Kind = 'r' | 'l';
export interface Session {
  k: Kind;
  s: number;
  from: number;
  to: number;
  /** Start and last moment, ms. */
  at: number;
  end: number;
  reciter?: string;
}
type Ranges = Array<[number, number]>;
export interface Activity {
  days: Record<string, { r: number; l: number }>;
  sessions: Session[];
  /** Ayahs read, and ayahs heard, per surah. */
  r: Record<string, Ranges>;
  l: Record<string, Ranges>;
}
export const ACTIVITY_KEY = 'qs.activity.v1';
const EMPTY: Activity = { days: {}, sessions: [], r: {}, l: {} };
export const TOTAL_AYAHS = 6236;

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const load = (): Activity => {
  try {
    return { ...EMPTY, ...(JSON.parse(localStorage.getItem(ACTIVITY_KEY) ?? '{}') as Partial<Activity>) };
  } catch {
    return EMPTY;
  }
};
const save = (a: Activity) => {
  try {
    localStorage.setItem(ACTIVITY_KEY, JSON.stringify(a));
  } catch {
    /* storage full or blocked */
  }
  window.dispatchEvent(new CustomEvent('qs-local', { detail: ACTIVITY_KEY }));
};

export function addRange(list: Ranges, from: number, to: number): Ranges {
  const out: Ranges = [];
  for (const [a, b] of [...list, [from, to] as [number, number]].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a <= last[1] + 1) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}
export const size = (list: Ranges | undefined) => (list ?? []).reduce((n, [a, b]) => n + b - a + 1, 0);

/** Adds seconds of reading or listening, and the ayahs when they were completed. */
export function track(kind: Kind, surah: number, from: number, to: number, seconds: number, opts: { done?: boolean; reciter?: string } = {}) {
  const a = load();
  const now = Date.now();
  const key = dayKey();
  const day = a.days[key] ?? { r: 0, l: 0 };
  const days = { ...a.days, [key]: { ...day, [kind]: Math.round((day[kind] + seconds) * 10) / 10 } };
  const last = a.sessions[0];
  const same = last && last.k === kind && last.s === surah && now - last.end < 20 * 60_000;
  const session: Session = same ? { ...last, from: Math.min(last.from, from), to: Math.max(last.to, to), end: now } : { k: kind, s: surah, from, to, at: now - seconds * 1000, end: now, ...(opts.reciter ? { reciter: opts.reciter } : {}) };
  save({
    ...a,
    days,
    sessions: [session, ...(same ? a.sessions.slice(1) : a.sessions)].slice(0, 300),
    ...(opts.done ? { [kind]: { ...a[kind], [surah]: addRange(a[kind][surah] ?? [], from, to) } } : {}),
  });
}

export function useActivity() {
  return useLocalState<Activity>(ACTIVITY_KEY, EMPTY);
}

export interface Stats {
  ayahsRead: number;
  ayahsHeard: number;
  /** Read or heard. */
  ayahs: number;
  percent: number;
  surahsRead: number;
  surahsHeard: number;
  juzDone: number;
  listenSeconds: number;
  readSeconds: number;
  streak: number;
}
export function useStats(ayahCounts: number[], quarters: number[][]): Stats {
  const [a] = useActivity();
  return useMemo(() => statsOf(a, ayahCounts, quarters), [a, ayahCounts, quarters]);
}
export function statsOf(a: Activity, counts: number[], quarters: number[][]): Stats {
  const both = new Map<number, Ranges>();
  for (let s = 1; s <= 114; s += 1) {
    let list: Ranges = [];
    for (const [x, y] of [...(a.r[s] ?? []), ...(a.l[s] ?? [])]) list = addRange(list, x, y);
    both.set(s, list);
  }
  const whole = (list: Ranges | undefined, s: number) => counts[s - 1] > 0 && size(list) >= counts[s - 1];
  const covers = (s: number, from: number, to: number) => from > to || (both.get(s) ?? []).some(([x, y]) => x <= from && y >= to);
  let juzDone = 0;
  if (counts.length === 114)
    for (let j = 0; j < 30; j += 1) {
      const [s1, a1] = quarters[j * 8];
      const [s2, a2] = j < 29 ? quarters[(j + 1) * 8] : [115, 1];
      let ok = true;
      for (let s = s1; s <= Math.min(114, s2) && ok; s += 1) ok = covers(s, s === s1 ? a1 : 1, s === s2 ? a2 - 1 : counts[s - 1]);
      if (ok) juzDone += 1;
    }
  const total = (k: Kind) => Object.values(a.days).reduce((n, d) => n + d[k], 0);
  let streak = 0;
  const d = new Date();
  const active = (x: Date) => {
    const v = a.days[dayKey(x)];
    return Boolean(v && v.r + v.l >= 30);
  };
  if (!active(d)) d.setDate(d.getDate() - 1); // today is not over yet
  while (active(d)) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  const ayahs = [...both.values()].reduce((n, l) => n + size(l), 0);
  return {
    ayahsRead: Object.values(a.r).reduce((n, l) => n + size(l), 0),
    ayahsHeard: Object.values(a.l).reduce((n, l) => n + size(l), 0),
    ayahs,
    percent: Math.min(100, (ayahs / TOTAL_AYAHS) * 100),
    surahsRead: counts.filter((_, i) => whole(a.r[i + 1], i + 1)).length,
    surahsHeard: counts.filter((_, i) => whole(a.l[i + 1], i + 1)).length,
    juzDone,
    listenSeconds: total('l'),
    readSeconds: total('r'),
    streak,
  };
}

/* ---------- other things kept on this device ---------- */

export interface Note {
  id: string;
  surah: number;
  ayah: number;
  text: string;
  at: number;
}
export const useNotes = () => useLocalState<Note[]>('qs.notes.v1', []);
export const useFavouriteReciters = () => useLocalState<string[]>('qs.reciters.fav', []);
/** A small square picture the person chose, as a data address; null: our logo. */
export const usePhoto = () => useLocalState<string | null>('qs.photo.v1', null);
/** Finish the Quran within this many months, from this day. */
export const useGoal = () => useLocalState<{ months: number; from: string } | null>('qs.goal.v1', null);
export interface Hifz {
  /** Ayahs known by heart, per surah. */
  known: Record<string, Ranges>;
  /** When each surah was last revised, ms. */
  revised: Record<string, number>;
  perDay: number;
  surah: number;
  years: number;
  today: { day: string; count: number };
  test: { right: number; asked: number };
}
export const HIFZ: Hifz = { known: {}, revised: {}, perDay: 5, surah: 114, years: 3, today: { day: '', count: 0 }, test: { right: 0, asked: 0 } };
export const useHifz = () => useLocalState<Hifz>('qs.hifz.v1', HIFZ);
