import { useRef } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Eye, Layers, Play, Sparkles } from 'lucide-react';
import type { TemplateItem } from '@quran-reels/shared-types';
import { templatePreviewVideo } from '../studio-design/templateDefaults.ts';
import { TemplateThumb } from '../studio-design/TemplateThumb.tsx';

interface RecommendedTemplatesSectionProps {
  templates: TemplateItem[];
  loading: boolean;
  onBrowseAll: () => void;
  onPreviewTemplate: (tpl: TemplateItem) => void;
  onUseTemplate: (tpl: TemplateItem) => void;
}

const FALLBACK_THUMBS: Record<string, string> = {
  'mosque-sunset-v1': '/images/hero-mosque.jpg',
  'peaceful-night-v1': '/images/tpl-night-moon.jpg',
  'nature-waterfall-v1': '/images/tpl-waterfall.jpg',
  'makkah-madinah-v1': '/images/tpl-kaaba.jpg',
  'floral-serenity-v1': '/images/tpl-blossom.jpg',
  'starry-sky-v1': '/images/tpl-desert.jpg',
};

export function RecommendedTemplatesSection({
  templates,
  loading,
  onBrowseAll,
  onPreviewTemplate,
  onUseTemplate,
}: RecommendedTemplatesSectionProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  function scrollBy(dir: -1 | 1) {
    scrollerRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' });
  }

  return (
    <section aria-labelledby="recommended-templates-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2
            id="recommended-templates-heading"
            className="flex items-center gap-2 text-lg font-bold text-[#F5F1E8]"
          >
            <Layers className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
            Recommended Templates
          </h2>
          <p className="text-xs text-[#AAB5C3]">
            Popular and recently added video templates for your Quran reels.
          </p>
        </div>
        <button
          type="button"
          onClick={onBrowseAll}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#D4AF6A] hover:underline"
        >
          Browse All Templates
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-6">
          {[0, 1, 2, 3, 4, 5].map((idx) => (
            <div
              key={idx}
              className="aspect-[16/10] animate-pulse rounded-2xl border border-[#D4AF6A]/15 bg-[#101C2C]"
            />
          ))}
        </div>
      ) : (
        <div className="relative">
          <button
            type="button"
            aria-label="Scroll templates left"
            onClick={() => scrollBy(-1)}
            className="absolute -left-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[#07111F]/90 text-[#F5F1E8] shadow-lg hover:border-[#D4AF6A] md:flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <div
            ref={scrollerRef}
            className="grid auto-cols-[minmax(190px,1fr)] grid-flow-col gap-3.5 overflow-x-auto pb-2 snap-x snap-mandatory lg:grid-cols-6 lg:grid-flow-row lg:overflow-visible"
          >
            {templates.slice(0, 6).map((tpl) => {
              const spec = tpl.spec as { thumbnailUrl?: string; durationLabel?: string };
              const thumb =
                spec.thumbnailUrl || FALLBACK_THUMBS[tpl.id] || '/images/hero-mosque.jpg';
              const duration = spec.durationLabel || '0:30';

              return (
                <article
                  key={tpl.id}
                  className="group snap-start overflow-hidden rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] transition hover:border-[#D4AF6A]"
                >
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#07111F]">
                    {templatePreviewVideo(tpl) ? (
                      <TemplateThumb template={tpl} badgeAt="top-2 right-2" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
                    ) : (
                      <img
                        src={thumb}
                        alt={`${tpl.name} (${tpl.aspectRatio})`}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = '/images/phone-sunrise.jpg';
                        }}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25"
                    />
                    <span className="absolute left-2 top-2 rounded bg-black/65 px-1.5 py-0.5 text-[10px] font-medium text-[#D4AF6A]">
                      {tpl.aspectRatio}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPreviewTemplate(tpl)}
                      aria-label={`Play preview of ${tpl.name}`}
                      className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F1E8]/90 text-[#07111F] shadow-lg">
                        <Play className="ms-0.5 h-5 w-5 fill-current" aria-hidden="true" />
                      </span>
                    </button>
                    <span className="pointer-events-none absolute bottom-2 right-2 inline-flex items-center gap-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-medium text-[#F5F1E8]">
                      <Play className="h-2.5 w-2.5 fill-current text-[#D4AF6A]" aria-hidden="true" />
                      {duration}
                    </span>
                  </div>

                  <div className="space-y-2 p-3">
                    <h3 className="truncate text-xs font-semibold text-[#F5F1E8]">{tpl.name}</h3>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewTemplate(tpl)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-[#D4AF6A]/35 bg-[#07111F] px-2 py-1 text-[11px] font-medium text-[#F5F1E8] hover:border-[#D4AF6A]"
                      >
                        <Eye className="h-3 w-3 text-[#D4AF6A]" aria-hidden="true" />
                        Preview
                      </button>
                      <button
                        type="button"
                        onClick={() => onUseTemplate(tpl)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-[#0D806A] px-2 py-1 text-[11px] font-semibold text-[#F5F1E8] hover:bg-[#0f967d]"
                      >
                        <Sparkles className="h-3 w-3" aria-hidden="true" />
                        Use
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Scroll templates right"
            onClick={() => scrollBy(1)}
            className="absolute -right-2 top-1/2 z-10 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[#07111F]/90 text-[#F5F1E8] shadow-lg hover:border-[#D4AF6A] md:flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </section>
  );
}
