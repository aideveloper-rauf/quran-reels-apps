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

const WAVEFORM_BARS = [35, 65, 45, 85, 55, 95, 70, 40, 80, 60, 90, 50, 75, 40, 60, 35];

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
      className="relative overflow-hidden bg-[#07111F] pb-16 pt-10 md:pb-24 md:pt-14"
    >
      {/* Background Mosque Sunset Image + Balanced Navy/Gold Scrim */}
      <img
        src="/images/hero-mosque.jpg"
        alt="Mosque silhouette at golden sunset"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/90 via-[#07111F]/40 to-[#07111F]/55"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#07111F]/45 via-transparent to-[#07111F]"
      />

      {/* Ornate Islamic Arch Pillar Framing Left/Right */}
      <svg
        aria-hidden="true"
        viewBox="0 0 80 500"
        className="pointer-events-none absolute inset-y-4 left-2 hidden h-[92%] w-16 text-[#D4AF6A]/45 xl:block"
        fill="none"
      >
        <path d="M60 490 V110 Q60 30 15 10" stroke="currentColor" strokeWidth="1.5" />
        <path d="M48 490 V120 Q48 48 15 28" stroke="currentColor" strokeWidth="1" opacity="0.6" />
        <circle cx="48" cy="140" r="6" stroke="currentColor" strokeWidth="1" />
        <rect x="38" y="450" width="24" height="32" rx="2" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 80 500"
        className="pointer-events-none absolute inset-y-4 right-2 hidden h-[92%] w-16 text-[#D4AF6A]/45 xl:block"
        fill="none"
      >
        <path d="M20 490 V110 Q20 30 65 10" stroke="currentColor" strokeWidth="1.5" />
        <path d="M32 490 V120 Q32 48 65 28" stroke="currentColor" strokeWidth="1" opacity="0.6" />
        <circle cx="32" cy="140" r="6" stroke="currentColor" strokeWidth="1" />
        <rect x="18" y="450" width="24" height="32" rx="2" stroke="currentColor" strokeWidth="1" />
      </svg>

      <div className="relative z-10 mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Column: Copy + CTAs */}
        <div className="space-y-6 lg:col-span-5">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#0D806A]/80 bg-[#0D806A]/30 px-3.5 py-1 text-xs font-semibold text-[#6ee7b7] backdrop-blur-sm">
            100% Free Quran Video Creator
          </span>

          <h1 className="font-display text-4xl font-bold leading-[1.12] tracking-tight text-[#F5F1E8] sm:text-5xl">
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
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/50 bg-[#101C2C]/90 px-5 py-3 text-sm font-semibold text-[#F5F1E8] backdrop-blur-sm transition hover:border-[#D4AF6A] hover:text-[#D4AF6A]"
            >
              <Play className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
              Watch Demo
            </button>
          </div>
        </div>

        {/* Center Column: 9:16 Phone Mockup with Sunrise Scene & Live Canonical Ayah */}
        <div className="flex justify-center lg:col-span-4">
          <div className="relative w-full max-w-[290px] rounded-[2.4rem] border-2 border-[#D4AF6A]/70 bg-[#07111F] p-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.65)]">
            <div className="relative flex aspect-[9/16] flex-col justify-between overflow-hidden rounded-[1.85rem] border border-[#D4AF6A]/30 bg-[#07111F] p-4">
              {/* Scenic Mountain Sunrise Background */}
              <img
                src="/images/phone-sunrise.jpg"
                alt="Golden hour mountain valley background"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/80"
              />

              {/* Top Dynamic Island & Edition Pill */}
              <div className="relative z-10 flex items-center justify-between">
                <span className="rounded-full border border-[#0D806A]/70 bg-[#07111F]/80 px-2 py-0.5 text-[9px] font-medium text-[#6ee7b7]">
                  {editionLabel}
                </span>
                <div className="h-3.5 w-16 rounded-full bg-black/80" aria-hidden="true" />
              </div>

              {/* Canonical Arabic Verse + Gold Active Word Box */}
              <div className="relative z-10 my-auto space-y-3 text-center">
                {heroAyah ? (
                  <>
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-2xl leading-[2.1] text-[#F5F1E8] drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
                    >
                      {words.map((w, idx) => (
                        <span
                          key={w.id}
                          className={`inline-block px-1.5 py-0.5 transition-all duration-200 ${
                            idx === activeWordIdx
                              ? 'rounded-lg border border-[#D4AF6A]/80 bg-[#D4AF6A]/20 text-[#D4AF6A] shadow-[0_0_14px_rgba(212,175,106,0.45)]'
                              : ''
                          }`}
                        >
                          {w.tokenCanonical}{' '}
                        </span>
                      ))}
                      <span className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#D4AF6A]/70 text-xs text-[#D4AF6A]">
                        ٦
                      </span>
                    </p>
                    <p className="text-xs font-medium leading-relaxed text-[#F5F1E8] drop-shadow">
                      {heroAyah.translationText ?? 'Indeed, with hardship [will be] ease.'}
                    </p>
                    <div className="inline-block rounded-full border border-[#D4AF6A]/50 bg-[#07111F]/85 px-3 py-1 text-[10px] font-semibold text-[#D4AF6A]">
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
              <div className="relative z-10 flex items-center gap-2.5 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F]/85 px-3 py-2 backdrop-blur-sm">
                <button
                  type="button"
                  aria-label={playing ? 'Pause word highlight preview' : 'Play word highlight preview'}
                  onClick={() => setPlaying((p) => !p)}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D4AF6A] text-[#07111F]"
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
                className="flex items-center gap-3.5 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C]/85 p-3.5 backdrop-blur-sm transition hover:border-[#D4AF6A] hover:bg-[#142337]"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/40 bg-[#07111F] text-[#D4AF6A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <span className="text-sm font-medium text-[#F5F1E8]">{step.label}</span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Curved Gold Arch Divider at bottom of Hero */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-1 left-0 right-0 h-10 overflow-hidden"
      >
        <svg viewBox="0 0 1440 60" preserveAspectRatio="none" className="h-full w-full">
          <path
            d="M0,60 Q720,0 1440,60 L1440,60 L0,60 Z"
            fill="#07111F"
            stroke="rgba(212,175,106,0.45)"
            strokeWidth="2"
          />
        </svg>
      </div>
    </section>
  );
}
