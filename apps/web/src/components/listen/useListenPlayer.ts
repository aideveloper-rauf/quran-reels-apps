/**
 * The Listen & Read audio engine: one long-lived <audio> element (keeps playing in the
 * background and on the lock screen via the Media Session API), the recording's ayah and word
 * timings from our sync engine, repeat / memorization / sleep timer, and a tiny external clock
 * store so only the parts that show the time re-render while audio plays.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { DiscoverAyahTimings, DiscoverWordTimings } from '@quran-reels/shared-types';
import { api, ApiError, pickRecording } from '../../services/api.ts';
import { savedUrl } from '../app/offline.ts';
import type { ListenPrefs } from './listenData.ts';

/** '' = our own verified library recording. */
export const LIBRARY_RECITER = '';

type ClockState = { time: number; duration: number };

function createClock() {
  let state: ClockState = { time: 0, duration: 0 };
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(next: Partial<ClockState>) {
      const merged = { ...state, ...next };
      if (merged.time === state.time && merged.duration === state.duration) return;
      state = merged;
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

export type SyncState = 'idle' | 'loading' | 'ready' | 'failed';

export interface MediaMeta {
  title: string;
  artist: string;
  artwork?: string | null;
}

/** A passage to repeat. Without times: again and again. */
export interface PlayRange {
  from: number;
  to: number;
  times?: number;
  /** Each ayah so many times, or the whole passage so many times. */
  each?: boolean;
  after?: 'next' | 'stop' | 'again';
}

export interface ListenPlayer {
  surah: number | null;
  reciter: string;
  /** The recording being played (for download links). */
  audioUrl: string | null;
  isPlaying: boolean;
  loading: boolean;
  error: string | null;
  ayahTimings: DiscoverAyahTimings | null;
  wordTimings: DiscoverWordTimings | null;
  ayahSync: SyncState;
  wordSync: SyncState;
  sleepEndsAt: number | 'surah' | null;
  clock: ReturnType<typeof createClock>;
  load(surah: number, reciter: string, opts?: { autoplay?: boolean; ayah?: number }): Promise<void>;
  play(): void;
  pause(): void;
  toggle(): void;
  seek(sec: number): void;
  seekToAyah(ayah: number, autoplay?: boolean): void;
  seekToWord(wordId: number): void;
  ayahAt(timeSec: number): number | null;
  setRange(from: number, to: number, rules?: Omit<PlayRange, 'from' | 'to'>): void;
  range: PlayRange | null;
  setSleep(minutes: number | 'surah' | null): void;
  setMediaMeta(meta: MediaMeta | null): void;
  clearError(): void;
}

interface Options {
  prefs: ListenPrefs;
  /** The surah finished (after repeats): the page decides what plays next. */
  onSurahEnd: () => void;
  onNextTrack: () => void;
  onPrevTrack: () => void;
}

export function useListenPlayer({ prefs, onSurahEnd, onNextTrack, onPrevTrack }: Options): ListenPlayer {
  const [audio] = useState(() => {
    const el = new Audio();
    el.preload = 'auto';
    return el;
  });
  const [clock] = useState(createClock);
  const [surah, setSurah] = useState<number | null>(null);
  const [reciter, setReciter] = useState<string>(prefs.reciter);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ayahTimings, setAyahTimings] = useState<DiscoverAyahTimings | null>(null);
  const [wordTimings, setWordTimings] = useState<DiscoverWordTimings | null>(null);
  const [ayahSync, setAyahSync] = useState<SyncState>('idle');
  const [wordSync, setWordSync] = useState<SyncState>('idle');
  const [range, setRangeState] = useState<PlayRange | null>(null);
  const [sleepEndsAt, setSleepEndsAt] = useState<number | 'surah' | null>(null);

  const loadToken = useRef(0);
  const fallbackUrl = useRef<string | null>(null);
  const retriedSrc = useRef<string | null>(null);
  const isPlayingRef = useRef(false);
  isPlayingRef.current = isPlaying;
  const pendingAyah = useRef<{ ayah: number; autoplay: boolean } | null>(null);
  const latest = useRef({ prefs, onSurahEnd, onNextTrack, onPrevTrack, ayahTimings, range, sleepEndsAt });
  latest.current = { prefs, onSurahEnd, onNextTrack, onPrevTrack, ayahTimings, range, sleepEndsAt };
  /** Ayah being repeated (repeat-ayah / memorization) and how many times it has played. */
  const repeatState = useRef<{ ayah: number | null; plays: number }>({ ayah: null, plays: 0 });
  /** Times the passage has been played in full. */
  const loops = useRef(0);
  /** Ayah by ayah with a pause: the next ayah starts when this runs out. */
  const pauseTimer = useRef(0);
  const blobUrl = useRef<string | null>(null);

  /** Timings were measured on the same file; rescale if the browser reports a different length. */
  const scale = useCallback(() => {
    const t = latest.current.ayahTimings;
    return t && t.durationMs > 0 && audio.duration > 0 && Number.isFinite(audio.duration) ? t.durationMs / (audio.duration * 1000) : 1;
  }, [audio]);

  const ayahAt = useCallback(
    (timeSec: number) => {
      const t = latest.current.ayahTimings;
      if (!t || t.ayahs.length === 0) return null;
      const ms = timeSec * 1000 * scale();
      if (ms < t.ayahs[0].startMs) return null; // Bismillah / silence before Ayah 1
      return t.ayahs.find((a) => ms >= a.startMs && ms < a.endMs)?.ayah ?? t.ayahs[t.ayahs.length - 1].ayah;
    },
    [scale],
  );

  const ayahStartSec = useCallback(
    (ayah: number) => {
      const a = latest.current.ayahTimings?.ayahs.find((x) => x.ayah === ayah);
      return a ? a.startMs / 1000 / scale() : null;
    },
    [scale],
  );

  const seek = useCallback(
    (sec: number) => {
      if (!Number.isFinite(sec)) return;
      audio.currentTime = Math.max(0, Math.min(sec, Number.isFinite(audio.duration) ? audio.duration - 0.05 : sec));
      clock.set({ time: audio.currentTime });
    },
    [audio, clock],
  );

  const play = useCallback(() => {
    window.clearTimeout(pauseTimer.current);
    if (!audio.src) return;
    void audio.play().catch((err: DOMException) => {
      if (err?.name === 'AbortError') return;
      if (err?.name === 'NotAllowedError') setError('Press play to start listening.');
    });
  }, [audio]);
  const pause = useCallback(() => {
    window.clearTimeout(pauseTimer.current);
    audio.pause();
  }, [audio]);
  const toggle = useCallback(() => (audio.paused ? play() : pause()), [audio, play, pause]);

  const seekToAyah = useCallback(
    (ayah: number, autoplay = false) => {
      const start = ayahStartSec(ayah);
      if (start === null) {
        pendingAyah.current = { ayah, autoplay };
        return;
      }
      repeatState.current = { ayah, plays: 0 };
      seek(start + 0.01);
      if (autoplay) play();
    },
    [ayahStartSec, seek, play],
  );

  const seekToWord = useCallback(
    (wordId: number) => {
      const w = wordTimings?.words.find((x) => x.wordId === wordId);
      if (!w) return;
      repeatState.current = { ayah: w.ayah, plays: 0 };
      seek(w.startMs / 1000 / scale() + 0.01);
    },
    [wordTimings, seek, scale],
  );

  const load = useCallback(
    async (nextSurah: number, nextReciter: string, opts: { autoplay?: boolean; ayah?: number } = {}) => {
      const token = ++loadToken.current;
      const stale = () => token !== loadToken.current;
      audio.pause();
      window.clearTimeout(pauseTimer.current);
      loops.current = 0;
      setSurah(nextSurah);
      setReciter(nextReciter);
      setError(null);
      setLoading(true);
      setAudioUrl(null);
      setAyahTimings(null);
      setWordTimings(null);
      setAyahSync('loading');
      setWordSync('idle');
      setRangeState(null);
      repeatState.current = { ayah: null, plays: 0 };
      pendingAyah.current = opts.ayah ? { ayah: opts.ayah, autoplay: Boolean(opts.autoplay) } : null;
      clock.set({ time: 0, duration: 0 });

      let url: string | null = null;
      let fallback: string | null = null;
      const kept = await savedUrl(nextReciter, nextSurah);
      if (stale()) {
        if (kept) URL.revokeObjectURL(kept);
        return;
      }
      if (blobUrl.current) URL.revokeObjectURL(blobUrl.current);
      blobUrl.current = kept;
      try {
        if (kept) url = kept;
        else if (nextReciter === LIBRARY_RECITER) {
          url = `/api/v1/quran/surahs/${nextSurah}/audio`;
        } else {
          const manifest = await api.discover.audio(nextReciter, nextSurah);
          ({ url, fallback } = pickRecording(manifest));
        }
      } catch (err) {
        if (stale()) return;
        setError(err instanceof ApiError ? err.message : 'This recitation could not be loaded. Please try again or choose another reciter.');
      }
      if (stale()) return;
      if (!url) {
        setLoading(false);
        setAyahSync('failed');
        setError((e) => e ?? 'This reciter has no recording of this surah. Please choose another reciter.');
        return;
      }
      fallbackUrl.current = fallback;
      audio.src = url;
      setAudioUrl(url);
      audio.playbackRate = latest.current.prefs.speed;
      if (opts.autoplay && !opts.ayah) play();

      const timingId = nextReciter === LIBRARY_RECITER ? 'library' : nextReciter;
      api.discover
        .timings(timingId, nextSurah)
        .then((t) => {
          if (stale()) return;
          setAyahTimings(t);
          latest.current.ayahTimings = t;
          setAyahSync('ready');
          const p = pendingAyah.current;
          if (p) {
            pendingAyah.current = null;
            const a = t.ayahs.find((x) => x.ayah === p.ayah);
            if (a) {
              const go = () => {
                seek(a.startMs / 1000 / scale() + 0.01);
                repeatState.current = { ayah: p.ayah, plays: 0 };
                if (p.autoplay) play();
              };
              if (audio.readyState >= 1) go();
              else audio.addEventListener('loadedmetadata', go, { once: true });
            }
          }
          // Word timings (heavier) once the ayah timings are in.
          setWordSync('loading');
          api.discover
            .wordTimings(timingId, nextSurah)
            .then((w) => {
              if (stale()) return;
              setWordTimings(w);
              // The ayah changes exactly where its first word begins. (Our text opens ayah 1 with the 4 words of the Bismillah.)
              const lead = nextSurah === 1 || nextSurah === 9 ? 0 : 4;
              const first = new Map<number, number>();
              for (const x of w.words.slice(lead)) if (!first.has(x.ayah)) first.set(x.ayah, x.startMs);
              const ayahs = t.ayahs.map((a) => ({ ...a, startMs: first.get(a.ayah) ?? a.startMs, endMs: first.get(a.ayah + 1) ?? a.endMs }));
              const exact = { ...t, ayahs, ...(t.bismillah ? { bismillah: { ...t.bismillah, endMs: ayahs[0].startMs } } : {}) };
              setAyahTimings(exact);
              latest.current.ayahTimings = exact;
              setWordSync('ready');
            })
            .catch(() => !stale() && setWordSync('failed'));
        })
        .catch(() => {
          if (stale()) return;
          setAyahSync('failed');
          if (pendingAyah.current?.autoplay) play();
        })
        .finally(() => !stale() && setLoading(false));
    },
    [audio, clock, play, seek, scale],
  );

  /** The last ayah of the chosen passage is over: again, stop, or go on. True when it was dealt with. */
  const rangeEnd = useCallback(() => {
    const { prefs: p, range: r } = latest.current;
    const rs = repeatState.current;
    if (p.repeat !== 'range' || !r || (rs.ayah !== null && rs.ayah !== r.to)) return false;
    const go = (ayah: number, plays: number) => {
      repeatState.current = { ayah, plays };
      const start = ayahStartSec(ayah);
      if (start === null) return false;
      seek(start + 0.01);
      if (audio.paused) play();
      return true;
    };
    const times = r.times ?? Infinity;
    if (r.each && rs.plays + 1 < times) return go(r.to, rs.plays + 1);
    if (r.each ? r.after === 'again' : loops.current + 1 < times || r.after === 'again') {
      loops.current = loops.current + 1 >= times ? 0 : loops.current + 1;
      return go(r.from, 0);
    }
    loops.current = 0;
    setRangeState(null);
    if (r.after === 'stop') {
      audio.pause();
      return true;
    }
    return false;
  }, [audio, ayahStartSec, seek, play]);

  // Element events -> state and clock.
  useEffect(() => {
    const onPlay = () => {
      setIsPlaying(true);
      setError(null); // e.g. a blocked autoplay that a later tap started
    };
    const onPause = () => setIsPlaying(false);
    const onMeta = () => clock.set({ duration: Number.isFinite(audio.duration) ? audio.duration : 0 });
    const onTime = () => clock.set({ time: audio.currentTime });
    const onError = () => {
      if (!audio.error || !audio.currentSrc) return;
      // One automatic retry: a dropped connection or a CDN hiccup usually succeeds the second time.
      if (retriedSrc.current !== audio.currentSrc) {
        retriedSrc.current = audio.currentSrc;
        const at = audio.currentTime;
        const resume = !audio.paused || isPlayingRef.current;
        // Our own copy failed: go on at once with the source's file, at the same moment.
        const other = fallbackUrl.current;
        fallbackUrl.current = null;
        window.setTimeout(() => {
          if (other) {
            audio.src = other;
            audio.playbackRate = latest.current.prefs.speed;
            setAudioUrl(other);
          } else audio.load();
          if (at > 0) audio.addEventListener('loadedmetadata', () => (audio.currentTime = at), { once: true });
          if (resume) void audio.play().catch(() => undefined);
        }, other ? 0 : 800);
        return;
      }
      setIsPlaying(false);
      setLoading(false);
      setError('The recitation could not be played (network or file problem). Please try again or choose another reciter.');
    };
    const onEnded = () => {
      if (rangeEnd()) return;
      const { prefs: p, sleepEndsAt: sleep } = latest.current;
      if (sleep === 'surah') {
        setSleepEndsAt(null);
        return;
      }
      if (p.repeat === 'surah') {
        seek(0);
        play();
        return;
      }
      latest.current.onSurahEnd();
    };
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onMeta);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('seeked', onTime);
    audio.addEventListener('error', onError);
    audio.addEventListener('ended', onEnded);
    return () => {
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onMeta);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('seeked', onTime);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('ended', onEnded);
    };
  }, [audio, clock, play, seek, rangeEnd]);

  // Smooth clock + repeat/memorization/sleep checks while playing.
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    const tick = () => {
      const now = audio.currentTime;
      clock.set({ time: now });
      const { prefs: p, range: r, sleepEndsAt: sleep } = latest.current;
      if (typeof sleep === 'number' && Date.now() >= sleep) {
        audio.pause();
        setSleepEndsAt(null);
      }
      const timings = latest.current.ayahTimings;
      if (timings) {
        const current = ayahAt(now);
        const rs = repeatState.current;
        if (current !== null && rs.ayah === null) rs.ayah = current;
        // Leaving an ayah: repeat it (repeat-ayah, memorization) or loop the range.
        if (current !== null && rs.ayah !== null && current !== rs.ayah) {
          const finished = rs.ayah;
          const inRange = p.repeat === 'range' && r && finished >= r.from && finished <= r.to;
          const repeats = p.memorize ? Math.max(1, p.memorizeRepeats) : p.repeat === 'ayah' ? Infinity : inRange && r.each ? (r.times ?? Infinity) : 1;
          if (current === finished + 1 && rs.plays + 1 < repeats) {
            rs.plays += 1;
            const start = ayahStartSec(finished);
            if (start !== null) seek(start + 0.01);
          } else if (inRange && finished === r.to && current === r.to + 1 && rangeEnd()) {
            // again, or stopped
          } else {
            rs.ayah = current;
            rs.plays = 0;
            if (p.mode === 'ayah' && current === finished + 1 && (!p.ayahAuto || p.ayahPause > 0)) {
              audio.pause();
              if (p.ayahAuto) pauseTimer.current = window.setTimeout(play, p.ayahPause * 1000);
            }
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, audio, clock, ayahAt, ayahStartSec, seek, play, rangeEnd]);

  useEffect(() => {
    audio.playbackRate = prefs.speed;
  }, [audio, prefs.speed]);
  useEffect(() => {
    audio.volume = prefs.volume;
  }, [audio, prefs.volume]);

  // Stop when the page goes away.
  useEffect(
    () => () => {
      window.clearTimeout(pauseTimer.current);
      audio.pause();
      audio.removeAttribute('src');
    },
    [audio],
  );

  // Lock-screen / notification controls (background listening).
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const set = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // unsupported action
      }
    };
    set('play', () => play());
    set('pause', () => pause());
    set('nexttrack', () => latest.current.onNextTrack());
    set('previoustrack', () => latest.current.onPrevTrack());
    set('seekto', (d) => d.seekTime !== undefined && seek(d.seekTime));
    set('seekforward', () => seek(audio.currentTime + 10));
    set('seekbackward', () => seek(audio.currentTime - 10));
    return () => {
      for (const a of ['play', 'pause', 'nexttrack', 'previoustrack', 'seekto', 'seekforward', 'seekbackward'] as MediaSessionAction[]) set(a, null);
    };
  }, [audio, play, pause, seek]);

  const setMediaMeta = useCallback((meta: MediaMeta | null) => {
    if (!('mediaSession' in navigator)) return;
    navigator.mediaSession.metadata = meta
      ? new MediaMetadata({
          title: meta.title,
          artist: meta.artist,
          album: 'Al Quran — Listen & Read',
          artwork: meta.artwork ? [{ src: meta.artwork, sizes: '512x512' }] : [{ src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' }],
        })
      : null;
  }, []);

  const setRange = useCallback((from: number, to: number, rules: Omit<PlayRange, 'from' | 'to'> = {}) => {
    const a = Math.max(1, Math.min(from, to));
    const b = Math.max(from, to);
    loops.current = 0;
    setRangeState({ from: a, to: b, ...rules });
  }, []);

  const setSleep = useCallback((minutes: number | 'surah' | null) => {
    setSleepEndsAt(minutes === null ? null : minutes === 'surah' ? 'surah' : Date.now() + minutes * 60_000);
  }, []);

  return useMemo(
    () => ({
      surah,
      reciter,
      audioUrl,
      isPlaying,
      loading,
      error,
      ayahTimings,
      wordTimings,
      ayahSync,
      wordSync,
      sleepEndsAt,
      clock,
      load,
      play,
      pause,
      toggle,
      seek,
      seekToAyah,
      seekToWord,
      ayahAt,
      setRange,
      range,
      setSleep,
      setMediaMeta,
      clearError: () => setError(null),
    }),
    [surah, reciter, audioUrl, isPlaying, loading, error, ayahTimings, wordTimings, ayahSync, wordSync, sleepEndsAt, clock, load, play, pause, toggle, seek, seekToAyah, seekToWord, ayahAt, setRange, range, setSleep, setMediaMeta],
  );
}

/** Re-renders only when the selected value changes (e.g. the current ayah or word). */
export function useClockValue<T>(player: ListenPlayer, select: (s: ClockState) => T): T {
  return useSyncExternalStore(player.clock.subscribe, () => select(player.clock.get()));
}

/** Current ayah (null before Ayah 1, e.g. during the Bismillah). */
export function useCurrentAyah(player: ListenPlayer): number | null {
  return useClockValue(player, (s) => (player.ayahTimings ? player.ayahAt(s.time) : null));
}

/** Current word id from the word timings. */
export function useCurrentWord(player: ListenPlayer): number | null {
  const words = player.wordTimings?.words;
  const timings = player.ayahTimings;
  return useClockValue(player, (s) => {
    if (!words || !timings) return null;
    const rate = timings.durationMs > 0 && s.duration > 0 ? timings.durationMs / (s.duration * 1000) : 1;
    const ms = s.time * 1000 * rate;
    // Binary search: words are in time order.
    let lo = 0;
    let hi = words.length - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const w = words[mid];
      if (ms < w.startMs) hi = mid - 1;
      else if (ms >= w.endMs) lo = mid + 1;
      else return w.wordId;
    }
    return null;
  });
}

/** True while the opening Bismillah (before Ayah 1) is being recited. */
export function useInBismillah(player: ListenPlayer): boolean {
  const b = player.ayahTimings?.bismillah;
  const timings = player.ayahTimings;
  return useClockValue(player, (s) => {
    if (!b || !timings || !s.time) return false;
    const rate = timings.durationMs > 0 && s.duration > 0 ? timings.durationMs / (s.duration * 1000) : 1;
    const ms = s.time * 1000 * rate;
    return ms >= b.startMs && ms < b.endMs;
  });
}
