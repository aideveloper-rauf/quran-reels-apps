/** The Dua Library's player: one recording at a time, with repeat, shuffle, volume and a queue (the open category). */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { LibraryDua } from './library.ts';

/** How often a dua is recited; 0 = until stopped, -1 = once each, then the next dua. */
export const REPEATS = [1, 3, 7, 10, 0, -1] as const;

export function useDuaPlayer(queue: LibraryDua[], current: LibraryDua | undefined, select: (d: LibraryDua) => void) {
  const [el] = useState(() => (typeof Audio === 'undefined' ? null : new Audio()));
  const [loaded, setLoaded] = useState<LibraryDua | null>(null);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [failed, setFailed] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [repeat, setRepeat] = useState<number>(1);
  const [shuffle, setShuffle] = useState(false);
  const [volume, setVolumeState] = useState(1);
  const [muted, setMuted] = useState(false);
  const rounds = useRef(0);

  const start = useCallback(
    (d: LibraryDua) => {
      if (!el || !d.audio) return;
      if (loaded?.id !== d.id) {
        el.src = d.audio;
        rounds.current = 0;
        setLoaded(d);
        setTime(0);
        setDuration(0);
      }
      setFailed(false);
      setWaiting(true);
      el.play().catch((e: Error) => {
        // 'AbortError' and 'NotSupportedError' are dealt with by the 'error' event, or by the next recording.
        if (e.name === 'NotAllowedError') setWaiting(false);
      });
    },
    [el, loaded],
  );
  const toggle = (d: LibraryDua) => {
    if (loaded?.id === d.id && (playing || waiting)) {
      el?.pause();
      setWaiting(false);
    } else {
      if (current?.id !== d.id) select(d);
      start(d);
    }
  };
  /** Another dua of the queue; it plays if one was playing. */
  const step = (by: 1 | -1, play = playing) => {
    const list = queue.filter((d) => d.audio);
    if (!list.length) return;
    const at = list.findIndex((d) => d.id === current?.id);
    let next = (at + by + list.length) % list.length;
    if (shuffle && list.length > 1) while ((next = Math.floor(Math.random() * list.length)) === at);
    select(list[next]);
    if (play) start(list[next]);
    else {
      el?.pause();
      setLoaded(null);
      setTime(0);
    }
  };

  // The audio element's events always see the newest state through this ref.
  const on = useRef<{ ended: () => void; error: () => void }>({ ended: () => undefined, error: () => undefined });
  on.current = {
    ended: () => {
      rounds.current += 1;
      if (repeat === 0 || rounds.current < repeat) {
        el!.currentTime = 0;
        void el!.play().catch(() => undefined);
      } else if (repeat === -1 || shuffle) step(1, true);
      else rounds.current = 0;
    },
    error: () => {
      if (!loaded || !el?.getAttribute('src')) return;
      const copy = loaded.audioCopy && new URL(loaded.audioCopy, location.href).href;
      if (copy && el.src !== copy) {
        el.src = copy;
        void el.play().catch(() => undefined);
      } else {
        setWaiting(false);
        setPlaying(false);
        setFailed(true);
      }
    },
  };
  useEffect(() => {
    if (!el) return;
    const events: Record<string, () => void> = {
      ended: () => on.current.ended(),
      error: () => on.current.error(),
      playing: () => {
        setPlaying(true);
        setWaiting(false);
      },
      pause: () => setPlaying(false),
      waiting: () => setWaiting(true),
      timeupdate: () => setTime(el.currentTime),
      durationchange: () => setDuration(Number.isFinite(el.duration) ? el.duration : 0),
    };
    for (const [k, f] of Object.entries(events)) el.addEventListener(k, f);
    return () => {
      el.pause();
      for (const [k, f] of Object.entries(events)) el.removeEventListener(k, f);
    };
  }, [el]);

  const isOn = (d: LibraryDua | undefined) => Boolean(d && loaded?.id === d.id);
  return {
    el, playing, waiting, failed, repeat, setRepeat, shuffle, setShuffle, volume, muted, toggle, step, isOn,
    time, duration,
    seek: (s: number) => {
      if (el) el.currentTime = s;
      setTime(s);
    },
    setVolume: (v: number) => {
      if (el) {
        el.volume = v;
        el.muted = false;
      }
      setMuted(false);
      setVolumeState(v);
    },
    toggleMute: () => {
      if (el) el.muted = !muted;
      setMuted(!muted);
    },
  };
}
