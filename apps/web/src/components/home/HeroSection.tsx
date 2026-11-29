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
  { icon: BookOpen, label: 'Select Quran Verses', to: '/studio?tab=wizard' },
  { icon: Mic, label: 'Choose Recitation (or Upload Your Own)', to: '/studio?tab=alignment' },
  { icon: Layers, label: 'Apply Template & Customize', to: '/studio?tab=wizard' },
  { icon: Share2, label: 'Export & Share (Reels, TikTok, etc.)', to: '/studio?tab=render' },
];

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
      className="relative overflow-hidden border-b border-[#D4AF6A]/20 bg-[#07111F] islamic-lattice-bg"
    >
      {/* Subtle radial glow behind phone */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-1/4 top-12 h-96 w-96 rounded-full bg-[#0D806A]/15 blur-3xl"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-12 sm:px-6 md:py-16 lg:grid-cols-12 lg:px-8">
        {/* Left Column: Copy + CTAs */}
        <div className="space-y-6 lg:col-span-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#0D806A]/60 bg-[#0D806A]/20 px-3.5 py-1 text-xs font-semibold text-[#6ee7b7]">
            100% Free Quran Video Creator
          </span>

          <h1 className="font-display text-4xl font-bold leading-tight tracking-tight text-[#F5F1E8] sm:text-5xl">
            Create Beautiful{' '}
            <span className="text-[#D4AF6A]">Quran Videos</span> in Minutes
          </h1>

          <p className="text-base leading-relaxed text-[#AAB5C3]">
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
              className="inline-flex items-center gap-2 rounded-xl bg-[#D4AF6A] px-5 py-3 text-sm font-bold text-[#07111F] shadow-lg transition hover:bg-[#e2c285]"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Create Quran Video Free
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>

            <button
              type="button"
              onClick={onWatchDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/45 bg-[#101C2C] px-5 py-3 text-sm font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A] hover:text-[#D4AF6A]"
            >
              <Play className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
              Watch Demo
            </button>
          </div>
        </div>

        {/* Center Column: 9:16 Phone Mockup with Live Canonical Ayah */}
        <div className="flex justify-center lg:col-span-4">
          <div className="relative w-full max-w-[290px] rounded-[2.2rem] border-2 border-[#D4AF6A]/60 bg-[#07111F] p-2.5 shadow-2xl">
            <div className="relative flex aspect-[9/16] flex-col justify-between overflow-hidden rounded-[1.7rem] border border-[#D4AF6A]/25 bg-gradient-to-b from-[#17283D] via-[#0B1726] to-[#07111F] p-5">
              {/* Top Notch & Edition Pill */}
              <div className="flex items-center justify-between">
                <span className="rounded-full border border-[#0D806A]/60 bg-[#0D806A]/25 px-2 py-0.5 text-[10px] font-medium text-[#6ee7b7]">
                  {editionLabel}
                </span>
                <div className="h-2.5 w-14 rounded-full bg-black/50" aria-hidden="true" />
              </div>

              {/* Canonical Arabic Verse */}
              <div className="my-auto space-y-4 text-center">
                {heroAyah ? (
                  <>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-2xl leading-[2.1] text-[#F5F1E8]"
                    >
                      {words.map((w, idx) => (
                        <span
                          key={w.id}
                          className={`inline-block px-1 transition-colors duration-200 ${
                            idx === activeWordIdx
                              ? 'rounded bg-[#D4AF6A]/20 text-[#D4AF6A]'
                              : ''
                          }`}
                        >
                          {w.tokenCanonical}{' '}
                        </span>
                      ))}
                    </p>
                    {heroAyah.translationText && (
                      <p className="text-xs leading-relaxed text-[#AAB5C3]">
                        {heroAyah.translationText}
                      </p>
                    )}
                    <div className="inline-block rounded-full border border-[#D4AF6A]/40 bg-[#101C2C]/90 px-3 py-1 text-[11px] font-medium text-[#D4AF6A]">
                      Surah Ash-Sharh ({heroAyah.surahNumber}:{heroAyah.ayahNumber})
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#AAB5C3]">
                    Connect to the Quran API to load verified canonical Uthmani text.
                  </p>
                )}
              </div>

              {/* Mini Player Controls */}
              <div className="flex items-center gap-3 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F]/80 px-3 py-2">
                <button
                  type="button"
                  aria-label={playing ? 'Pause word highlight preview' : 'Play word highlight preview'}
                  onClick={() => setPlaying((p) => !p)}
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-[#D4AF6A] text-[#07111F]"
                >
                  {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                </button>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#101C2C]">
                  <div
                    className="h-full bg-[#D4AF6A] transition-all duration-300"
                    style={{
                      width: words.length
                        ? `${Math.round(((activeWordIdx + 1) / words.length) * 100)}%`
                        : '30%',
                    }}
                  />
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
                className="flex items-center gap-3.5 rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C]/90 p-3.5 transition hover:border-[#D4AF6A] hover:bg-[#142337]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] text-[#D4AF6A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-medium text-[#F5F1E8]">{step.label}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
