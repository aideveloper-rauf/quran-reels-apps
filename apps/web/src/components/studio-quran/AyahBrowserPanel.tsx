import { Check, Volume2 } from 'lucide-react';
import type { QuranAyah, QuranSurah } from '@quran-reels/shared-types';

export function normalizeArabicToken(token: string): string {
  return token
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[ٱأإآ]/g, 'ا')
    .trim();
}

export function splitLeadingBismillah(text: string): { bismillah: string | null; rest: string } {
  const tokens = text.trim().split(/\s+/);
  if (tokens.length <= 4) return { bismillah: null, rest: text };
  const firstFour = tokens.slice(0, 4).map(normalizeArabicToken);
  if (
    firstFour[0] === 'بسم' &&
    firstFour[1] === 'الله' &&
    firstFour[2] === 'الرحمن' &&
    firstFour[3] === 'الرحيم'
  ) {
    return {
      bismillah: tokens.slice(0, 4).join(' '),
      rest: tokens.slice(4).join(' '),
    };
  }
  return { bismillah: null, rest: text };
}

export interface SelectedVerseRef {
  surahNumber: number;
  ayahNumber: number;
  surahNameArabic: string;
  surahNameTransliteration: string;
  textCanonical: string;
  wordCount: number;
}

interface AyahBrowserPanelProps {
  surah: QuranSurah | null;
  ayahs: QuranAyah[];
  loading: boolean;
  error: string | null;
  selectionMode: 'single' | 'range';
  rangeAnchorAyah: number | null;
  selectedKeys: Set<string>;
  recitationCountForSurah: number;
  onChangeMode: (mode: 'single' | 'range') => void;
  onToggleAyah: (ayah: QuranAyah) => void;
}

export function AyahBrowserPanel({
  surah,
  ayahs,
  loading,
  error,
  selectionMode,
  rangeAnchorAyah,
  selectedKeys,
  recitationCountForSurah,
  onChangeMode,
  onToggleAyah,
}: AyahBrowserPanelProps) {
  return (
    <section
      aria-label="Ayah Browser"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4 lg:h-[640px]"
    >
      {/* Surah Header Banner */}
      {surah && (
        <div className="relative overflow-hidden rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] p-4">
          <img
            src="/images/hero-mosque.jpg"
            alt="Surah header backdrop"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07111F]/90 via-[#07111F]/70 to-[#07111F]/90"
          />
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#F5F1E8] sm:text-xl">
                Surah {surah.nameTransliteration}{' '}
                <span dir="rtl" lang="ar" className="font-quran text-2xl text-[#D4AF6A]">
                  ({surah.nameArabic})
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#AAB5C3]">
                {surah.nameEnglish} · {surah.ayahCount} Ayahs ·{' '}
                {surah.revelationPlace === 'makkah' ? 'Makki' : 'Madani'}
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF6A]/45 bg-[#101C2C]/90 px-3 py-1.5 text-xs font-medium text-[#F5F1E8]">
              <Volume2 className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
              {recitationCountForSurah > 0
                ? `${recitationCountForSurah} Recitation(s) Available`
                : 'Custom Audio Supported'}
            </span>
          </div>
        </div>
      )}

      {/* Selection Mode Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[#F5F1E8]">
          Select Ayahs
          {selectionMode === 'range' && rangeAnchorAyah !== null && (
            <span className="ml-2 text-[#D4AF6A]">
              (Range start: Ayah {rangeAnchorAyah} — click end Ayah)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-[#AAB5C3]">Selection Mode:</span>
          <div className="inline-flex rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] p-0.5">
            {(['single', 'range'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onChangeMode(mode)}
                className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition ${
                  selectionMode === mode
                    ? 'bg-[#0D806A] text-[#F5F1E8]'
                    : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Ayahs List */}
      <div className="mt-3 flex-1 space-y-2.5 overflow-y-auto pr-1 max-h-[460px] lg:max-h-none">
        {error ? (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-950/30 p-4 text-xs text-rose-200"
          >
            {error}
          </div>
        ) : loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#07111F]/70" />
          ))
        ) : ayahs.length === 0 ? (
          <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/60 p-6 text-center text-xs text-[#AAB5C3]">
            No canonical Ayahs available for this Surah in the selected edition.
          </div>
        ) : (
          ayahs.map((ayah) => {
            const key = `${ayah.surahNumber}:${ayah.ayahNumber}`;
            const isSelected = selectedKeys.has(key);
            const isAnchor = selectionMode === 'range' && rangeAnchorAyah === ayah.ayahNumber;
            const splitResult =
              ayah.ayahNumber === 1 && ayah.surahNumber !== 1 && ayah.surahNumber !== 9
                ? splitLeadingBismillah(ayah.textCanonical)
                : { bismillah: null, rest: ayah.textCanonical };
            const hasSeparateBasmalah = Boolean(splitResult.bismillah);
            const displayAyahText = splitResult.rest;

            return (
              <div key={ayah.id} className="space-y-2.5">
                {hasSeparateBasmalah && splitResult.bismillah && (
                  <div className="rounded-xl border border-[#D4AF6A]/30 bg-[#07111F]/90 px-4 py-3 text-center">
                    <span className="mb-1 inline-block rounded-full border border-[#D4AF6A]/30 bg-[#D4AF6A]/10 px-2.5 py-0.5 text-[10px] font-semibold text-[#D4AF6A]">
                      Bismillah
                    </span>
                    <p dir="rtl" lang="ar" className="font-quran text-xl text-[#D4AF6A] sm:text-2xl">
                      {splitResult.bismillah}
                    </p>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => onToggleAyah(ayah)}
                  aria-pressed={isSelected}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] ${
                    isSelected
                      ? 'border-[#0D806A] bg-[#0B2421] shadow-[0_0_16px_rgba(13,128,106,0.2)]'
                      : isAnchor
                        ? 'border-[#D4AF6A] bg-[#162235]'
                        : 'border-[#D4AF6A]/20 bg-[#07111F]/75 hover:border-[#D4AF6A]/55'
                  }`}
                >
                  {/* Checkbox */}
                  <span
                    aria-hidden="true"
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      isSelected
                        ? 'border-[#0D806A] bg-[#0D806A] text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/45 bg-[#101C2C]'
                    }`}
                  >
                    {isSelected && <Check className="h-3.5 w-3.5" />}
                  </span>

                  {/* Ornate Ayah Number */}
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/65 bg-[#101C2C] text-xs font-bold text-[#D4AF6A]">
                    {ayah.ayahNumber}
                  </span>

                  {/* Canonical Arabic + Translation */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-quran text-xl leading-[1.95] text-[#F5F1E8] sm:text-2xl"
                    >
                      {displayAyahText}
                    </p>
                    {ayah.translationText && (
                      <p className="text-xs leading-relaxed text-[#AAB5C3]">
                        {ayah.translationText}
                      </p>
                    )}
                  </div>

                  <span className="shrink-0 rounded-full border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-0.5 text-[10px] text-[#AAB5C3]">
                    {ayah.words.length} words
                  </span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
