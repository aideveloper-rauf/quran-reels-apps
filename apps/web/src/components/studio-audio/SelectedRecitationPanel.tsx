import {
  AlertTriangle,
  CheckCircle2,
  Headphones,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { Recitation } from '@quran-reels/shared-types';
import { RealAudioPlayer } from './RealAudioPlayer.tsx';

export interface RecitationCompatibilityResult {
  compatible: boolean;
  missingVerses: Array<{ surahNumber: number; ayahNumber: number }>;
  checks: Array<{ code: string; label: string; passed: boolean; detail: string }>;
  summaryMessage: string;
}

interface SelectedRecitationPanelProps {
  recitation: Recitation | null;
  streamUrl: string | null;
  streamLoading: boolean;
  streamError: string | null;
  compatibility: RecitationCompatibilityResult | null;
  validating: boolean;
  autoPlaySeq?: number;
}

function formatReading(reading: string): string {
  if (reading === 'hafs_an_asim') return "Hafs 'an Asim";
  if (reading === 'warsh_an_nafi') return "Warsh 'an Nafi";
  return reading;
}

export function SelectedRecitationPanel({
  recitation,
  streamUrl,
  streamLoading,
  streamError,
  compatibility,
  validating,
  autoPlaySeq = 0,
}: SelectedRecitationPanelProps) {
  return (
    <aside
      aria-label="Selected Recitation"
      className="flex flex-col justify-between gap-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[540px] lg:overflow-y-auto"
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2.5">
          <h2 className="flex items-center gap-2 text-sm font-bold text-[#F5F1E8]">
            <Headphones className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
            Selected Recitation
          </h2>
          {recitation && (
            <span className="rounded-full border border-[#D4AF6A]/35 bg-[#07111F] px-2 py-0.5 text-[10px] font-medium text-[#D4AF6A]">
              {!recitation.isUserUpload ? 'Verified Library' : 'User Upload'}
            </span>
          )}
        </div>

        {!recitation ? (
          <div className="flex h-64 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#D4AF6A]/25 bg-[#07111F]/50 p-4 text-center">
            <Headphones className="h-7 w-7 text-[#D4AF6A]/50" aria-hidden="true" />
            <p className="text-xs font-medium text-[#F5F1E8]">No Recitation Selected</p>
            <p className="text-[11px] text-[#AAB5C3]">
              Select a reciter from the library or upload your own audio file to inspect waveform &amp; compatibility.
            </p>
          </div>
        ) : (
          <>
            {/* Reciter Summary */}
            <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/80 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#F5F1E8]">{recitation.reciterName}</p>
                  {recitation.reciterNameArabic && (
                    <p dir="rtl" className="font-arabic text-sm text-[#D4AF6A]">
                      {recitation.reciterNameArabic}
                    </p>
                  )}
                </div>
                <span className="rounded-md border border-[#0D806A]/40 bg-[#0D806A]/20 px-2 py-0.5 text-[10px] font-medium text-[#7ee8d2]">
                  {formatReading(recitation.reading)}
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-2 gap-2 border-t border-[#D4AF6A]/15 pt-2 text-[11px]">
                <div>
                  <span className="text-[#AAB5C3]">Coverage</span>
                  <p className="font-medium text-[#F5F1E8]">
                    Surah {recitation.surahNumber} ({recitation.ayahStart}–{recitation.ayahEnd})
                  </p>
                </div>
                <div>
                  <span className="text-[#AAB5C3]">License</span>
                  <p className="font-medium text-[#F5F1E8]">{recitation.licenseType}</p>
                </div>
              </div>
            </div>

            {/* Real Audio Player */}
            <RealAudioPlayer
              streamUrl={streamUrl}
              loading={streamLoading}
              error={streamError}
              fallbackDurationMs={recitation.durationMs}
              autoPlaySeq={autoPlaySeq}
            />

            {/* Compatibility Engine Result */}
            <div className="rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/80 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F1E8]">
                  <ShieldCheck className="h-4 w-4 text-[#D4AF6A]" aria-hidden="true" />
                  Recitation Compatibility
                </span>
                {validating && <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF6A]" />}
              </div>

              {validating && !compatibility ? (
                <p className="text-[11px] text-[#AAB5C3]">
                  Validating Qira&apos;at, Ayah coverage, and audio integrity...
                </p>
              ) : compatibility ? (
                <div className="space-y-2">
                  <div
                    className={`flex items-start gap-2 rounded-lg border p-2 text-[11px] ${
                      compatibility.compatible
                        ? 'border-[#0D806A]/40 bg-[#0D806A]/15 text-[#7ee8d2]'
                        : 'border-amber-400/35 bg-amber-950/30 text-amber-200'
                    }`}
                  >
                    {compatibility.compatible ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    )}
                    <span>{compatibility.summaryMessage}</span>
                  </div>

                  <ul className="space-y-1.5">
                    {compatibility.checks.map((chk) => (
                      <li
                        key={chk.code}
                        className="flex items-start gap-2 text-[11px]"
                      >
                        {chk.passed ? (
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D806A]" aria-hidden="true" />
                        ) : (
                          <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" aria-hidden="true" />
                        )}
                        <div>
                          <span className="font-medium text-[#F5F1E8]">{chk.label}: </span>
                          <span className="text-[#AAB5C3]">{chk.detail}</span>
                        </div>
                      </li>
                    ))}
                  </ul>

                  {compatibility.missingVerses.length > 0 && (
                    <div className="rounded-lg border border-red-400/30 bg-red-950/25 p-2 text-[11px] text-red-200">
                      <p className="font-semibold">Missing Selected Verses:</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {compatibility.missingVerses.slice(0, 8).map((v) => (
                          <span
                            key={`${v.surahNumber}:${v.ayahNumber}`}
                            className="rounded bg-red-900/50 px-1.5 py-0.5 font-mono text-[10px]"
                          >
                            {v.surahNumber}:{v.ayahNumber}
                          </span>
                        ))}
                        {compatibility.missingVerses.length > 8 && (
                          <span className="text-[10px] text-red-300">
                            +{compatibility.missingVerses.length - 8} more
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
