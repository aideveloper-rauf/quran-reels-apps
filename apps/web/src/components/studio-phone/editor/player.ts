/** The editor's clock: the recitation's own time, read for every picture so the words light up on time. */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

export interface Player {
  time: () => number;
  subscribe: (fn: () => void) => () => void;
  seek: (ms: number) => void;
  play: () => void;
  pause: () => void;
  playing: boolean;
  ready: boolean;
}

export function usePlayer(src: string | null, durationMs: number): Player {
  const [playing, setPlaying] = useState(false);
  const [ready, setReady] = useState(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const t = useRef(0);
  const subs = useRef(new Set<() => void>());
  const length = useRef(durationMs);
  length.current = durationMs;

  useEffect(() => {
    // An iPhone may load nothing before the first tap on Play, so the button never waits for the file.
    setReady(Boolean(src));
    setPlaying(false);
    if (!src) return;
    const a = new Audio();
    a.preload = 'auto';
    a.src = src;
    audio.current = a;
    const on = () => {
      if (Math.abs(a.currentTime * 1000 - t.current) > 50) a.currentTime = t.current / 1000;
    };
    const stop = () => setPlaying(false);
    a.addEventListener('loadedmetadata', on);
    a.addEventListener('pause', stop);
    a.addEventListener('ended', stop);
    return () => {
      a.removeEventListener('loadedmetadata', on);
      a.removeEventListener('pause', stop);
      a.removeEventListener('ended', stop);
      a.pause();
      a.removeAttribute('src');
      a.load();
      if (audio.current === a) audio.current = null;
    };
  }, [src]);

  useEffect(() => {
    if (!playing) return;
    let raf = requestAnimationFrame(function tick() {
      const a = audio.current;
      if (a) {
        t.current = Math.min(length.current, a.currentTime * 1000);
        for (const fn of subs.current) fn();
      }
      raf = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(raf);
  }, [playing]);

  return useMemo<Player>(
    () => ({
      time: () => t.current,
      subscribe: (fn) => {
        subs.current.add(fn);
        return () => subs.current.delete(fn);
      },
      seek: (ms) => {
        t.current = Math.max(0, Math.min(length.current, ms));
        if (audio.current && audio.current.readyState > 0) audio.current.currentTime = t.current / 1000;
        for (const fn of subs.current) fn();
      },
      play: () => {
        const a = audio.current;
        if (!a) return;
        if (t.current >= length.current - 60) {
          t.current = 0;
          a.currentTime = 0;
        }
        void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
      },
      pause: () => audio.current?.pause(),
      playing,
      ready,
    }),
    [playing, ready],
  );
}

/** Re-renders the caller with the clock (about 60 times a second while it plays). */
export const useTime = (p: Player): number => useSyncExternalStore(p.subscribe, p.time);
