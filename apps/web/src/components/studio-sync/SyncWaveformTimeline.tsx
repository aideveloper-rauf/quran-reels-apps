import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
} from 'lucide-react';
import type { SyncCanonicalAyah, WordTimingEntry } from '@quran-reels/shared-types';
import { StudioSelect } from '../studio/StudioSelect.tsx';
import { normalizeArabicToken } from '../studio-quran/AyahBrowserPanel.tsx';

export type SyncDisplayMode = 'both' | 'arabic' | 'words';

interface SyncWaveformTimelineProps {
  ayah: SyncCanonicalAyah | null;
  timings: WordTimingEntry[];
  streamUrl: string | null;
  streamError: string | null;
  currentTimeMs: number;
  onTimeUpdateMs: (ms: number) => void;
  onPrevAyah: () => void;
  onNextAyah: () => void;
  hasPrevAyah: boolean;
  hasNextAyah: boolean;
  seekRequestMs: { ms: number; seq: number; play?: boolean } | null;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function SyncWaveformTimeline({
  ayah,
  timings,
  streamUrl,
  streamError,
  currentTimeMs,
  onTimeUpdateMs,
  onPrevAyah,
  onNextAyah,
  hasPrevAyah,
  hasNextAyah,
  seekRequestMs,
}: SyncWaveformTimelineProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const onTimeUpdateRef = useRef(onTimeUpdateMs);
  onTimeUpdateRef.current = onTimeUpdateMs;
  const lastSeekSeqRef = useRef<number | null>(null);
  const [displayMode, setDisplayMode] = useState<SyncDisplayMode>('both');
  const [arabicFont, setArabicFont] = useState<string>('Amiri');
  const [fontScale, setFontScale] = useState<'sm' | 'md' | 'lg'>('md');
  const [playing, setPlaying] = useState(false);
  const [durationMs, setDurationMs] = useState(0);
  const [volume, setVolume] = useState(0.9);
  const [speed, setSpeed] = useState(1);
  const [peaks, setPeaks] = useState<number[]>([]);

  // Decode actual waveform peaks with Web Audio API
  useEffect(() => {
    setPlaying(false);
    setPeaks([]);
    if (!streamUrl) return;
    let cancelled = false;
    async function decode() {
      try {
        const res = await fetch(streamUrl!);
        if (!res.ok) return;
        const buf = await res.arrayBuffer();
        const Ctx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new Ctx();
        const decoded = await ctx.decodeAudioData(buf);
        const ch = decoded.getChannelData(0);
        const bars = 64;
        const step = Math.max(1, Math.floor(ch.length / bars));
        const raw: number[] = [];
        for (let i = 0; i < bars; i++) {
          let sum = 0;
          const start = i * step;
          for (let j = 0; j < step && start + j < ch.length; j++) {
            sum += Math.abs(ch[start + j]);
          }
          raw.push(sum / step);
        }
        const maxVal = Math.max(...raw, 0.001);
        if (!cancelled) {
          setPeaks(raw.map((v) => Math.max(0.14, v / maxVal)));
          setDurationMs(Math.round(decoded.duration * 1000));
        }
        await ctx.close();
      } catch {
        // Keep honest empty peaks if decode fails
      }
    }
    void decode();
    return () => {
      cancelled = true;
    };
  }, [streamUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.playbackRate = speed;
    }
  }, [volume, speed]);

  useEffect(() => {
    if (!seekRequestMs || !audioRef.current) return;
    if (lastSeekSeqRef.current === seekRequestMs.seq) return;
    lastSeekSeqRef.current = seekRequestMs.seq;
    const targetMs = Math.max(0, seekRequestMs.ms);
    audioRef.current.currentTime = targetMs / 1000;
    onTimeUpdateRef.current(targetMs);
    if (seekRequestMs.play && streamUrl) {
      void audioRef.current.play().then(() => setPlaying(true)).catch(() => undefined);
    }
  }, [seekRequestMs, streamUrl]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    const tick = () => {
      if (audioRef.current && !audioRef.current.paused) {
        onTimeUpdateRef.current(Math.round(audioRef.current.currentTime * 1000));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing]);

  function togglePlay() {
    const el = audioRef.current;
    if (!el || !streamUrl) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
    }
  }

  function seekTo(ms: number) {
    if (!audioRef.current) return;
    audioRef.current.currentTime = Math.max(0, ms) / 1000;
    onTimeUpdateMs(Math.max(0, ms));
  }

  const activeWord = timings.find(
    (w) => currentTimeMs >= w.startMs && currentTimeMs <= w.endMs,
  );

  const ayahStartMs = timings[0]?.startMs ?? 0;
  const ayahEndMs = timings[timings.length - 1]?.endMs ?? Math.max(durationMs, 1000);
  const effectiveDuration = Math.max(durationMs, ayahEndMs, 1);

  const fontSizeClass =
    fontScale === 'sm' ? 'text-xl sm:text-2xl' : fontScale === 'lg' ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl';

