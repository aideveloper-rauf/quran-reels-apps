import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Layers,
  Mic,
  Pause,
  Play,
  Share2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';

interface HeroSectionProps {
  heroAyah: QuranAyah | null;
  editionLabel: string;
  onWatchDemo: () => void;
}

const HIGHLIGHTS = [
  'Verified Quran Text',
  'Multilingual Translations',
  'Word-by-Word Highlighting',
  'Ready-Made Templates',
  'Built-in & Upload Recitations',
  'Easy Video Editing',
];

const QUICK_STEPS = [
  { icon: BookOpen, label: 'Select Quran Verses', to: '/app/studio/new?method=quran' },
  { icon: Mic, label: 'Choose Recitation (or Upload Your Own)', to: '/app/studio?section=recitations' },
  { icon: Layers, label: 'Apply Template & Customize', to: '/app/studio?section=templates' },
  { icon: Share2, label: 'Export & Share (Reels, TikTok, etc.)', to: '/app/studio?section=exports' },
];

const WAVEFORM_BARS = [30, 60, 40, 85, 50, 95, 70, 40, 80, 60, 90, 45, 75, 35, 60, 30];

export function HeroSection({ heroAyah, editionLabel, onWatchDemo }: HeroSectionProps) {
  const [playing, setPlaying] = useState(true);
  const [activeWordIdx, setActiveWordIdx] = useState(0);

  const words = heroAyah?.words ?? [];

  useEffect(() => {
    if (!playing || words.length === 0) return;
    const timer = window.setInterval(() => {
      setActiveWordIdx((prev) => (prev + 1) % words.length);
    }, 900);
    return () => window.clearInterval(timer);
  }, [playing, words.length]);

  return (
    <section
      id="top"
      className="relative overflow-hidden bg-[#07111F] pb-14 pt-8 md:pb-20 md:pt-12"
    >
      {/* Ornate Archways + Glowing Mosque Sunset Background */}
      <img
        src="/images/hero-arch-mosque.jpg"
        alt="Islamic archways framing a golden sunset mosque"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-90"
      />
      {/* Gentle left-side readability scrim; keep mosque & archways clearly visible */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/85 via-[#07111F]/35 to-[#07111F]/50"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07111F]/40 via-transparent to-[#07111F]/90"
      />

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Column: Copy + CTAs */}
        <div className="space-y-5 lg:col-span-6">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#0D806A]/85 bg-[#0D806A]/35 px-3.5 py-1 text-xs font-semibold text-[#6ee7b7] backdrop-blur-sm">
            100% Free Quran Video Creator
          </span>

          <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#F5F1E8] sm:text-5xl lg:text-[3.25rem]">
            Create Beautiful
            <br />
            <span className="text-[#D4AF6A]">Quran Videos</span> in Minutes
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-[#CBD5E1]">
            AI-assisted, Quran-accurate video creation for Instagram Reels, TikTok, Facebook Reels,
            YouTube Shorts and more.
          </p>

          <ul className="grid grid-cols-1 gap-2.5 text-sm text-[#F5F1E8] sm:grid-cols-2">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0D806A]" aria-hidden="true" />
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/studio"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-5 py-3 text-sm font-bold text-[#07111F] shadow-lg transition hover:brightness-105"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Create Quran Video Free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={onWatchDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/55 bg-[#0B1726]/85 px-5 py-3 text-sm font-semibold text-[#F5F1E8] backdrop-blur-sm transition hover:border-[#D4AF6A] hover:text-[#D4AF6A]"
            >
              <Play className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
              Watch Demo
            </button>
          </div>
        </div>

        {/* Center Column: 9:16 Phone Mockup */}
        <div className="flex justify-center lg:col-span-3">
          <div className="relative w-full max-w-[275px] rounded-[2.3rem] border-2 border-[#D4AF6A]/75 bg-[#07111F] p-2 shadow-[0_24px_60px_rgba(0,0,0,0.75)]">
            <div className="relative flex aspect-[9/16] flex-col justify-between overflow-hidden rounded-[1.8rem] border border-[#D4AF6A]/30 bg-[#07111F] p-4">
              <img
                src="/images/phone-sunrise.jpg"
                alt="Golden hour mountain valley background"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-black/35 to-black/80"
              />

              {/* Clean Dynamic Island */}
              <div className="relative z-10 flex justify-center pt-0.5">
                <div className="h-4 w-20 rounded-full bg-black/85" aria-hidden="true" />
              </div>

              {/* Canonical Arabic Verse + Gold Active Word Box */}
              <div className="relative z-10 my-auto space-y-3 text-center">
                {heroAyah ? (
                  <>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-[1.6rem] leading-[2.05] text-[#F5F1E8] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]"
                    >
                      {words.map((w, idx) => (
                        <span
                          key={w.id}
                          className={`inline-block px-1.5 py-0.5 transition-all duration-200 ${
                            idx === activeWordIdx
                              ? 'rounded-lg border border-[#D4AF6A]/85 bg-[#D4AF6A]/20 text-[#D4AF6A] shadow-[0_0_16px_rgba(212,175,106,0.5)]'
                              : ''
                          }`}
                        >
                          {w.tokenCanonical}{' '}
                        </span>
                      ))}
                      <span className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#D4AF6A]/80 text-xs text-[#D4AF6A]">
                        ٦
                      </span>
                    </p>
                    <p className="text-xs font-medium leading-relaxed text-[#F5F1E8] drop-shadow">
                      {heroAyah.translationText ?? 'Indeed, with hardship [will be] ease.'}
                    </p>
                    <div
                      title={`Verified canonical edition: ${editionLabel}`}
                      className="inline-block rounded-full border border-[#D4AF6A]/55 bg-[#07111F]/85 px-3 py-1 text-[10px] font-semibold text-[#D4AF6A]"
                    >
                      Surah Ash-Sharh ({heroAyah.surahNumber}:{heroAyah.ayahNumber})
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#AAB5C3]">
                    Connect to the Quran API to load verified canonical Uthmani text.
                  </p>
                )}
              </div>

              {/* Mini Player Controls + Gold Waveform */}
              <div className="relative z-10 flex items-center gap-2 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F]/85 px-2.5 py-2 backdrop-blur-sm">
                <button
                  type="button"
                  aria-label={playing ? 'Pause word highlight preview' : 'Play word highlight preview'}
                  onClick={() => setPlaying((p) => !p)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/70 bg-[#07111F] text-[#D4AF6A]"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <div className="flex h-5 flex-1 items-center gap-0.5" aria-hidden="true">
                  {WAVEFORM_BARS.map((height, i) => (
                    <span
                      key={i}
                      className={`w-1 rounded-full transition-colors ${
                        i <= Math.floor(((activeWordIdx + 1) / Math.max(1, words.length)) * WAVEFORM_BARS.length)
                          ? 'bg-[#D4AF6A]'
                          : 'bg-[#AAB5C3]/35'
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  ))}
                </div>
                <span className="text-[10px] tabular-nums text-[#AAB5C3]">0:12 / 0:30</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: 4 Quick Action Cards */}
        <div className="space-y-3 lg:col-span-3">
          {QUICK_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <Link
                key={step.label}
                to={step.to}
                className="flex items-center gap-3.5 rounded-xl border border-[#D4AF6A]/35 bg-[#0B1726]/85 p-3.5 backdrop-blur-sm transition hover:border-[#D4AF6A] hover:bg-[#102033]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/45 bg-[#07111F] text-[#D4AF6A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-medium text-[#F5F1E8]">{step.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Curved Gold Arch Divider with Corner Geometric Lattice Spandrels */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-0.5 left-0 right-0 z-20 h-16 overflow-hidden"
      >
        <svg viewBox="0 0 1440 80" preserveAspectRatio="none" className="h-full w-full">
          <defs>
            <pattern id="gold-lattice" width="24" height="24" patternUnits="userSpaceOnUse">
              <path
                d="M12 0 L24 12 L12 24 L0 12 Z M12 4 L20 12 L12 20 L4 12 Z"
                fill="none"
                stroke="rgba(212,175,106,0.38)"
                strokeWidth="0.9"
              />
            </pattern>
          </defs>
          {/* Left & Right Lattice Spandrels */}
          <path d="M0,0 L260,0 Q120,25 0,80 Z" fill="url(#gold-lattice)" />
          <path d="M1440,0 L1180,0 Q1320,25 1440,80 Z" fill="url(#gold-lattice)" />
          {/* Curved Section Fill & Gold Arch Stroke */}
          <path d="M0,80 Q720,-12 1440,80 L1440,80 L0,80 Z" fill="#07111F" />
          <path
            d="M0,80 Q720,-12 1440,80"
            fill="none"
            stroke="rgba(212,175,106,0.75)"
            strokeWidth="2"
          />
        </svg>
      </div>
    </section>
  );
}
