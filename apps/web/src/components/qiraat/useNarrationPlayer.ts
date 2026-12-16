/** Plays whole-surah recordings of any narration and follows them ayah by ayah where their times are known. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, pickRecording } from '../../services/api.ts';

/** on = recite on, repeat = the same ayah again and again, one = stop at the end of the ayah. */
export type PlayMode = 'on' | 'repeat' | 'one';
interface Track {
  reciter: string;
  narrator: string;
  surah: number;
  starts: number[] | null;
}

export function useNarrationPlayer(onAyah: (track: Track, ayah: number) => void) {
  const [el] = useState(() => new Audio());
  const [track, setTrack] = useState<Track | null>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'paused' | 'error'>('idle');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [mode, setModeState] = useState<PlayMode>('on');
  const [volume, setVolume] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const now = useRef({ track: null as Track | null, ayah: 0, mode: 'on' as PlayMode, call: 0, fallback: null as string | null, at: 0 });
  const tell = useRef(onAyah);
  tell.current = onAyah;

  useEffect(() => {
    el.volume = volume;
    el.muted = muted;
    el.playbackRate = rate;
    el.defaultPlaybackRate = rate;
  }, [el, volume, muted, rate]);
  const setMode = useCallback((m: PlayMode) => {
    now.current.mode = m;
    setModeState(m);
  }, []);

  useEffect(() => {
    let raf = 0;
    const follow = () => {
      const { track: t, ayah, mode: m } = now.current;
      const s = t?.starts;
      if (s && !el.paused && el.readyState >= 2 && !el.seeking) {
        const ms = el.currentTime * 1000;
        if (ayah && m !== 'on' && ms >= s[ayah] - 40) {
          if (m === 'repeat') el.currentTime = s[ayah - 1] / 1000;
          else el.pause();
        } else {
          let i = 1;
          while (i < s.length - 1 && ms >= s[i]) i += 1;
          if (i !== ayah) {
            now.current.ayah = i;
            tell.current(t, i);
          }
        }
      }
      raf = requestAnimationFrame(follow);
    };
    const events: Record<string, () => void> = {
      playing: () => {
        setStatus('playing');
        cancelAnimationFrame(raf);
        follow();
      },
      pause: () => {
        setStatus((x) => (x === 'loading' ? x : 'paused'));
        cancelAnimationFrame(raf);
      },
      waiting: () => setStatus('loading'),
      timeupdate: () => setTime(el.currentTime),
      durationchange: () => setDuration(Number.isFinite(el.duration) ? el.duration : 0),
      loadedmetadata: () => {
        if (now.current.at) el.currentTime = now.current.at;
      },
      error: () => {
        if (!el.getAttribute('src')) return;
        const copy = now.current.fallback;
        now.current.fallback = null;
        if (copy) {
          el.src = copy;
          void el.play().catch(() => undefined);
        } else setStatus('error');
      },
    };
    for (const [k, f] of Object.entries(events)) el.addEventListener(k, f);
    return () => {
      el.pause();
      cancelAnimationFrame(raf);
      for (const [k, f] of Object.entries(events)) el.removeEventListener(k, f);
    };
  }, [el]);

  /** `whole`: begin ayah 1 at the start of the recording, with the Bismillah. */
  const play = async (t: Track, ayah: number, m: PlayMode) => {
    const call = ++now.current.call;
    setMode(m);
    const at = !t.starts || (ayah === 1 && m === 'on') ? 0 : t.starts[ayah - 1] / 1000;
    const same = now.current.track?.reciter === t.reciter && now.current.track.surah === t.surah && status !== 'error' && Boolean(el.getAttribute('src'));
    now.current.track = t;
    now.current.ayah = ayah;
    now.current.at = at;
    setTrack(t);
    if (!same) {
      el.pause();
      setStatus('loading');
      setTime(at);
      try {
        const { url, fallback } = pickRecording(await api.discover.audio(t.reciter, t.surah));
        if (call !== now.current.call) return;
        if (!url) throw new Error();
        now.current.fallback = fallback;
        el.src = url;
      } catch {
        if (call === now.current.call) setStatus('error');
        return;
      }
    } else if (t.starts) el.currentTime = at;
    await el.play().catch((e: DOMException) => e.name === 'NotAllowedError' && setStatus('paused'));
  };

  return {
    track, status, time, duration, mode, setMode, volume, muted, rate, setRate, play,
    playing: status === 'playing',
    pause: () => el.pause(),
    resume: () => void el.play().catch(() => undefined),
    seek: (s: number) => {
      el.currentTime = s;
      // The ayah under the new moment is found on the next frame, so a repeated ayah does not pull it back.
      const x = now.current.track?.starts;
      if (x) now.current.ayah = Math.max(1, Math.min(x.length - 1, x.findIndex((v) => v > s * 1000) === -1 ? x.length - 1 : x.findIndex((v) => v > s * 1000)));
      if (x && now.current.track) tell.current(now.current.track, now.current.ayah);
      setTime(s);
    },
    setVolume: (v: number) => {
      setMuted(false);
      setVolume(v);
    },
    toggleMute: () => setMuted((m) => !m),
  };
}