  return (
    <section
      aria-label="Synchronization Canvas and Waveform"
      className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5"
    >
      {/* Top Display Controls */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] p-1">
          {(
            [
              ['both', 'Arabic + Translation'],
              ['arabic', 'Arabic Only'],
              ['words', 'Word View'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setDisplayMode(mode)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                displayMode === mode
                  ? 'bg-[#0D806A] text-[#F5F1E8]'
                  : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <StudioSelect
            ariaLabel="Select Arabic Quran Font"
            compact
            className="w-40"
            value={arabicFont}
            onChange={setArabicFont}
            options={[
              { value: 'Amiri', label: 'Font: Uthmani (Amiri)' },
              { value: 'Scheherazade New', label: 'Font: Scheherazade New' },
              { value: 'Noto Naskh Arabic', label: 'Font: Noto Naskh Arabic' },
              { value: 'Lateef', label: 'Font: Lateef' },
            ]}
          />
          <div className="flex items-center rounded-lg border border-[#D4AF6A]/20 bg-[#07111F]">
            {(['sm', 'md', 'lg'] as const).map((sz, idx) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`px-2 py-1 text-[11px] font-semibold ${
                  fontScale === sz ? 'text-[#D4AF6A]' : 'text-[#AAB5C3]'
                }`}
              >
                {idx === 0 ? 'A-' : idx === 1 ? 'A' : 'A+'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Canonical Arabic Display Card */}
      <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/35 bg-gradient-to-b from-[#0a1728] via-[#0e2136] to-[#07111F] px-4 py-6 text-center">
        {ayah ? (
          displayMode === 'words' ? (
            <div dir="rtl" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {ayah.words.map((w, idx) => {
                const isHighlighted = activeWord?.wordId === w.wordId;
                const timing = timings.find((t) => t.wordId === w.wordId);
                return (
                  <button
                    key={w.wordId}
                    type="button"
                    onClick={() => timing && seekTo(timing.startMs)}
                    className={`flex flex-col items-center rounded-xl border p-2 transition ${
                      isHighlighted
                        ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#FFD98E]'
                        : 'border-[#D4AF6A]/20 bg-[#07111F]/70 text-[#F5F1E8] hover:border-[#D4AF6A]/50'
                    }`}
                  >
                    <span className="text-[10px] text-[#AAB5C3]">#{idx + 1}</span>
                    <span
                      style={{ fontFamily: `'${arabicFont}', serif` }}
                      className="my-1 text-xl sm:text-2xl"
                    >
                      {w.tokenCanonical}
                    </span>
                    <span dir="ltr" className="font-mono text-[10px] text-[#AAB5C3]">
                      {timing
                        ? `${(timing.startMs / 1000).toFixed(2)}–${(timing.endMs / 1000).toFixed(2)}s`
                        : 'Unaligned'}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <div
                dir="rtl"
                style={{ fontFamily: `'${arabicFont}', serif` }}
                className={`flex flex-wrap items-center justify-center gap-x-2.5 gap-y-2 leading-relaxed text-[#F5F1E8] ${fontSizeClass}`}
              >
                {(() => {
                  const hasSeparateBismillah =
                    ayah.ayahNumber === 1 &&
                    ayah.surahNumber !== 1 &&
                    ayah.surahNumber !== 9 &&
                    ayah.words.length > 4 &&
                    normalizeArabicToken(ayah.words[0].tokenCanonical) === 'بسم' &&
                    normalizeArabicToken(ayah.words[1].tokenCanonical) === 'الله' &&
                    normalizeArabicToken(ayah.words[2].tokenCanonical) === 'الرحمن' &&
                    normalizeArabicToken(ayah.words[3].tokenCanonical) === 'الرحيم';
                  const bismillahWords = hasSeparateBismillah ? ayah.words.slice(0, 4) : [];
                  const verseWords = hasSeparateBismillah ? ayah.words.slice(4) : ayah.words;

                  const renderWordBtn = (w: (typeof ayah.words)[number]) => {
                    const isHighlighted = activeWord?.wordId === w.wordId;
                    const timing = timings.find((t) => t.wordId === w.wordId);
                    return (
                      <button
                        key={w.wordId}
                        type="button"
                        onClick={() => timing && seekTo(timing.startMs)}
                        title={
                          timing
                            ? `${(timing.startMs / 1000).toFixed(2)}s – ${(timing.endMs / 1000).toFixed(2)}s`
                            : 'Not aligned yet'
                        }
                        className={`rounded-lg px-2 py-0.5 transition-all ${
                          isHighlighted
                            ? 'bg-[#D4AF6A]/25 text-[#FFD98E] shadow-[0_0_16px_rgba(212,175,106,0.35)] ring-1 ring-[#D4AF6A]/60'
                            : 'hover:bg-[#101C2C]/80'
                        }`}
                      >
                        {w.tokenCanonical}
                      </button>
                    );
                  };

                  return (
                    <>
                      {bismillahWords.length > 0 && (
                        <div className="mb-1 flex w-full flex-wrap items-center justify-center gap-x-2 border-b border-[#D4AF6A]/20 pb-2 text-lg text-[#D4AF6A]">
                          {bismillahWords.map(renderWordBtn)}
                        </div>
                      )}
                      {verseWords.map(renderWordBtn)}
                    </>
                  );
                })()}
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[#D4AF6A]/50 text-xs text-[#D4AF6A]">
                  {ayah.ayahNumber}
                </span>
              </div>

              {displayMode === 'both' && (
                <p className="mt-3 text-xs text-[#AAB5C3] sm:text-sm">
                  {ayah.translationText || 'Translation not available for this Ayah.'}
                </p>
              )}
            </>
          )
        ) : (
          <p className="text-xs text-[#AAB5C3]">Select an Ayah to inspect canonical Arabic text.</p>
        )}
      </div>

      {/* Playback Controls */}
      {streamUrl && (
        <audio
          ref={audioRef}
          src={streamUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDurationMs(Math.round(d * 1000));
          }}
          onTimeUpdate={(e) => onTimeUpdateMs(Math.round(e.currentTarget.currentTime * 1000))}
          onEnded={() => setPlaying(false)}
        />
      )}

      {streamError && (
        <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-400/35 bg-amber-950/25 px-3 py-1.5 text-[11px] text-amber-200">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{streamError}</span>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/80 px-3 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous Ayah"
            onClick={onPrevAyah}
            disabled={!hasPrevAyah}
            className="rounded-lg p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-35"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={togglePlay}
            disabled={!streamUrl}
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D806A] text-[#F5F1E8] hover:bg-[#0f977d] disabled:opacity-40"
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 fill-current" />}
          </button>
          <button
            type="button"
            aria-label="Next Ayah"
            onClick={onNextAyah}
            disabled={!hasNextAyah}
            className="rounded-lg p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-35"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>

        <span className="font-mono text-[11px] text-[#F5F1E8]">
          {formatClock(currentTimeMs)} / {formatClock(effectiveDuration)}
        </span>

        <input
          type="range"
          aria-label="Seek audio timeline"
          min={0}
          max={effectiveDuration}
          value={Math.min(currentTimeMs, effectiveDuration)}
          onChange={(e) => seekTo(Number(e.target.value))}
          disabled={!streamUrl}
          className="h-1.5 flex-1 cursor-pointer accent-[#0D806A]"
        />

        <div className="flex items-center gap-2">
          <Volume2 className="h-3.5 w-3.5 text-[#AAB5C3]" />
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="h-1 w-14 cursor-pointer accent-[#0D806A]"
          />
          <select
            aria-label="Playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-1.5 py-0.5 text-[11px] text-[#F5F1E8]"
          >
            <option value={0.75}>0.75x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
          </select>
        </div>
      </div>

      {/* Real Decoded Waveform & Interactive Word Timeline */}
      <div className="mt-2.5 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-2.5">
        <div className="mb-1.5 flex items-center justify-between text-[10px] font-mono text-[#AAB5C3]">
          <span>{formatClock(ayahStartMs)}</span>
          <span>{formatClock(Math.round((ayahStartMs + ayahEndMs) / 2))}</span>
          <span>{formatClock(effectiveDuration)}</span>
        </div>

        {/* Waveform bars */}
        <div className="flex h-12 items-center gap-[2px] overflow-hidden rounded-lg bg-[#0a1626] px-2">
          {peaks.length > 0 ? (
            peaks.map((p, idx) => {
              const barMs = (idx / peaks.length) * effectiveDuration;
              const played = barMs <= currentTimeMs;
              return (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Seek to ${formatClock(barMs)}`}
                  onClick={() => seekTo(barMs)}
                  className={`flex-1 rounded-full transition-colors ${
                    played ? 'bg-[#D4AF6A]' : 'bg-[#0D806A]/65 hover:bg-[#0D806A]'
                  }`}
                  style={{ height: `${Math.round(p * 100)}%` }}
                />
              );
            })
          ) : (
            <div className="flex w-full items-center justify-center text-[11px] text-[#AAB5C3]">
              {streamUrl ? 'Decoding audio waveform...' : 'No audio waveform available'}
            </div>
          )}
        </div>

        {/* Word Blocks Strip */}
        <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1">
          <span className="shrink-0 text-[10px] font-medium text-[#AAB5C3]">
            Words ({ayah?.words.length ?? 0})
          </span>
          {(ayah?.words ?? []).map((w) => {
            const t = timings.find((item) => item.wordId === w.wordId);
            const active = activeWord?.wordId === w.wordId;
            return (
              <button
                key={w.wordId}
                type="button"
                onClick={() => t && seekTo(t.startMs)}
                className={`shrink-0 rounded-lg border px-2.5 py-1 font-arabic text-xs transition ${
                  active
                    ? 'border-[#D4AF6A] bg-[#D4AF6A] font-bold text-[#07111F]'
                    : 'border-[#D4AF6A]/25 bg-[#101C2C] text-[#F5F1E8] hover:border-[#D4AF6A]/60'
                }`}
              >
                {w.tokenCanonical}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
