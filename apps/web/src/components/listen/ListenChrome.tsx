/** Listen & Read page chrome: top navigation, hero banner and the bottom audio player. */
import type { ReactNode } from 'react';
import { memo, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../BrandLogo.tsx';
import {
  Bookmark,
  BookOpenText,
  ChevronDown,
  Clapperboard,
  Globe,
  GraduationCap,
  ListMusic,
  Maximize,
  Minimize,
  MoreHorizontal,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Search,
  Share2,
  Shuffle,
  SkipBack,
  SkipForward,
  UserRound,
  Users,
  Volume1,
  Volume2,
  VolumeX,
  Loader2,
  type LucideIcon,
} from 'lucide-react';
import type { DiscoverReciter } from '@quran-reels/shared-types';
import { formatClock, LANGUAGE_PRESETS, STUDIO_AVAILABLE, type RepeatMode } from './listenData.ts';
import { useClockValue, type ListenPlayer } from './useListenPlayer.ts';

export const card = 'rounded-2xl border border-[#D4AF6A]/25 bg-[#0A1624]/90 shadow-[0_0_30px_rgba(0,0,0,0.25)]';

/** "Idrees Abkr" -> "IA", for reciters without a photo. */
export function initials(name: string) {
  const w = name.replace(/\(.*?\)/g, '').split(/[\s-]+/).filter((x) => !/^(al|el|as|ash|at|bin|ibn|abu)$/i.test(x));
  return ((w[0]?.[0] ?? '') + (w.length > 1 ? w[w.length - 1][0] : '')).toUpperCase();
}

export function ReciterAvatar({ reciter, className }: { reciter: DiscoverReciter | null; className: string }) {
  if (reciter?.imageUrl) return <img src={reciter.imageUrl} alt="" loading="lazy" className={`${className} object-cover`} />;
  return (
    <span className={`${className} flex items-center justify-center bg-[#102035] text-[#D4AF6A]`} aria-hidden="true">
      {reciter ? <span className="text-sm font-bold" data-no-translate>{initials(reciter.englishName)}</span> : <UserRound className="h-1/2 w-1/2" />}
    </span>
  );
}

/* ------------------------------------------------------------------------------------------ */

interface HeaderProps {
  active: 'quran' | 'learn';
  isAuthenticated: boolean;
  language: string;
  onLanguage: (code: string) => void;
  onSearch: () => void;
  onReciters: () => void;
  onPlaylists: () => void;
  onLearn: () => void;
  videosHref: string;
}

export function ListenHeader({ active, isAuthenticated, language, onLanguage, onSearch, onReciters, onPlaylists, onLearn, videosHref }: HeaderProps) {
  const [langOpen, setLangOpen] = useState(false);
  const [mobileNav, setMobileNav] = useState(false);
  const item = (on: boolean) =>
    `inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
      on ? 'border border-[#10B981]/70 bg-[#0D806A]/35 text-[#F5F1E8] shadow-[0_0_18px_rgba(16,185,129,0.25)]' : 'text-[#CBD5E1] hover:text-white'
    }`;
  const nav = (
    <>
      <Link to="/quran" className={item(active === 'quran')} aria-current={active === 'quran' ? 'page' : undefined}>
        <BookOpenText className="h-4 w-4" /> Quran
      </Link>
      <button type="button" onClick={onReciters} className={item(false)}>
        <Users className="h-4 w-4" /> Reciters
      </button>
      <button type="button" onClick={onPlaylists} className={item(false)}>
        <ListMusic className="h-4 w-4" /> Playlists
      </button>
      <Link to={videosHref} className={item(false)}>
        <Clapperboard className="h-4 w-4" /> Quran Videos
      </Link>
      <button type="button" onClick={onLearn} className={item(active === 'learn')}>
        <GraduationCap className="h-4 w-4" /> Learn Quran
      </button>
    </>
  );
  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] border-b border-[#D4AF6A]/15 bg-[#050D18]/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1680px] items-center gap-3 px-3 py-2.5 sm:px-5">
        <Link to="/" aria-label="Quran Studio home" className="flex min-w-0 shrink-0 items-center">
          <BrandLogo className="h-10 sm:h-12" />
        </Link>
        <nav className="mx-auto hidden items-center gap-1 xl:flex" aria-label="Quran navigation">
          {nav}
        </nav>
        <div className="ms-auto flex shrink-0 items-center gap-1.5 sm:gap-2 xl:ms-0">
          <button type="button" aria-label="Search the Quran" onClick={onSearch} className="rounded-xl p-2 text-[#CBD5E1] hover:bg-white/5 hover:text-white">
            <Search className="h-5 w-5" />
          </button>
          <div className="relative">
            <button
              type="button"
              aria-label="Translation language"
              onClick={() => setLangOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 px-2.5 py-2 text-sm font-semibold text-[#CBD5E1] hover:text-white"
            >
              <Globe className="h-4 w-4" /> {language.toUpperCase()} <ChevronDown className="hidden h-3.5 w-3.5 sm:block" />
            </button>
            {langOpen && (
              <div className="absolute right-0 z-50 mt-1 w-52 overflow-hidden rounded-xl border border-[#D4AF6A]/30 bg-[#0B1726] py-1 shadow-2xl">
                <p className="px-3 pb-1 pt-1.5 text-[10px] uppercase tracking-wide text-[#8FA0B5]">Translation language</p>
                {LANGUAGE_PRESETS.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => {
                      onLanguage(l.code);
                      setLangOpen(false);
                    }}
                    className={`block w-full px-3 py-1.5 text-start text-sm hover:bg-white/5 ${language === l.code ? 'text-[#D4AF6A]' : 'text-[#CBD5E1]'}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!STUDIO_AVAILABLE ? null : isAuthenticated ? (
            <Link to="/app/studio" className="hidden rounded-xl border border-[#10B981]/70 px-3.5 py-2 text-sm font-semibold text-[#6EE7B7] hover:bg-[#0D806A]/20 sm:inline-flex">
              Open Studio
            </Link>
          ) : (
            <Link to="/login" aria-label="Sign in" className="inline-flex items-center gap-1.5 rounded-xl border border-[#10B981]/70 px-2.5 py-2 text-sm font-semibold text-[#6EE7B7] hover:bg-[#0D806A]/20 sm:px-3.5">
              <UserRound className="h-4 w-4" /> <span className="hidden sm:inline">Sign In</span>
            </Link>
          )}
          <button type="button" aria-label="Menu" onClick={() => setMobileNav((v) => !v)} className="rounded-xl p-2 text-[#CBD5E1] hover:bg-white/5 xl:hidden">
            <MoreHorizontal className="h-5 w-5" />
          </button>
        </div>
      </div>
      {mobileNav && (
        <nav className="flex flex-wrap gap-1 border-t border-[#D4AF6A]/10 px-3 py-2 xl:hidden" onClick={() => setMobileNav(false)} aria-label="Quran navigation">
          {nav}
        </nav>
      )}
    </header>
  );
}

/* ------------------------------------------------------------------------------------------ */

export function ListenHero({
  onBookmark,
  bookmarked,
  onShare,
  onMore,
  title,
  subtitle,
  extra = [],
}: {
  onBookmark: () => void;
  bookmarked: boolean;
  onShare: () => void;
  onMore: () => void;
  title?: ReactNode;
  subtitle?: string;
  extra?: { label: string; icon: LucideIcon; onClick: () => void; on: boolean }[];
}) {
  return (
    <section className="relative overflow-hidden">
      <img
        src="/images/hero-arch-mosque.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-full object-cover opacity-80 sm:w-[80%]"
        style={{ objectPosition: '30% 46%', maskImage: 'linear-gradient(to right, transparent 0%, black 28%, black 78%, transparent 100%)' }}
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#050D18]" />
      <div className="relative mx-auto flex max-w-[1680px] items-start justify-between gap-4 px-3 pb-3 pt-4 sm:px-5 sm:pt-6">
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mb-1 text-sm text-[#C8D2DC]">
            <a href="/" className="hover:text-white">Home</a> <span aria-hidden="true">/</span> <span className="text-[#F5D27A]">{typeof title === 'string' ? title : 'Quran'}</span>
          </nav>
          <h1 className="font-serif text-3xl font-bold tracking-tight text-[#F5F1E8] sm:text-[44px]">
            {title ?? (
              <>
                Quran Listen <span className="text-[#D4AF6A]">&amp; Read</span>
              </>
            )}
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-[#CBD5E1] sm:text-base">
            {subtitle ?? 'Read the Holy Quran, listen to beautiful recitations, and follow the verses with real-time synchronization.'}
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5 sm:gap-2">
          {[
            { label: bookmarked ? 'Remove bookmark' : 'Bookmark this ayah', icon: Bookmark, onClick: onBookmark, on: bookmarked },
            { label: 'Share', icon: Share2, onClick: onShare, on: false },
            ...extra,
            { label: 'More', icon: MoreHorizontal, onClick: onMore, on: false },
          ].map((b) => (
            <button
              key={b.label}
              type="button"
              aria-label={b.label}
              title={b.label}
              onClick={b.onClick}
              className="flex h-9 w-9 items-center justify-center rounded-xl sm:h-11 sm:w-11 border border-[#D4AF6A]/30 bg-[#0A1624]/80 text-[#F5F1E8] backdrop-blur hover:border-[#D4AF6A]/70"
            >
              <b.icon className={`h-5 w-5 ${b.on ? 'fill-[#D4AF6A] text-[#D4AF6A]' : ''}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------ */

/** Decorative waveform (seeded per surah) that doubles as the seek bar. */
const Waveform = memo(function Waveform({ seed, player }: { seed: number; player: ListenPlayer }) {
  const bars = useMemo(() => {
    let x = seed * 9301 + 49297;
    return Array.from({ length: 96 }, (_, i) => {
      x = (x * 9301 + 49297) % 233280;
      const r = x / 233280;
      const envelope = 0.35 + 0.65 * Math.abs(Math.sin((i / 96) * Math.PI * 3 + seed));
      return Math.max(0.12, Math.min(1, r * envelope + 0.08));
    });
  }, [seed]);
  const pct = useClockValue(player, (s) => (s.duration > 0 ? Math.min(100, (s.time / s.duration) * 100) : 0));
  const duration = useClockValue(player, (s) => s.duration);
  const seekFromEvent = (clientX: number, el: HTMLElement) => {
    if (!duration) return;
    const box = el.getBoundingClientRect();
    player.seek(((clientX - box.left) / box.width) * duration);
  };
  const row = (color: string) => (
    <div className="flex h-full w-full items-center gap-px sm:gap-[2px]">
      {bars.map((h, i) => (
        <span key={i} className={`w-full rounded-full ${color}`} style={{ height: `${h * 100}%` }} />
      ))}
    </div>
  );
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Seek"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round((pct / 100) * duration)}
      onClick={(e) => seekFromEvent(e.clientX, e.currentTarget)}
      onKeyDown={(e) => {
        const t = player.clock.get().time;
        if (e.key === 'ArrowRight') player.seek(t + 5);
        if (e.key === 'ArrowLeft') player.seek(t - 5);
      }}
      className="relative h-9 min-w-0 flex-1 cursor-pointer overflow-hidden"
    >
      <div className="absolute inset-0">{row('bg-slate-600/60')}</div>
      <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - pct}% 0 0)` }}>
        {row('bg-gradient-to-t from-[#0D806A] to-[#34D399]')}
      </div>
    </div>
  );
});

function TimeLabel({ player }: { player: ListenPlayer }) {
  const time = useClockValue(player, (s) => Math.floor(s.time));
  const duration = useClockValue(player, (s) => Math.floor(s.duration));
  return (
    <span className="shrink-0 font-mono text-xs tabular-nums text-[#CBD5E1]">
      {formatClock(time)} / {formatClock(duration)}
    </span>
  );
}

interface PlayerBarProps {
  player: ListenPlayer;
  reciter: DiscoverReciter | null;
  reciterLabel: string;
  surah: number;
  repeat: RepeatMode;
  shuffle: boolean;
  volume: number;
  fullscreen: boolean;
  onReciter: () => void;
  onPrev: () => void;
  onNext: () => void;
  onRepeat: () => void;
  onShuffle: () => void;
  onVolume: (v: number) => void;
  onFullscreen: () => void;
}

export function ListenPlayerBar(p: PlayerBarProps) {
  const [lastVolume, setLastVolume] = useState(0.85);
  const VolumeIcon = p.volume === 0 ? VolumeX : p.volume < 0.5 ? Volume1 : Volume2;
  const ctrl = 'rounded-full p-2 text-[#CBD5E1] transition hover:bg-white/5 hover:text-white';
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D4AF6A]/20 bg-[#060E1A]/95 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      {/* Phones: full-width progress on its own row. */}
      <div className="flex items-center gap-3 px-4 pt-2 sm:hidden">
        <Waveform seed={p.surah} player={p.player} />
        <TimeLabel player={p.player} />
      </div>
      <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-2 px-3 pb-2 pt-1 sm:justify-start sm:gap-4 sm:px-5 sm:py-2">
        <button
          type="button"
          onClick={p.onReciter}
          className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl border border-slate-700/70 bg-[#0A1624] py-1.5 ps-1.5 pe-3 hover:border-[#D4AF6A]/50"
        >
          <ReciterAvatar reciter={p.reciter} className="h-9 w-9 shrink-0 rounded-full" />
          <span className="hidden max-w-[150px] truncate text-sm font-semibold text-[#F5F1E8] sm:block">{p.reciterLabel}</span>
          <ChevronDown className="hidden h-4 w-4 text-[#AAB5C3] sm:block" />
        </button>

        <div className="flex flex-1 items-center justify-evenly gap-1 sm:flex-none sm:justify-start sm:gap-2">
          <button type="button" aria-label={p.shuffle ? 'Shuffle on' : 'Shuffle off'} aria-pressed={p.shuffle} onClick={p.onShuffle} className={`${ctrl} ${p.shuffle ? 'text-[#34D399]' : ''}`}>
            <Shuffle className="h-5 w-5" />
          </button>
          <button type="button" aria-label="Previous surah" onClick={p.onPrev} className={ctrl}>
            <SkipBack className="h-5 w-5 fill-current" />
          </button>
          <button
            type="button"
            aria-label={p.player.isPlaying ? 'Pause' : 'Play'}
            onClick={p.player.toggle}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_22px_rgba(16,185,129,0.45)] hover:brightness-110"
          >
            {p.player.loading && !p.player.isPlaying ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : p.player.isPlaying ? (
              <Pause className="h-5 w-5 fill-current" />
            ) : (
              <Play className="ml-0.5 h-5 w-5 fill-current" />
            )}
          </button>
          <button type="button" aria-label="Next surah" onClick={p.onNext} className={ctrl}>
            <SkipForward className="h-5 w-5 fill-current" />
          </button>
          <button
            type="button"
            aria-label={`Repeat: ${p.repeat}`}
            title={p.repeat === 'none' ? 'No repeat' : p.repeat === 'ayah' ? 'Repeat ayah' : p.repeat === 'surah' ? 'Repeat surah' : 'Repeat range'}
            onClick={p.onRepeat}
            className={`${ctrl} ${p.repeat !== 'none' ? 'text-[#34D399]' : ''}`}
          >
            {p.repeat === 'ayah' ? <Repeat1 className="h-5 w-5" /> : <Repeat className="h-5 w-5" />}
          </button>
        </div>

        <div className="hidden min-w-0 flex-1 items-center gap-4 sm:flex">
          <Waveform seed={p.surah} player={p.player} />
          <TimeLabel player={p.player} />
        </div>

        <div className="hidden shrink-0 items-center gap-2 md:flex">
          <button
            type="button"
            aria-label={p.volume === 0 ? 'Unmute' : 'Mute'}
            onClick={() => {
              if (p.volume === 0) p.onVolume(lastVolume || 0.85);
              else {
                setLastVolume(p.volume);
                p.onVolume(0);
              }
            }}
            className={ctrl}
          >
            <VolumeIcon className="h-5 w-5" />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={p.volume}
            aria-label="Volume"
            onChange={(e) => p.onVolume(Number(e.target.value))}
            className="w-28 accent-[#10B981] lg:w-40"
          />
        </div>
        <button type="button" aria-label={p.fullscreen ? 'Exit full screen' : 'Full screen'} onClick={p.onFullscreen} className={`${ctrl} hidden sm:block`}>
          {p.fullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
        </button>
      </div>
    </div>
  );
}
