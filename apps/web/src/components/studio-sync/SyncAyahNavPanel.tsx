import {
  CheckCircle2,
  Clock,
  Loader2,
  Redo2,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Wrench,
} from 'lucide-react';
import type { SyncCanonicalAyah, WordTimingEntry } from '@quran-reels/shared-types';
import { splitLeadingBismillah } from '../studio-quran/AyahBrowserPanel.tsx';

interface SyncAyahNavPanelProps {
  ayahs: SyncCanonicalAyah[];
  activeAyahKey: string;
  timingsByWordId: Map<number, WordTimingEntry>;
  onSelectAyah: (ayah: SyncCanonicalAyah) => void;
  onRunAutoSync: () => void;
  onRetryActiveAyah: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onResetAyah: () => void;
  canUndo: boolean;
  canRedo: boolean;
  syncing: boolean;
  retryingAyah: boolean;
  manualEditMode: boolean;
  onToggleManualEdit: () => void;
  hasAlignmentJob: boolean;
  /** Recitation begins with the Isti'adha (not an Ayah). */
  istiadhaIntro?: boolean;
  onToggleIstiadha?: (v: boolean) => void;
}

function formatSec(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function SyncAyahNavPanel({
  ayahs,
  activeAyahKey,
  timingsByWordId,
  onSelectAyah,
  onRunAutoSync,
  onRetryActiveAyah,
  onUndo,
  onRedo,
  onResetAyah,
  canUndo,
  canRedo,
  syncing,
  retryingAyah,
  manualEditMode,
  onToggleManualEdit,
  hasAlignmentJob,
  istiadhaIntro = false,
  onToggleIstiadha,
}: SyncAyahNavPanelProps) {
  return (
    <div className="flex flex-col gap-3">
      {/* Primary Next Step: Auto Sync (AI) */}
      <section
        aria-label="Auto Sync AI"
        className="rounded-2xl border border-[#D4AF6A]/60 bg-gradient-to-br from-[#17283f] via-[#101C2C] to-[#0b2320] p-3 shadow-[0_0_24px_rgba(212,175,106,0.14)]"
      >
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#D4AF6A]/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#D4AF6A]">
            <Sparkles className="h-3 w-3" />
            {hasAlignmentJob ? 'AI Sync Ready' : 'Next Step'}
          </span>
          <span className="text-[10px] text-[#AAB5C3]">One-Click Alignment</span>
        </div>
        <button
          type="button"
          onClick={onRunAutoSync}
          disabled={syncing}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-3.5 py-2.5 text-xs font-bold text-[#07111F] shadow-lg transition hover:opacity-95 disabled:opacity-50"
        >
          {syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          {syncing ? 'Aligning Audio with AI...' : 'Auto Sync (AI)'}
        </button>
        <p className="mt-1.5 text-center text-[10px] text-[#AAB5C3]">
          Automatically match recitation audio to every canonical Arabic word.
        </p>
        {onToggleIstiadha && (
          <label className="mt-2.5 flex cursor-pointer items-start gap-2 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F]/70 p-2.5">
            <input
              type="checkbox"
              checked={istiadhaIntro}
              disabled={syncing}
              onChange={(e) => onToggleIstiadha(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#0D806A]"
            />
            <span className="text-[10px] leading-snug text-[#D5DCE6]">
              <span className="block text-[11px] font-semibold text-[#F5F1E8]">Recitation starts with the Isti’ādha</span>
              <span dir="rtl" lang="ar" className="my-0.5 block font-['Amiri_Quran','Amiri',serif] text-sm text-[#F2D899]">
                أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيْطَٰنِ ٱلرَّجِيمِ
              </span>
              It is not an Ayah: Auto Sync skips its audio and the video shows it as an intro before Ayah 1. Run Auto Sync after changing this.
            </span>
          </label>
        )}
      </section>

      {/* Ayah Navigation */}
      <section
        aria-label="Ayah Navigation"
        className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3"
      >
        <div className="mb-2.5 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
          <h2 className="text-xs font-bold text-[#F5F1E8]">
            Ayah Navigation ({ayahs.length})
          </h2>
          {ayahs.length === 1 && (
            <span className="text-[10px] text-[#D4AF6A]">1 Ayah selected</span>
          )}
        </div>

        <div className="max-h-60 space-y-1.5 overflow-y-auto pr-1">
          {ayahs.map((ayah) => {
            const key = `${ayah.surahNumber}:${ayah.ayahNumber}`;
            const active = key === activeAyahKey;
            const ayahTimings = ayah.words
              .map((w) => timingsByWordId.get(w.wordId))
              .filter((t): t is WordTimingEntry => Boolean(t));
            const hasAllTimings = ayah.words.length > 0 && ayahTimings.length === ayah.words.length;
            const startMs = ayahTimings[0]?.startMs;
            const endMs = ayahTimings[ayahTimings.length - 1]?.endMs;
            const split =
              ayah.ayahNumber === 1 && ayah.surahNumber !== 1 && ayah.surahNumber !== 9
                ? splitLeadingBismillah(ayah.textCanonical)
                : { bismillah: null, rest: ayah.textCanonical };

            return (
              <button
                key={key}
                type="button"
                onClick={() => onSelectAyah(ayah)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'border-[#D4AF6A] bg-[#D4AF6A]/12'
                    : 'border-[#D4AF6A]/15 bg-[#07111F]/70 hover:border-[#D4AF6A]/40'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? 'bg-[#D4AF6A] text-[#07111F]'
                        : 'border border-[#D4AF6A]/35 bg-[#101C2C] text-[#F5F1E8]'
                    }`}
                  >
                    {ayah.ayahNumber}
                  </span>
                  <div className="min-w-0">
                    <p
                      dir="rtl"
                      className="truncate font-arabic text-xs text-[#F5F1E8]"
                    >
                      {split.rest}
                    </p>
                    <p className="text-[10px] text-[#AAB5C3]">
                      {hasAllTimings && startMs !== undefined && endMs !== undefined
                        ? `${formatSec(startMs)} – ${formatSec(endMs)}`
                        : `${ayah.words.length} words • Not synced`}
                    </p>
                  </div>
                </div>
                {hasAllTimings ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0D806A]" aria-hidden="true" />
                ) : (
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#AAB5C3]/50" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sync Tools */}
      <section
        aria-label="Sync Tools"
        className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3"
      >
        <div className="mb-2.5 flex items-center gap-1.5 border-b border-[#D4AF6A]/20 pb-2">
          <Wrench className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
          <h2 className="text-xs font-bold text-[#F5F1E8]">Sync Tools</h2>
        </div>

        <div className="space-y-2">

          <button
            type="button"
            onClick={onToggleManualEdit}
            className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
              manualEditMode
                ? 'border-[#0D806A] bg-[#0D806A]/20'
                : 'border-[#D4AF6A]/20 bg-[#07111F]/70 hover:border-[#D4AF6A]/45'
            }`}
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#101C2C] text-[#D4AF6A]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F5F1E8]">Adjust Timings</p>
              <p className="text-[10px] text-[#AAB5C3]">
                {manualEditMode ? 'Manual edit mode active' : 'Edit word start & end'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={onRetryActiveAyah}
            disabled={!hasAlignmentJob || retryingAyah}
            className="flex w-full items-center gap-2.5 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 px-3 py-2 text-left transition hover:border-[#D4AF6A]/45 disabled:opacity-45"
          >
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#101C2C] text-[#D4AF6A]">
              {retryingAyah ? <Loader2 className="h-4 w-4 animate-spin" /> : <RotateCcw className="h-4 w-4" />}
            </div>
            <div>
              <p className="text-xs font-semibold text-[#F5F1E8]">Retry Ayah</p>
              <p className="text-[10px] text-[#AAB5C3]">Re-align selected Ayah</p>
            </div>
          </button>

          <div className="grid grid-cols-3 gap-1.5 pt-1">
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1.5 text-[11px] font-medium text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
            >
              <Undo2 className="h-3 w-3" />
              Undo
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={!canRedo}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1.5 text-[11px] font-medium text-[#F5F1E8] hover:border-[#D4AF6A] disabled:opacity-40"
            >
              <Redo2 className="h-3 w-3" />
              Redo
            </button>
            <button
              type="button"
              onClick={onResetAyah}
              disabled={!hasAlignmentJob}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1.5 text-[11px] font-medium text-[#F5F1E8] hover:border-amber-400/60 disabled:opacity-40"
            >
              Reset
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
