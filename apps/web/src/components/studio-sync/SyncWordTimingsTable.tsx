import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Play, SlidersHorizontal } from 'lucide-react';
import type { SyncCanonicalAyah, WordTimingEntry } from '@quran-reels/shared-types';

function SecInput({
  valueMs,
  ariaLabel,
  onCommitMs,
}: {
  valueMs: number;
  ariaLabel: string;
  onCommitMs: (nextMs: number) => void;
}) {
  const formatted = (valueMs / 1000).toFixed(2);
  const [draft, setDraft] = useState(formatted);
  useEffect(() => {
    setDraft((valueMs / 1000).toFixed(2));
  }, [valueMs]);

  function commit() {
    const parsedSec = Number.parseFloat(draft);
    if (Number.isFinite(parsedSec) && parsedSec >= 0) {
      onCommitMs(Math.round(parsedSec * 1000));
    } else {
      setDraft((valueMs / 1000).toFixed(2));
    }
  }

  return (
    <div className="inline-flex items-center gap-1">
      <input
        type="text"
        inputMode="decimal"
        aria-label={ariaLabel}
        value={draft}
        onChange={(e) => setDraft(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            commit();
            e.currentTarget.blur();
          }
        }}
        className="w-20 rounded border border-[#D4AF6A]/35 bg-[#07111F] px-1.5 py-0.5 font-mono text-[11px] text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
      />
      <span className="text-[10px] text-[#AAB5C3]">s</span>
    </div>
  );
}

interface SyncWordTimingsTableProps {
  ayah: SyncCanonicalAyah | null;
  timings: WordTimingEntry[];
  approved: boolean;
  manualEditMode: boolean;
  activeTimeMs: number;
  onUpdateTiming: (wordId: number, startMs: number, endMs: number) => void;
  onPlayWord: (startMs: number) => void;
}

function formatMsShort(ms: number): string {
  const s = (ms / 1000).toFixed(3);
  return `${s}s`;
}

export function SyncWordTimingsTable({
  ayah,
  timings,
  approved,
  manualEditMode,
  activeTimeMs,
  onUpdateTiming,
  onPlayWord,
}: SyncWordTimingsTableProps) {
  const timingMap = new Map(timings.map((t) => [t.wordId, t]));

  return (
    <section
      aria-label="Word Timings Table"
      className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
        <h2 className="text-xs font-bold text-[#F5F1E8]">
          {ayah
            ? `Word Timings – Surah ${ayah.surahNameTransliteration} (${ayah.surahNumber}), Ayah ${ayah.ayahNumber}`
            : 'Word Timings'}
        </h2>
        <span className="text-[11px] text-[#AAB5C3]">
          {ayah ? `${ayah.words.length} canonical words` : '0 words'}
        </span>
      </div>

      {!ayah || ayah.words.length === 0 ? (
        <p className="py-6 text-center text-xs text-[#AAB5C3]">
          No canonical words loaded for this Ayah.
        </p>
      ) : (
        <div className="max-h-64 overflow-auto">
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="sticky top-0 bg-[#101C2C] text-[11px] text-[#AAB5C3]">
              <tr className="border-b border-[#D4AF6A]/20">
                <th className="py-1.5 pr-2 font-medium">#</th>
                <th className="py-1.5 px-2 font-medium">Word (Arabic)</th>
                <th className="py-1.5 px-2 font-medium">Start (s)</th>
                <th className="py-1.5 px-2 font-medium">End (s)</th>
                <th className="py-1.5 px-2 font-medium">Duration</th>
                <th className="py-1.5 px-2 font-medium">Confidence</th>
                <th className="py-1.5 px-2 font-medium">Status</th>
                <th className="py-1.5 pl-2 text-right font-medium">Play</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D4AF6A]/10">
              {ayah.words.map((w, idx) => {
                const t = timingMap.get(w.wordId);
                const isActive =
                  t !== undefined && activeTimeMs >= t.startMs && activeTimeMs <= t.endMs;
                const confPct = t ? Math.round(t.confidence * 100) : 0;
                const durMs = t ? Math.max(0, t.endMs - t.startMs) : 0;

                return (
                  <tr
                    key={w.wordId}
                    className={`transition-colors ${
                      isActive ? 'bg-[#D4AF6A]/12' : 'hover:bg-[#07111F]/50'
                    }`}
                  >
                    <td className="py-1.5 pr-2 font-mono text-[11px] text-[#AAB5C3]">
                      {idx + 1}
                    </td>
                    <td
                      dir="rtl"
                      className="py-1.5 px-2 font-arabic text-base font-medium text-[#F5F1E8]"
                    >
                      {w.tokenCanonical}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-[11px]">
                      {t ? (
                        <SecInput
                          valueMs={t.startMs}
                          ariaLabel={`Start seconds for word ${idx + 1}`}
                          onCommitMs={(nextStart) => onUpdateTiming(w.wordId, nextStart, t.endMs)}
                        />
                      ) : (
                        <span className="text-[#AAB5C3]">--</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-[11px]">
                      {t ? (
                        <SecInput
                          valueMs={t.endMs}
                          ariaLabel={`End seconds for word ${idx + 1}`}
                          onCommitMs={(nextEnd) => onUpdateTiming(w.wordId, t.startMs, nextEnd)}
                        />
                      ) : (
                        <span className="text-[#AAB5C3]">--</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2 font-mono text-[11px] text-[#AAB5C3]">
                      {t ? formatMsShort(durMs) : '--'}
                    </td>
                    <td className="py-1.5 px-2">
                      {t ? (
                        <div className="flex items-center gap-1.5">
                          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[#07111F]">
                            <div
                              className={`h-full ${
                                confPct >= 80
                                  ? 'bg-[#0D806A]'
                                  : confPct >= 65
                                    ? 'bg-[#D4AF6A]'
                                    : 'bg-amber-500'
                              }`}
                              style={{ width: `${confPct}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] text-[#F5F1E8]">{confPct}%</span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#AAB5C3]">--</span>
                      )}
                    </td>
                    <td className="py-1.5 px-2">
                      {!t ? (
                        <span className="text-[10px] text-[#AAB5C3]">Pending</span>
                      ) : approved ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#7ee8d2]">
                          <CheckCircle2 className="h-3 w-3" />
                          Verified
                        </span>
                      ) : t.isManualOverride ? (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#D4AF6A]">
                          <SlidersHorizontal className="h-3 w-3" />
                          Manual
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-medium text-amber-300">
                          <AlertTriangle className="h-3 w-3" />
                          Review
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <button
                        type="button"
                        aria-label={`Play word ${idx + 1}`}
                        disabled={!t}
                        onClick={() => t && onPlayWord(t.startMs)}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#D4AF6A]/30 bg-[#07111F] text-[#D4AF6A] hover:border-[#D4AF6A] disabled:opacity-35"
                      >
                        <Play className="h-2.5 w-2.5 fill-current" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
