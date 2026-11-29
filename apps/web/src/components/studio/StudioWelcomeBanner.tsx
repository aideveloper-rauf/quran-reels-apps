import { Clapperboard, Layers, Play, Plus, RefreshCw } from 'lucide-react';
import type { StudioSummaryStats } from '@quran-reels/shared-types';

interface StudioWelcomeBannerProps {
  stats: StudioSummaryStats | null;
  loading: boolean;
  onCreateNewVideo: () => void;
  onWatchDemo: () => void;
}

function formatStorage(bytes: number): string {
  if (bytes <= 0) return '0 MB';
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.1) return `${mb.toFixed(1)} MB`;
  const kb = bytes / 1024;
  return `${Math.max(1, Math.round(kb))} KB`;
}

export function StudioWelcomeBanner({
  stats,
  loading,
  onCreateNewVideo,
  onWatchDemo,
}: StudioWelcomeBannerProps) {
  const statCards = [
    {
      label: 'Total Projects',
      value: stats ? String(stats.totalProjects) : '0',
      icon: Clapperboard,
    },
    {
      label: 'Completed Videos',
      value: stats ? String(stats.completedVideos) : '0',
      icon: Play,
    },
    {
      label: 'Processing',
      value: stats ? String(stats.processingJobs) : '0',
      icon: RefreshCw,
    },
    {
      label: 'Storage Used',
      value: stats ? formatStorage(stats.storageUsedBytes) : '0 MB',
      icon: Layers,
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/45 bg-[#0A1626] p-6 shadow-xl md:p-8">
      <img
        src="/images/hero-arch-mosque.jpg"
        alt="Mosque twilight background"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-75"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/95 via-[#07111F]/65 to-[#07111F]/80"
      />

      <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
        {/* Left: Welcome Copy & CTAs */}
        <div className="space-y-4 lg:col-span-7">
          <h2 className="font-display text-2xl font-bold leading-tight text-[#F5F1E8] sm:text-3xl lg:text-4xl">
            Welcome to Your
            <br />
            <span className="text-[#D4AF6A]">Quran Video Studio</span>
          </h2>
          <p className="max-w-lg text-sm leading-relaxed text-[#CBD5E1]">
            Create beautiful Quran videos with authentic verses, synchronized recitations and
            professional designs.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onCreateNewVideo}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-5 py-2.5 text-sm font-bold text-[#07111F] shadow-lg transition hover:brightness-105"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create New Video
            </button>
            <button
              type="button"
              onClick={onWatchDemo}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/45 bg-[#101C2C]/90 px-5 py-2.5 text-sm font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A]"
            >
              <Play className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
              Watch Demo
            </button>
          </div>
        </div>

        {/* Right: 2x2 Authenticated Statistics Grid */}
        <div className="grid grid-cols-2 gap-3 lg:col-span-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.label}
                className="flex items-center gap-3 rounded-xl border border-[#D4AF6A]/30 bg-[#0A1727]/85 p-3.5 backdrop-blur-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] text-[#D4AF6A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  {loading ? (
                    <div className="h-6 w-12 animate-pulse rounded bg-slate-700/60" />
                  ) : (
                    <p className="text-xl font-bold tabular-nums text-[#F5F1E8]">{card.value}</p>
                  )}
                  <p className="text-[11px] text-[#AAB5C3]">{card.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
