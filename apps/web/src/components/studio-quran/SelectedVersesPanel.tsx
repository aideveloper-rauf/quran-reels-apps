import { useState } from 'react';
import { BookOpen, Info, Layers, ShieldCheck, Trash2, X } from 'lucide-react';
import type { QuranEdition, TranslationItem } from '@quran-reels/shared-types';
import type { SelectedVerseRef } from './AyahBrowserPanel.tsx';

interface SelectedVersesPanelProps {
  selectedVerses: SelectedVerseRef[];
  editions: QuranEdition[];
  selectedEditionId: string;
  translations: TranslationItem[];
  selectedTranslationId: string | null;
  validationResult: {
    valid: boolean;
    summaryMessage: string;
    checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
  } | null;
  onRemoveVerse: (surahNumber: number, ayahNumber: number) => void;
  onClearAll: () => void;
  onChangeEdition: (editionId: string) => void;
  onChangeTranslation: (translationId: string | null) => void;
}

export function SelectedVersesPanel({
  selectedVerses,
  editions,
  selectedEditionId,
  translations,
  selectedTranslationId,
  validationResult,
  onRemoveVerse,
  onClearAll,
  onChangeEdition,
  onChangeTranslation,
}: SelectedVersesPanelProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const uniqueSurahs = Array.from(new Set(selectedVerses.map((v) => v.surahNumber))).length;
  const totalWords = selectedVerses.reduce((acc, v) => acc + v.wordCount, 0);

  const activeEdition = editions.find((e) => e.id === selectedEditionId);
  const activeTranslation = translations.find((t) => t.id === selectedTranslationId);

  return (
    <aside
      aria-label="Selected Verses"
      className="flex flex-col justify-between rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-4 lg:h-[640px]"
    >
      <div className="flex min-h-0 flex-1 flex-col">
        {/* Header + Clear All */}
        <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
            <Layers className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
            Selected Verses
          </h2>
          {selectedVerses.length > 0 && !confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-rose-300 hover:text-rose-200"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear All
            </button>
          )}
          {confirmClear && (
            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="rounded bg-rose-600 px-2 py-0.5 font-semibold text-white"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="rounded bg-[#07111F] px-2 py-0.5 text-[#AAB5C3]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Ordered Selected Ayahs */}
        <div className="mt-3 flex-1 space-y-1.5 overflow-y-auto pr-1 max-h-[220px] lg:max-h-none">
          {selectedVerses.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#AAB5C3]">
              No verses selected yet. Click Ayahs in the browser to add them in canonical order.
            </p>
          ) : (
            selectedVerses.map((v) => (
              <div
                key={`${v.surahNumber}:${v.ayahNumber}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/75 px-2.5 py-2"
              >
                <div className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="shrink-0 rounded-full bg-[#D4AF6A] px-2 py-0.5 text-[10px] font-bold text-[#07111F]">
                    {v.surahNumber}:{v.ayahNumber}
                  </span>
                  <p dir="rtl" lang="ar" className="truncate font-quran text-sm text-[#F5F1E8]">
                    {v.textCanonical}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Remove Surah ${v.surahNumber}:${v.ayahNumber}`}
                  onClick={() => onRemoveVerse(v.surahNumber, v.ayahNumber)}
                  className="shrink-0 rounded p-1 text-[#AAB5C3] hover:bg-[#101C2C] hover:text-rose-300"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Stats + Translation + Edition */}
      <div className="mt-4 space-y-3 border-t border-[#D4AF6A]/20 pt-3 text-xs">
        <dl className="space-y-1.5">
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Total Surahs</dt>
            <dd className="font-bold text-[#F5F1E8]">{uniqueSurahs}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Total Ayahs</dt>
            <dd className="font-bold text-[#F5F1E8]">{selectedVerses.length}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Canonical Words</dt>
            <dd className="font-bold text-[#D4AF6A]">{totalWords}</dd>
          </div>
        </dl>

        {/* Translation Selector */}
        <div>
          <label htmlFor="sel-translation" className="mb-1 flex items-center justify-between text-[#AAB5C3]">
            <span>Translation</span>
            {activeTranslation && (
              <span title={`Source: ${activeTranslation.sourceName} · ${activeTranslation.licenseName}`}>
                <Info className="h-3.5 w-3.5 text-[#D4AF6A]" />
              </span>
            )}
          </label>
          <select
            id="sel-translation"
            value={selectedTranslationId ?? ''}
            onChange={(e) => onChangeTranslation(e.target.value || null)}
            className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
          >
            <option value="">Arabic Only (No Translation)</option>
            {translations.map((t) => (
              <option key={t.id} value={t.id}>
                {t.languageCode.toUpperCase()} — {t.name} ({t.translatorName})
              </option>
            ))}
          </select>
        </div>

        {/* Quran Edition Selector */}
        <div>
          <label htmlFor="sel-edition" className="mb-1 flex items-center justify-between text-[#AAB5C3]">
            <span className="flex items-center gap-1">
              <BookOpen className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
              Quran Edition (Arabic)
            </span>
            {activeEdition && (
              <span title={`${activeEdition.sourceName} · ${activeEdition.reading} · v${activeEdition.version}`}>
                <Info className="h-3.5 w-3.5 text-[#D4AF6A]" />
              </span>
            )}
          </label>
          <select
            id="sel-edition"
            value={selectedEditionId}
            onChange={(e) => onChangeEdition(e.target.value)}
            className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
          >
            {editions.map((ed) => (
              <option key={ed.id} value={ed.id}>
                {ed.name} ({ed.reading})
              </option>
            ))}
          </select>
        </div>

        {validationResult && (
          <div
            className={`rounded-xl border p-2.5 text-[11px] ${
              validationResult.valid
                ? 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
                : 'border-rose-500/40 bg-rose-950/30 text-rose-200'
            }`}
          >
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {validationResult.summaryMessage}
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
