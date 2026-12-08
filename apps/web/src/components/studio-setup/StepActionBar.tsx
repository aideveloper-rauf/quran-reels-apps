import { useEffect, useState, type ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, ArrowRight, Loader2, Save, X } from 'lucide-react';

const STEP_LABELS = ['Setup', 'Quran', 'Audio', 'Synchronization', 'Design', 'Editor'];

interface StepActionBarProps {
  step: number;
  backLabel: string;
  onBack: () => void;
  onSave?: () => void;
  saving?: boolean;
  saveDisabled?: boolean;
  /** Extra secondary actions (e.g. "Preview Full Video"), shown between Save and Continue. */
  extra?: ReactNode;
  continueLabel: string;
  onContinue: () => void;
  continueDisabled?: boolean;
  continueBusy?: boolean;
  continueIcon?: ReactNode;
  /** Optional reason shown when Continue is disabled. */
  hint?: string | null;
  /**
   * The step is still loading its saved data. Continue shows "Loading…", and a click made now
   * is remembered and carried out as soon as loading finishes (never silently dropped).
   */
  loading?: boolean;
  /** Latest page error (e.g. the server refused to continue). Shown right above the bar. */
  error?: string | null;
}

/**
 * The creation-flow footer. It is rendered OUTSIDE the scrolling <main>, so Back / Save /
 * Continue sit in exactly the same place on every step (1 – 6), on desktop and mobile.
 */
export function StepActionBar({
  step,
  backLabel,
  onBack,
  onSave,
  saving = false,
  saveDisabled = false,
  extra,
  continueLabel,
  onContinue,
  continueDisabled = false,
  continueBusy = false,
  continueIcon,
  hint,
  error,
  loading = false,
}: StepActionBarProps) {
  const [pendingContinue, setPendingContinue] = useState(false);
  // A blocked Continue still responds: it explains what is missing instead of doing nothing.
  const [blockedMsg, setBlockedMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!blockedMsg) return;
    const id = window.setTimeout(() => setBlockedMsg(null), 6000);
    return () => window.clearTimeout(id);
  }, [blockedMsg]);
  useEffect(() => {
    if (!continueDisabled) setBlockedMsg(null);
  }, [continueDisabled]);

  // Errors normally render at the top of a long page; repeat them here where the user clicked.
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  useEffect(() => {
    setErrorMsg(error ?? null);
    if (!error) return;
    const id = window.setTimeout(() => setErrorMsg(null), 8000);
    return () => window.clearTimeout(id);
  }, [error]);

  function handleContinue() {
    if (continueBusy) return;
    if (loading) {
      setPendingContinue(true);
      return;
    }
    if (continueDisabled) {
      setBlockedMsg(hint || 'Complete this step before continuing.');
      return;
    }
    onContinue();
  }

  // Run a click that happened while loading once the step is ready.
  useEffect(() => {
    if (!pendingContinue || loading) return;
    setPendingContinue(false);
    if (continueDisabled) setBlockedMsg(hint || 'Complete this step before continuing.');
    else onContinue();
  }, [pendingContinue, loading, continueDisabled, hint, onContinue]);

  const busy = continueBusy || (loading && pendingContinue);

  return (
    <div className="relative shrink-0">
      {errorMsg && !blockedMsg && (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-full mb-2 flex items-start gap-2 rounded-xl border border-rose-400/50 bg-[#2a1018] px-3 py-2.5 text-xs text-rose-100 shadow-xl sm:left-auto sm:right-5 sm:max-w-md"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" aria-hidden="true" />
          <span className="flex-1">{errorMsg}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setErrorMsg(null)} className="text-rose-200/80 hover:text-rose-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
      {blockedMsg && (
        <div
          role="alert"
          className="absolute inset-x-3 bottom-full mb-2 flex items-start gap-2 rounded-xl border border-amber-400/50 bg-[#2a2110] px-3 py-2.5 text-xs text-amber-100 shadow-xl sm:left-auto sm:right-5 sm:max-w-md"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span className="flex-1">{blockedMsg}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setBlockedMsg(null)} className="text-amber-200/80 hover:text-amber-100">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    <footer
      aria-label="Step navigation"
      className="z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-t border-[#D4AF6A]/25 bg-[#07111F]/95 px-3 backdrop-blur sm:px-5"
    >
      <button
        type="button"
        onClick={onBack}
        className="inline-flex min-w-0 shrink-0 items-center gap-2 rounded-xl border border-[#D4AF6A]/30 bg-[#101C2C] px-3 py-2 text-xs font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A] sm:px-4"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">{backLabel}</span>
        <span className="sm:hidden">Back</span>
      </button>

      <div className="hidden min-w-0 flex-1 flex-col items-center gap-1 md:flex" aria-hidden="true">
        <span className="text-[11px] font-semibold text-[#AAB5C3]">
          Step {step} of 6 · <span className="text-[#D4AF6A]">{STEP_LABELS[step - 1]}</span>
        </span>
        <span className="flex gap-1">
          {STEP_LABELS.map((l, i) => (
            <span
              key={l}
              className={`h-1 w-6 rounded-full ${i + 1 < step ? 'bg-[#0D806A]' : i + 1 === step ? 'bg-[#D4AF6A]' : 'bg-white/10'}`}
            />
          ))}
        </span>
        {loading ? (
          <span className="flex items-center gap-1 text-[10px] text-[#AAB5C3]"><Loader2 className="h-3 w-3 animate-spin" /> Loading your project…</span>
        ) : (
          hint && continueDisabled && <span className="truncate text-[10px] text-amber-300/90">{hint}</span>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {onSave && (
          <button
            type="button"
            onClick={onSave}
            disabled={saving || saveDisabled}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D4AF6A]/40 bg-[#101C2C] px-3 py-2 text-xs font-semibold text-[#F5F1E8] transition hover:border-[#D4AF6A] disabled:opacity-45 sm:px-4"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D4AF6A]" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5 text-[#D4AF6A]" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{saving ? 'Saving…' : 'Save Draft'}</span>
          </button>
        )}
        {extra}
        <button
          type="button"
          onClick={handleContinue}
          aria-disabled={continueDisabled || continueBusy || loading}
          aria-busy={busy}
          disabled={continueBusy}
          title={continueDisabled && hint ? hint : undefined}
          className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-2 text-xs font-bold text-[#07111F] shadow-lg transition hover:brightness-105 disabled:cursor-wait sm:px-5 ${
            continueDisabled && !loading ? 'opacity-55 saturate-50' : ''
          }`}
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span className="hidden sm:inline">{continueLabel}</span>
          <span className="sm:hidden">{step === 6 ? 'Export' : 'Next'}</span>
          {continueIcon ?? <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>
    </footer>
    </div>
  );
}
