import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Loader2, Save } from 'lucide-react';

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
}: StepActionBarProps) {
  return (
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
        {hint && continueDisabled && <span className="truncate text-[10px] text-amber-300/90">{hint}</span>}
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
          onClick={onContinue}
          disabled={continueDisabled || continueBusy}
          title={continueDisabled && hint ? hint : undefined}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#E5C17B] to-[#C99B49] px-4 py-2 text-xs font-bold text-[#07111F] shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45 sm:px-5"
        >
          {continueBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          <span className="hidden sm:inline">{continueLabel}</span>
          <span className="sm:hidden">{step === 6 ? 'Export' : 'Next'}</span>
          {continueIcon ?? <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />}
        </button>
      </div>
    </footer>
  );
}
