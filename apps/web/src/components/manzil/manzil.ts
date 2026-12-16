/**
 * The Manzil: ayahs from 14 surahs, in the order compiled in the family of Shaykh Muhammad Zakariyya al-Kandhlawi.
 * Its recitation is played from the whole-surah recordings, passage after passage, with their ayah and word timings.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { DiscoverAyahTimings } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { useClockValue, useListenPlayer } from '../listen/useListenPlayer.ts';
import type { ListenPrefs } from '../listen/listenData.ts';

export interface ManzilSurah {
  surah: number;
  ranges: [from: number, to: number][];
}
export const MANZIL: ManzilSurah[] = [
  { surah: 1, ranges: [[1, 7]] },
  { surah: 2, ranges: [[1, 5], [163, 163], [255, 257], [284, 286]] },
  { surah: 3, ranges: [[18, 18], [26, 27]] },
  { surah: 7, ranges: [[54, 56]] },
  { surah: 17, ranges: [[110, 111]] },
  { surah: 23, ranges: [[115, 118]] },
  { surah: 37, ranges: [[1, 11]] },
  { surah: 55, ranges: [[33, 40]] },
  { surah: 59, ranges: [[21, 24]] },
  { surah: 72, ranges: [[1, 4]] },
  { surah: 109, ranges: [[1, 6]] },
  { surah: 112, ranges: [[1, 4]] },
  { surah: 113, ranges: [[1, 5]] },
  { surah: 114, ranges: [[1, 6]] },
];
export const ayahCount = (m: ManzilSurah) => m.ranges.reduce((n, [a, b]) => n + b - a + 1, 0);
export const TOTAL_AYAHS = MANZIL.reduce((n, m) => n + ayahCount(m), 0);
export const rangesText = (m: ManzilSurah, digits: (n: number) => string, comma: string) =>
  m.ranges.map(([a, b]) => (a === b ? digits(a) : `${digits(a)} – ${digits(b)}`)).join(comma);

interface Part {
  start: number;
  end: number;
}
/** Where each passage lies in the recording, in seconds. One that opens the surah includes the Bismillah. */
function partsOf(m: ManzilSurah, t: DiscoverAyahTimings): Part[] | null {
  const at = new Map(t.ayahs.map((a) => [a.ayah, a]));
  const parts = m.ranges.map(([from, to]) => ({ start: from === 1 ? 0 : (at.get(from)?.startMs ?? NaN) / 1000, end: (at.get(to)?.endMs ?? NaN) / 1000 }));
  return parts.every((p) => p.end > p.start) ? parts : null;
}

interface Options {
  /** Index in MANZIL of the surah on the page. */
  index: number;
  reciter: string;
  volume: number;
  prefs: ListenPrefs;
  /** The surah's last passage was recited to its end; returns the next surah to recite, or null to stop. */
  onDone: (index: number) => number | null;
  onSelect: (index: number) => void;
}

