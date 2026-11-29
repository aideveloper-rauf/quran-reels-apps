import { Clapperboard, Clock, FileVideo, Film, Layers, Monitor, Ratio } from 'lucide-react';
import type { ProjectSetupSettings } from '@quran-reels/shared-types';

interface ProjectSummaryCardProps {
  title: string;
  durationSec: number;
  settings: ProjectSetupSettings;
}

const METHOD_LABELS: Record<ProjectSetupSettings['creationMethod'], string> = {
  scratch: 'Start from Scratch',
  template: 'Start with Template',
  recitation: 'Use My Recitation',
  quran: 'Start with Quran',
};

const ASPECT_LABELS: Record<ProjectSetupSettings['aspectRatio'], string> = {
  '9:16': '9:16 (Portrait)',
  '1:1': '1:1 (Square)',
  '16:9': '16:9 (Landscape)',
};

export function getOutputDimensions(
  aspectRatio: ProjectSetupSettings['aspectRatio'],
  resolution: ProjectSetupSettings['resolution'],
): { width: number; height: number } {
  const is1080 = resolution === '1080p';
  if (aspectRatio === '9:16') {
    return is1080 ? { width: 1080, height: 1920 } : { width: 720, height: 1280 };
  }
  if (aspectRatio === '1:1') {
    return is1080 ? { width: 1080, height: 1080 } : { width: 720, height: 720 };
  }
  return is1080 ? { width: 1920, height: 1080 } : { width: 1280, height: 720 };
}

export function ProjectSummaryCard({ title, durationSec, settings }: ProjectSummaryCardProps) {
  const dims = getOutputDimensions(settings.aspectRatio, settings.resolution);
  const frameAspectClass =
    settings.aspectRatio === '9:16'
      ? 'aspect-[9/16] max-w-[165px]'
      : settings.aspectRatio === '1:1'
        ? 'aspect-square max-w-[200px]'
        : 'aspect-video max-w-[260px]';

  const rows = [
    { icon: FileVideo, label: 'Project Name', value: title.trim() || 'Untitled Quran Video' },
    { icon: Layers, label: 'Creation Method', value: METHOD_LABELS[settings.creationMethod] },
    { icon: Ratio, label: 'Aspect Ratio', value: ASPECT_LABELS[settings.aspectRatio] },
    {
      icon: Monitor,
      label: 'Resolution',
      value: `${settings.resolution} (${dims.width} × ${dims.height})`,
    },
    { icon: Film, label: 'Frame Rate', value: `${settings.fps} FPS` },
    { icon: Clock, label: 'Target Duration', value: `${durationSec} seconds` },
    { icon: Clapperboard, label: 'Output Format', value: 'MP4 (H.264 / AAC)' },
  ];

  return (
    <aside className="rounded-2xl border border-[#D4AF6A]/35 bg-[#101C2C] p-5 shadow-xl">
      <div className="flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-3">
        <Layers className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
        <div>
          <h3 className="text-base font-bold text-[#F5F1E8]">Project Summary</h3>
          <p className="text-xs text-[#AAB5C3]">Review your project configuration.</p>
        </div>
      </div>

      {/* Dynamic Aspect Ratio Visual Frame */}
      <div className="my-5 flex justify-center">
        <div
          className={`relative w-full overflow-hidden rounded-2xl border-2 border-[#D4AF6A]/65 bg-[#07111F] shadow-lg transition-all duration-300 ${frameAspectClass}`}
        >
          <img
            src="/images/hero-arch-mosque.jpg"
            alt="Project aspect ratio preview"
            className="h-full w-full object-cover opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/30"
          />
          <span className="absolute bottom-2 left-1/2 -translate-x-1/2 rounded-full border border-[#D4AF6A]/50 bg-[#07111F]/85 px-2.5 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
            {dims.width} × {dims.height}
          </span>
        </div>
      </div>

      {/* Summary Rows */}
      <dl className="divide-y divide-[#D4AF6A]/15 text-xs">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <div key={row.label} className="flex items-center justify-between gap-2 py-2.5">
              <dt className="flex items-center gap-2 text-[#AAB5C3]">
                <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
                <span>{row.label}</span>
              </dt>
              <dd className="max-w-[55%] truncate text-right font-semibold text-[#F5F1E8]">
                {row.value}
              </dd>
            </div>
          );
        })}
      </dl>
    </aside>
  );
}
