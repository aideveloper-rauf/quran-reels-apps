import {
  AlertTriangle,
  CheckCircle2,
  History,
  Loader2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type {
  AlignmentRevisionItem,
  AlignmentStatus,
  VerificationCheckResult,
} from '@quran-reels/shared-types';

interface SyncStatusSidebarProps {
  status: AlignmentStatus | 'unaligned';
  totalAyahs: number;
  totalWords: number;
  audioDurationMs: number;
  avgConfidence: number | null;
  checks: VerificationCheckResult[];
  revisions: AlignmentRevisionItem[];
  errorMessage: string | null;
}

function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function SyncStatusSidebar({
  status,
  totalAyahs,
  totalWords,
  audioDurationMs,
  avgConfidence,
  checks,
  revisions,
  errorMessage,
}: SyncStatusSidebarProps) {
  const isApproved = status === 'approved';
  const isProcessing = status === 'processing' || status === 'queued';
  const isFailed = status === 'failed';

  return (
    <aside aria-label="Synchronization Status and Verification" className="flex flex-col gap-3">
      {/* Synchronization Status */}
      <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
        <h2 className="mb-2.5 border-b border-[#D4AF6A]/20 pb-2 text-xs font-bold text-[#F5F1E8]">
          Synchronization Status
        </h2>

        <div
          className={`flex items-start gap-2.5 rounded-xl border p-2.5 ${
            isApproved
              ? 'border-[#0D806A]/50 bg-[#0D806A]/15'
              : isProcessing
                ? 'border-[#D4AF6A]/45 bg-[#D4AF6A]/10'
                : isFailed
                  ? 'border-rose-500/45 bg-rose-950/30'
                  : 'border-amber-400/35 bg-amber-950/20'
          }`}
        >
          {isApproved ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#0D806A]" />
          ) : isProcessing ? (
            <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-[#D4AF6A]" />
          ) : isFailed ? (
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          ) : (
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
          )}
          <div>
            <p className="text-xs font-bold text-[#F5F1E8]">
              {isApproved
                ? 'Synchronized & Approved'
                : isProcessing
                  ? 'Aligning in Background...'
                  : isFailed
                    ? 'Alignment Failed'
                    : status === 'needs_review'
                      ? 'Needs Human Review'
                      : 'Pending Auto Sync'}
            </p>
            <p className="mt-0.5 text-[11px] text-[#AAB5C3]">
              {errorMessage
                ? errorMessage
                : isApproved
                  ? 'All word timings passed deterministic & human checks.'
                  : status === 'needs_review'
                    ? 'Review word timestamps below before approving.'
                    : 'Run Auto Sync (AI) to generate word timing candidates.'}
            </p>
          </div>
        </div>

        <dl className="mt-3 space-y-1.5 text-xs">
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Total Ayahs</dt>
            <dd className="font-semibold text-[#F5F1E8]">{totalAyahs}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Total Words</dt>
            <dd className="font-semibold text-[#F5F1E8]">{totalWords}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Audio Duration</dt>
            <dd className="font-mono font-semibold text-[#F5F1E8]">
              {formatClock(audioDurationMs)}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-[#AAB5C3]">Avg. Confidence</dt>
            <dd className="font-semibold text-[#7ee8d2]">
              {avgConfidence !== null ? `${Math.round(avgConfidence * 100)}%` : '--'}
            </dd>
          </div>
        </dl>
      </section>

      {/* Verification Checks */}
      <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
        <h2 className="mb-2.5 flex items-center gap-1.5 border-b border-[#D4AF6A]/20 pb-2 text-xs font-bold text-[#F5F1E8]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#D4AF6A]" />
          Verification Checks
        </h2>
        <ul className="space-y-2">
          {checks.map((chk) => (
            <li key={chk.code} className="flex items-start gap-2 text-[11px]">
              {chk.passed ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D806A]" />
              ) : (
                <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
              )}
              <div>
                <p className="font-medium text-[#F5F1E8]">{chk.label}</p>
                <p className="text-[10px] text-[#AAB5C3]">{chk.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Revision History */}
      <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
        <h2 className="mb-2.5 flex items-center gap-1.5 border-b border-[#D4AF6A]/20 pb-2 text-xs font-bold text-[#F5F1E8]">
          <History className="h-3.5 w-3.5 text-[#D4AF6A]" />
          Revision History
        </h2>
        {revisions.length === 0 ? (
          <p className="text-[11px] text-[#AAB5C3]">No saved revisions yet.</p>
        ) : (
          <ul className="max-h-40 space-y-2 overflow-y-auto pr-1">
            {revisions.map((rev, idx) => (
              <li
                key={rev.id}
                className="rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/75 p-2 text-[11px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F5F1E8]">
                    {rev.versionLabel} • {rev.actionType}
                  </span>
                  {idx === 0 && (
                    <span className="rounded-full border border-[#0D806A]/50 bg-[#0D806A]/20 px-1.5 py-0.5 text-[9px] font-semibold text-[#7ee8d2]">
                      Current
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[10px] text-[#AAB5C3]">{rev.summary}</p>
                <p className="mt-0.5 text-[10px] text-[#AAB5C3]/75">
                  {new Date(rev.createdAt).toLocaleTimeString()} • {rev.ayahCount} Ayahs
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