export function useManzilPlayer({ index, reciter, volume, prefs, onDone, onSelect }: Options) {
  const m = MANZIL[index];
  const [timings, setTimings] = useState<{ key: string; data: DiscoverAyahTimings | null } | null>(null);
  const key = `${reciter}:${m.surah}`;
  useEffect(() => {
    let alive = true;
    api.discover
      .timings(reciter, m.surah)
      .then((data) => alive && setTimings({ key, data }))
      .catch(() => alive && setTimings({ key, data: null }));
    return () => {
      alive = false;
    };
  }, [key, reciter, m.surah]);

  // Playing through is decided here, so the shared player's own repeat and memorization stay off.
  const own = useMemo<ListenPrefs>(() => ({ ...prefs, reciter, volume, speed: 1, repeat: 'none', memorize: false }), [prefs, reciter, volume]);
  const finish = useRef<() => void>(() => undefined);
  const step = useRef<(by: 1 | -1) => void>(() => undefined);
  const player = useListenPlayer({ prefs: own, onSurahEnd: () => finish.current(), onNextTrack: () => step.current(1), onPrevTrack: () => step.current(-1) });
  const loaded = player.surah === m.surah && player.reciter === reciter && player.audioUrl !== null;

  const exact = loaded && player.ayahTimings?.surahNumber === m.surah ? player.ayahTimings : null;
  const known = exact ?? (timings?.key === key ? timings.data : null);
  const parts = useMemo(() => (known ? partsOf(m, known) : null), [known, m]);
  const total = parts ? parts.reduce((n, p) => n + p.end - p.start, 0) : 0;
  /** Which passage is being recited. */
  const part = useRef(0);
  const partWith = (surah: ManzilSurah, ayah: number) => Math.max(0, surah.ranges.findIndex(([a, b]) => ayah >= a && ayah <= b));

  const start = (i: number, ayah?: number) => {
    const to = MANZIL[i];
    part.current = ayah ? partWith(to, ayah) : 0;
    // Without an ayah the recording starts at its beginning, with the Bismillah.
    const first = ayah ?? (to.ranges[0][0] === 1 ? undefined : to.ranges[0][0]);
    if (i !== index) onSelect(i);
    void player.load(to.surah, reciter, { autoplay: true, ayah: first });
  };
  const done = () => {
    const next = onDone(index);
    if (next !== null) return start(next);
    player.pause();
    part.current = 0;
    if (parts) player.seek(parts[0].start);
  };
  finish.current = done;

  // At the end of a passage: on to the next one.
  const check = useRef<() => void>(() => undefined);
  check.current = () => {
    if (!exact || !parts || !player.isPlaying) return;
    const p = parts[part.current];
    const { time, duration } = player.clock.get();
    if (!p || time < p.end - 0.02) return;
    if (part.current + 1 < parts.length) {
      part.current += 1;
      player.seek(parts[part.current].start + 0.01);
    } else if (p.end < duration - 0.3) done(); // otherwise the recording itself ends
  };
  useEffect(() => {
    const off = player.clock.subscribe(() => check.current());
    return () => void off();
  }, [player.clock]);

  const elapsed = useClockValue(player, (s) => {
    if (!loaded || !parts) return 0;
    const before = parts.slice(0, part.current).reduce((n, p) => n + p.end - p.start, 0);
    const p = parts[part.current];
    return Math.round((before + Math.max(0, Math.min(p.end, s.time) - p.start)) * 10) / 10;
  });

  return {
    player,
    loaded,
    total,
    elapsed,
    /** The reciter has no usable timings of this surah, so its passages cannot be found in the recording. */
    unavailable: timings?.key === key && !parts,
    start,
    toggle: () => (loaded && !player.error ? player.toggle() : start(index)),
    /** Recite from this ayah. */
    from: (ayah: number) => {
      if (!exact) return start(index, ayah);
      part.current = partWith(m, ayah);
      player.seekToAyah(ayah, true);
    },
    /** A moment of the passages taken together. */
    seek: (sec: number) => {
      if (!parts) return;
      let left = sec;
      let i = 0;
      while (i < parts.length - 1 && left >= parts[i].end - parts[i].start) {
        left -= parts[i].end - parts[i].start;
        i += 1;
      }
      part.current = i;
      player.seek(Math.min(parts[i].start + left, parts[i].end - 0.3));
    },
    setStep: (f: (by: 1 | -1) => void) => {
      step.current = f;
    },
  };
}

/** What authentic hadith say about recitations that are part of the Manzil. Paraphrased; each reference was checked. */
export const VIRTUES: { title: string; text: string; ref: string; url: string }[] = [
  { title: 'Al-Fatihah', text: 'A Companion recited it over a man who had been stung, and he recovered. The Prophet ﷺ approved of it as a ruqyah.', ref: 'Sahih al-Bukhari 5736', url: 'https://sunnah.com/bukhari:5736' },
  { title: 'Ayat al-Kursi (2:255)', text: 'Whoever recites it on going to bed has a guardian from Allah, and no devil comes near until morning.', ref: 'Sahih al-Bukhari 2311', url: 'https://sunnah.com/bukhari:2311' },
  { title: 'The last two ayahs of Al-Baqarah (2:285–286)', text: 'For whoever recites them at night, they are sufficient.', ref: 'Sahih al-Bukhari 5009', url: 'https://sunnah.com/bukhari:5009' },
  { title: 'Al-Kafirun', text: 'The Prophet ﷺ advised reciting it before sleep, as it is a declaration of freedom from shirk.', ref: 'Sunan Abi Dawud 5055', url: 'https://sunnah.com/abudawud:5055' },
  { title: 'Al-Ikhlas', text: 'It is equal to one third of the Quran.', ref: 'Sahih al-Bukhari 5013', url: 'https://sunnah.com/bukhari:5013' },
  { title: 'Al-Ikhlas, Al-Falaq and An-Nas', text: 'Every night before sleeping, the Prophet ﷺ recited them, blew into his hands and wiped over his body, three times.', ref: 'Sahih al-Bukhari 5017', url: 'https://sunnah.com/bukhari:5017' },
];
