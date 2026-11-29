import { useRef } from 'react';
import { ChevronLeft, ChevronRight, Eye, Play, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';
import { TEMPLATE_CARDS, type TemplateCardSpec } from './homeData.ts';

interface TemplatesSectionProps {
  ayahsByRef: Record<string, QuranAyah>;
  onPreviewTemplate: (card: TemplateCardSpec, ayah: QuranAyah | null) => void;
}

export function TemplatesSection({ ayahsByRef, onPreviewTemplate }: TemplatesSectionProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  function scrollByCards(direction: -1 | 1) {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: direction * 260, behavior: 'smooth' });
  }

  return (
    <section id="templates" className="border-b border-[#D4AF6A]/15 bg-[#07111F] py-14 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-4">
            <span className="gold-divider hidden w-16 sm:block" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-3xl">
              Beautiful Quran Video Templates
            </h2>
            <span className="gold-divider hidden w-16 sm:block" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm text-[#AAB5C3]">
            Start instantly with our professional, ready-made templates.
          </p>
        </div>

        <div className="relative mt-10">
          <button
            type="button"
            aria-label="Scroll templates left"
            onClick={() => scrollByCards(-1)}
            className="absolute -left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[#101C2C]/90 text-[#F5F1E8] shadow-lg hover:border-[#D4AF6A] md:flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div
            ref={scrollerRef}
            className="grid auto-cols-[minmax(200px,1fr)] grid-flow-col gap-4 overflow-x-auto pb-4 snap-x snap-mandatory lg:grid-cols-6 lg:grid-flow-row lg:overflow-visible"
          >
            {TEMPLATE_CARDS.map((card) => {
              const refKey = `${card.surahNumber}:${card.ayahNumber}`;
              const ayah = ayahsByRef[refKey] ?? null;

              return (
                <article
                  key={card.id}
                  className="group snap-start flex flex-col overflow-hidden rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] transition hover:border-[#D4AF6A]"
                >
                  {/* 9:16 Vertical Visual Preview (Scenic photo + canonical HTML Arabic) */}
                  <div
                    className={`relative flex aspect-[9/14] flex-col justify-between overflow-hidden bg-gradient-to-b ${card.gradientClass} p-4 text-center`}
                  >
                    <img
                      src={card.imageUrl}
                      alt={`${card.name} template background`}
                      loading="lazy"
                      className="pointer-events-none absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/45 to-black/80"
                    />
                    {/* Subtle Islamic Arch Motif */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-2 rounded-t-[4rem] rounded-b-xl border border-[#D4AF6A]/30"
                    />

                    <div className="relative z-10 flex items-center justify-between text-[10px]">
                      <span className="rounded bg-black/40 px-2 py-0.5 text-[#D4AF6A]">
                        {card.referenceLabel}
                      </span>
                    </div>

                    <div className="relative z-10 my-auto space-y-2.5 px-1">
                      {ayah ? (
                        <p
                          dir="rtl"
                          lang="ar"
                          className="font-quran text-lg leading-[1.9] text-[#F5F1E8]"
                        >
                          {ayah.textCanonical}
                        </p>
                      ) : (
                        <p className="text-[11px] italic text-[#AAB5C3]">
                          Verified Ayah ({refKey}) loads from Quran DB
                        </p>
                      )}
                      <p className="text-[11px] leading-snug text-[#AAB5C3]">
                        {ayah?.translationText ?? card.translationFallback}
                      </p>
                    </div>

                    <div className="relative z-10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onPreviewTemplate(card, ayah)}
                        className="inline-flex items-center gap-1 rounded-full border border-[#D4AF6A]/40 bg-[#07111F]/80 px-2.5 py-1 text-[10px] font-medium text-[#F5F1E8] hover:border-[#D4AF6A]"
                      >
                        <Eye className="h-3 w-3 text-[#D4AF6A]" aria-hidden="true" />
                        Preview
                      </button>
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-[#F5F1E8]">
                        <Play className="h-2.5 w-2.5 fill-current text-[#D4AF6A]" aria-hidden="true" />
                        {card.durationLabel}
                      </span>
                    </div>
                  </div>

                  {/* Card Footer */}
                  <div className="flex flex-col gap-2 border-t border-[#D4AF6A]/20 p-3">
                    <h3 className="truncate text-xs font-semibold text-[#F5F1E8]">{card.name}</h3>
                    <Link
                      to={`/studio?tab=wizard&template=${encodeURIComponent(card.templateId)}&surah=${card.surahNumber}`}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0D806A] px-3 py-1.5 text-xs font-semibold text-[#F5F1E8] transition hover:bg-[#0f967d]"
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Use Template
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Scroll templates right"
            onClick={() => scrollByCards(1)}
            className="absolute -right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[#101C2C]/90 text-[#F5F1E8] shadow-lg hover:border-[#D4AF6A] md:flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
