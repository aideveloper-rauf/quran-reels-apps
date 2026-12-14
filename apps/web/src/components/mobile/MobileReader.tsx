/**
 * Phone reader chrome (below 768px), after the Quran Studio app design: compact surah header with
 * the listening-mode switch, and the audio player that sits above the bottom tabs.
 */
import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronLeft, Loader2, Pause, Play, Repeat, Repeat1, Settings, Share, SkipBack, SkipForward } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { formatClock, type ListenMode, type RepeatMode } from '../listen/listenData.ts';
import { useClockValue, type ListenPlayer } from '../listen/useListenPlayer.ts';

const MODES: Array<{ id: ListenMode; label: string }> = [
  { id: 'word', label: 'Word by Word' },
  { id: 'ayah', label: 'Ayah by Ayah' },
  { id: 'audio', label: 'Audio Only' },
];

interface HeaderProps {
  meta: QuranSurah | null;
  surahNumber: number;
  mode: ListenMode;
  memorize: boolean;
  onMode: (mode: ListenMode) => void;
  onOpenList: () => void;
  onShare: () => void;
}

export function MobileReaderHeader({ meta, surahNumber, mode, memorize, onMode, onOpenList, onShare }: HeaderProps) {
  const navigate = useNavigate();
  const round = 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[#0B2C23]/80 text-[#F5F1E8] active:scale-95';
  return (
    <header className="sticky top-0 z-30 bg-[#03140F]/95 px-3 pb-2 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur-md">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label="Back to home"
          onClick={() => navigate('/')}
          className={round}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={onOpenList} className="min-w-0 flex-1 text-center" aria-label="Choose a surah">
          <span className="flex items-center justify-center gap-1 text-lg font-bold leading-tight text-[#F5F1E8]">
            <span className="truncate">{meta?.nameTransliteration ?? `Surah ${surahNumber}`}</span>
            <ChevronDown className="h-4 w-4 shrink-0 text-[#D4AF6A]" />
          </span>
          <span className="block truncate text-[13px] text-[#B5C4BF]">
            {meta ? `${meta.nameEnglish} • ${meta.ayahCount} Ayahs` : '…'}
            {memorize ? ' • Memorize' : ''}
          </span>
        </button>
        <button type="button" aria-label="Share" onClick={onShare} className={round}>
          <Share className="h-[18px] w-[18px]" />
        </button>
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="tablist" aria-label="Listening mode">
        {MODES.map((m) => {
          const on = m.id === mode;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onMode(m.id)}
              className={`rounded-full border px-2 py-1.5 text-[13px] font-semibold transition ${
                on ? 'border-[#34D399]/60 bg-gradient-to-b from-[#16A57B] to-[#0B6B52] text-white shadow-[0_0_14px_rgba(16,185,129,0.35)]' : 'border-[#1F5C49]/80 bg-[#0A2A21]/70 text-[#D5DDD9]'
              }`}
            >
              {m.label}
            </button>
          );
        })}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------------------------------ */

function SeekBar({ player }: { player: ListenPlayer }) {
  const time = useClockValue(player, (s) => Math.floor(s.time));
  const duration = useClockValue(player, (s) => s.duration);
  const pct = useClockValue(player, (s) => (s.duration > 0 ? Math.min(100, (s.time / s.duration) * 100) : 0));
  const trackRef = useRef<HTMLDivElement | null>(null);
  const seekAt = (clientX: number) => {
    const el = trackRef.current;
    if (!el || !duration) return;
    const box = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === 'rtl';
    const f = (clientX - box.left) / box.width;
    player.seek(Math.max(0, Math.min(1, rtl ? 1 - f : f)) * duration);
  };
  return (
    <div className="px-5 pt-2">
      <p className="mb-1 font-mono text-xs tabular-nums text-[#C8D3CF]">
        {formatClock(time)} / {formatClock(Math.floor(duration))}
      </p>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Seek"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={time}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          seekAt(e.clientX);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) seekAt(e.clientX);
        }}
        onKeyDown={(e) => {
          const fwd = getComputedStyle(e.currentTarget).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
          if (e.key === fwd) player.seek(time + 5);
          else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') player.seek(time - 5);
        }}
        className="relative flex h-5 touch-none items-center"
      >
        <div className="h-1.5 w-full rounded-full bg-[#2B463F]" />
        <div className="absolute start-0 h-1.5 rounded-full bg-gradient-to-r from-[#0D806A] to-[#34D399] rtl:bg-gradient-to-l" style={{ width: `${pct}%` }} />
        <div className="absolute h-4 w-4 -translate-x-1/2 rounded-full bg-white shadow-[0_0_10px_rgba(255,255,255,0.5)] rtl:translate-x-1/2" style={{ insetInlineStart: `${pct}%` }} />
      </div>
    </div>
  );
}

interface PlayerProps {
  player: ListenPlayer;
  repeat: RepeatMode;
  onPrev: () => void;
  onNext: () => void;
  onRepeat: () => void;
  onSettings: () => void;
}

export function MobilePlayer({ player, repeat, onPrev, onNext, onRepeat, onSettings }: PlayerProps) {
  const ctrl = 'flex h-11 w-11 items-center justify-center rounded-full text-[#F5F1E8] active:bg-white/10';
  return (
    <div className="border-b border-white/5">
      <SeekBar player={player} />
      <div className="flex items-center justify-between px-5 pb-2 pt-1">
        <button type="button" aria-label={`Repeat: ${repeat}`} onClick={onRepeat} className={`${ctrl} ${repeat !== 'none' ? 'text-[#34D399]' : ''}`}>
          {repeat === 'ayah' ? <Repeat1 className="h-6 w-6" /> : <Repeat className="h-6 w-6" />}
        </button>
        <button type="button" aria-label="Previous surah" onClick={onPrev} className={ctrl}>
          <SkipBack className="h-6 w-6 fill-current" />
        </button>
        <button
          type="button"
          aria-label={player.isPlaying ? 'Pause' : 'Play'}
          onClick={player.toggle}
          className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#34D399]/50 bg-gradient-to-b from-[#16A57B] to-[#0B6B52] text-white shadow-[0_0_22px_rgba(16,185,129,0.5)] active:scale-95"
        >
          {player.loading && !player.isPlaying ? (
            <Loader2 className="h-6 w-6 animate-spin" />
          ) : player.isPlaying ? (
            <Pause className="h-6 w-6 fill-current" />
          ) : (
            <Play className="ml-0.5 h-6 w-6 fill-current" />
          )}
        </button>
        <button type="button" aria-label="Next surah" onClick={onNext} className={ctrl}>
          <SkipForward className="h-6 w-6 fill-current" />
        </button>
        <button type="button" aria-label="Settings" onClick={onSettings} className={`${ctrl} text-[#D4AF6A]`}>
          <Settings className="h-6 w-6" />
        </button>
      </div>
    </div>
  );
}
