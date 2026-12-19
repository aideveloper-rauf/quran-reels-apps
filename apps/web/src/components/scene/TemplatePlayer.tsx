/**
 * A template played the way a finished video looks: the template's picture and text style, a short Quran passage
 * recited by Mishary Alafasy, each word lit as it is recited (word timings from the Dua Library), with play/pause,
 * a position bar and sound on/off. Recordings come from our audio server, with the site's own copy as fallback.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { TemplateItem } from '@quran-reels/shared-types';
import { buildScene, type SceneWord } from '@quran-reels/scene';
import { SceneCanvas } from './SceneCanvas.tsx';
import { templateBackground, templateDesign, templateImage, templateVideo } from '../studio-design/templateDefaults.ts';
import { VideoCredit } from '../studio-design/BackgroundVideoPicker.tsx';
import { BackgroundMedia } from './BackgroundMedia.tsx';

interface Passage { id: number; ref: string; surah: string; ar: string[][]; en: string; t: number[]; ms?: number }
interface Clip { words: SceneWord[]; ayah: number; surah: string; surahNumber: number; en: string; durationMs: number; audio: string; copy: string }

/** Short passages with complete word timings: 2:201 and 25:74. */
const PASSAGES = [4, 41];
let clipsLoading: Promise<Clip[]> | null = null;

function toClip(p: Passage): Clip {
  const tokens = p.ar[0];
  const timed = new Map<number, [number, number]>();
  for (let i = 0; i + 3 < p.t.length; i += 4) timed.set(p.t[i + 1], [p.t[i + 2], p.t[i + 3]]);
  // A word without its own timing shares the time of the word before it (they were recited together).
  const words: SceneWord[] = [];
  const [surahNumber, ayah] = p.ref.split(':').map(Number);
  tokens.forEach((token, i) => {
    let span = timed.get(i);
    if (!span) {
      const prev = words[words.length - 1];
      const next = [...timed.entries()].find(([k]) => k > i)?.[1][0] ?? (prev ? prev.endMs : 0);
      if (prev) {
        const mid = Math.round((prev.startMs + prev.endMs) / 2);
        span = [mid, Math.max(mid, Math.min(prev.endMs, next))];
        prev.endMs = mid;
      } else span = [0, next];
    }
    words.push({ wordId: i + 1, ayahNumber: ayah, token, startMs: span[0], endMs: span[1] });
  });
  const end = Math.max(p.ms ?? 0, words[words.length - 1]?.endMs ?? 0);
  return { words, ayah, surah: p.surah, surahNumber, en: p.en, durationMs: end + 600, audio: `https://audio.quranstudio.org/duas/quran/${p.id}.mp3`, copy: `/audio/duas/${p.id}.mp3` };
}

