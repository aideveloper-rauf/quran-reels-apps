import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, ShieldCheck, Sparkles, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';
import type { TemplateCardSpec } from './homeData.ts';

interface DemoAndPreviewModalProps {
  open: boolean;
  title: string;
  templateCard: TemplateCardSpec | null;
  ayah: QuranAyah | null;
  editionLabel: string;
  onClose: () => void;
}

export function DemoAndPreviewModal({
  open,
  title,
  templateCard,
  ayah,
  editionLabel,
  onClose,
}: DemoAndPreviewModalProps) {
  const [playing, setPlaying] = useState(true);
  const [wordIdx, setWordIdx] = useState(0);

  const words = ayah?.words ?? [];

  useEffect(() => {
    if (!open || !playing || words.length === 0) return;
    const timer = window.setInterval(() => {
      setWordIdx((prev) => (prev + 1) % words.length);
    }, 850);
    return () => window.clearInterval(timer);
  }, [open, playing, words.length]);

  if (!open) return null;

  const targetStudioUrl = templateCard
    ? `/studio?tab=wizard&template=${encodeURIComponent(templateCard.templateId)}&surah=${templateCard.surahNumber}`
    : '/studio?tab=wizard';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-[#D4AF6A]/40 bg-[#07111F] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF6A]">
              Interactive Canonical Preview
            </p>
            <h2 className="font-display text-xl font-bold text-[#F5F1E8]">{title}</h2>
          </div>
          <button
            type="button"
            aria-label="Close preview modal"
            onClick={onClose}
            className="rounded-lg border border-[#D4AF6A]/30 bg-[#101C2C] p-2 text-[#F5F1E8] hover:border-[#D4AF6A]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 md:grid-cols-2 md:items-center">
          {/* Vertical 9:16 Demo Frame */}
          <div
            className={`relative mx-auto flex aspect-[9/16] w-full max-w-[230px] flex-col justify-between overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-b ${
              templateCard?.gradientClass ?? 'from-[#17283D] via-[#0B1726] to-[#07111F]'
            } p-5 text-center`}
          >
            <img
              src={templateCard?.imageUrl ?? '/images/phone-sunrise.jpg'}
              alt={templateCard?.name ?? 'Quran Reel Demo'}
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-black/45 to-black/80"
            />
            <span className="relative z-10 rounded-full border border-[#0D806A]/60 bg-[#07111F]/80 px-2.5 py-0.5 text-[10px] font-medium text-[#6ee7b7]">
              {editionLabel}
            </span>

            <div className="relative z-10 my-auto space-y-3">
              {ayah ? (
                <>
                  <p dir="rtl" lang="ar" className="font-quran text-xl leading-[2] text-[#F5F1E8]">
                    {words.map((w, idx) => (
                      <span
                        key={w.id}
                        className={`inline-block px-1 transition-colors ${
                          idx === wordIdx ? 'rounded bg-[#D4AF6A]/25 text-[#D4AF6A]' : ''
                        }`}
                      >
                        {w.tokenCanonical}{' '}
                      </span>
                    ))}
                  </p>
                  <p className="text-[11px] text-[#AAB5C3]">
                    {ayah.translationText ?? templateCard?.translationFallback}
                  </p>
                  <p className="text-[10px] font-semibold text-[#D4AF6A]">
                    {templateCard?.referenceLabel ?? `Surah ${ayah.surahNumber}:${ayah.ayahNumber}`}
                  </p>
                </>
              ) : (
                <p className="text-xs text-[#AAB5C3]">
                  Start the local API to stream verified Uthmani tokens from MySQL.
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="relative z-10 mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#D4AF6A] px-3 py-1 text-xs font-semibold text-[#07111F]"
            >
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
              {playing ? 'Pause Highlight' : 'Play Highlight'}
            </button>
          </div>

          {/* Verification & Sync Distinction */}
          <div className="space-y-4">
            <div className="rounded-xl border border-[#0D806A]/50 bg-[#0D806A]/15 p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#6ee7b7]">
                <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                Canonical Content Verification
              </div>
              <p className="mt-1.5 text-[#AAB5C3]">
                100% deterministic match against versioned database edition{' '}
                <code className="text-[#F5F1E8]">{editionLabel}</code>. Never generated by AI.
              </p>
            </div>

            <div className="rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#D4AF6A]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Audio Sync Confidence (Separate Metric)
              </div>
              <p className="mt-1.5 text-[#AAB5C3]">
                Word-by-word timestamps are scored for alignment confidence and can be manually
                reviewed in the Alignment Studio before export.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to={targetStudioUrl}
                onClick={onClose}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#D4AF6A] px-4 py-2.5 text-sm font-bold text-[#07111F] hover:bg-[#e2c285]"
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Use in Studio
              </Link>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] px-4 py-2.5 text-sm font-medium text-[#F5F1E8]"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