function loadClips(): Promise<Clip[]> {
  clipsLoading ??= import('../../data/quranic-duas.json')
    .then((m) => (m.default as unknown as Passage[]).filter((p) => PASSAGES.includes(p.id) && p.t.length).map(toClip))
    .catch((e) => {
      clipsLoading = null;
      throw e;
    });
  return clipsLoading;
}

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export function TemplatePlayer({ template, autoPlay = true, sound = true, className = '' }: { template: TemplateItem; autoPlay?: boolean; sound?: boolean; className?: string }) {
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [which, setWhich] = useState(0);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(!sound);
  const audio = useRef<HTMLAudioElement | null>(null);
  const silentStart = useRef<number | null>(null);
  const [silent, setSilent] = useState(false);
  const box = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ w: 240, h: 427 });

  useEffect(() => {
    loadClips().then(setClips).catch(() => setClips([]));
  }, []);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clip = clips?.[which % (clips.length || 1)] ?? null;
  const scene = useMemo(
    () =>
      clip
        ? buildScene({
            design: { themeColor: 'gold', highlightEffect: 'glow', ...templateDesign(template) },
            words: clip.words,
            translations: { [clip.ayah]: clip.en },
            durationMs: clip.durationMs,
            meta: { surahName: clip.surah, surahNumber: clip.surahNumber, reciterName: 'Mishary Alafasy' },
          })
        : null,
    [clip, template],
  );

  // New template or passage: back to the start, playing if asked.
  useEffect(() => {
    setT(0);
    setSilent(false);
    const a = audio.current;
    if (a) a.currentTime = 0;
    if (clip && autoPlay) setPlaying(true);
  }, [clip, template.id, autoPlay]);

  // Play / pause the recording; without sound (blocked or failed) a clock keeps the words moving.
  useEffect(() => {
    const a = audio.current;
    if (!clip) return;
    if (!playing) {
      a?.pause();
      silentStart.current = null;
      return;
    }
    if (a && !silent) {
      a.muted = muted;
      a.play().catch(() => {
        // The browser refused sound before a tap: play muted instead.
        a.muted = true;
        setMuted(true);
        a.play().catch(() => setSilent(true));
      });
    }
    let raf = 0;
    const tick = () => {
      if (a && !silent && !a.paused) setT(a.currentTime * 1000);
      else if (silent) {
        silentStart.current ??= performance.now() - t;
        setT(Math.min(clip.durationMs, performance.now() - silentStart.current));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, clip, silent]);

  useEffect(() => {
    if (audio.current) audio.current.muted = muted;
  }, [muted]);

  // At the end: next passage, from the start.
  useEffect(() => {
    if (clip && playing && t >= clip.durationMs - 50) {
      setWhich((w) => w + 1);
      silentStart.current = null;
    }
  }, [t, clip, playing]);

  /** A tap: try the sound again (browsers allow it after a tap). */
  function togglePlay() {
    setSilent(false);
    setPlaying((p) => !p);
  }
  function toggleSound() {
    const a = audio.current;
    if (silent || muted) {
      setSilent(false);
      setMuted(false);
      if (a) {
        a.muted = false;
        a.currentTime = t / 1000;
        if (playing) void a.play().catch(() => undefined);
      }
    } else setMuted(true);
  }

  function seek(ms: number) {
    setT(ms);
    if (audio.current) audio.current.currentTime = ms / 1000;
    silentStart.current = performance.now() - ms;
  }

  const ratio = template.aspectRatio === '1:1' ? 'aspect-square' : template.aspectRatio === '16:9' ? 'aspect-video' : 'aspect-[9/16]';
  return (
    <div className={className}>
      <div ref={box} className={`relative mx-auto w-full overflow-hidden rounded-xl bg-[#07111F] ring-1 ring-[#D4AF6A]/60 ${ratio}`}>
        {scene ? (
          <SceneCanvas
            scene={scene}
            timeMs={t}
            width={size.w}
            height={size.h}
            interactive={false}
            selectedId={null}
            onSelect={() => undefined}
            onTransform={() => undefined}
            background={<BackgroundMedia src={templateBackground(template)} poster={templateImage(template)} />}
          />
        ) : (
          <img src={templateImage(template)} alt="" className="h-full w-full object-cover" />
        )}
        {!playing && scene && (
          <button type="button" onClick={togglePlay} aria-label="Play preview" className="absolute inset-0 flex items-center justify-center bg-black/25">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F1E8]/90 text-[#07111F] shadow-xl">
              <Play className="ms-1 h-6 w-6 fill-current" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>
      {clip && (
        <audio
          key={clip.audio}
          ref={audio}
          src={clip.audio}
          preload="auto"
          onError={(e) => {
            const a = e.currentTarget;
            if (!a.src.endsWith(clip.copy)) {
              a.src = clip.copy;
              if (playing) void a.play().catch(() => setSilent(true));
            } else setSilent(true);
          }}
        />
      )}
      <div className="mt-2 flex items-center gap-2 px-1">
        <button type="button" aria-label={playing ? 'Pause preview' : 'Play preview'} onClick={togglePlay} disabled={!scene} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5F1E8] text-[#07111F] disabled:opacity-50">
          {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
        </button>
        <input
          type="range"
          aria-label="Preview position"
          min={0}
          max={clip?.durationMs ?? 1}
          value={Math.round(t)}
          onChange={(e) => seek(Number(e.target.value))}
          className="h-1 min-w-0 flex-1 accent-[#0D806A]"
        />
        <span className="w-[72px] shrink-0 text-right text-[11px] tabular-nums text-[#AAB5C3]">
          {clock(t)} / {clock(clip?.durationMs ?? 0)}
        </span>
        <button type="button" aria-label={muted || silent ? 'Sound on' : 'Sound off'} onClick={toggleSound} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#F5F1E8]/25 text-[#F5F1E8] disabled:opacity-40">
          {muted || silent ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
        </button>
      </div>
      {clip && (
        <p className="mt-1 px-1 text-[11px] text-[#AAB5C3]">
          Sample: Surah {clip.surah} ({clip.surahNumber}:{clip.ayah}), Mishary Alafasy
        </p>
      )}
      <VideoCredit url={templateVideo(template)} credit={template.spec?.credit} />
    </div>
  );
}
