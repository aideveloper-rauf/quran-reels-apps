import { Fragment } from 'react';
import { Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const STEPS = [
  { num: 1, label: 'Setup', path: '/app/studio/new' },
  { num: 2, label: 'Quran', path: '/app/studio/quran' },
  { num: 3, label: 'Audio', path: '/app/studio/audio' },
  { num: 4, label: 'Synchronization', path: '/app/studio/sync' },
  { num: 5, label: 'Design', path: '/app/studio/design' },
  { num: 6, label: 'Editor', path: '/app/studio/editor' },
];

interface CreationProgressStepperProps {
  currentStep?: number;
  title?: string;
  subtitle?: string;
  /** When set, completed steps become links back to that step of this project. */
  projectId?: string | null;
  /** Called before leaving via a step link (e.g. save the current step). */
  onBeforeNavigate?: () => Promise<unknown> | void;
}

export function CreationProgressStepper({
  currentStep = 1,
  title = 'New Video Setup',
  subtitle = 'Configure your project settings and prepare your Quran video.',
  projectId,
  onBeforeNavigate,
}: CreationProgressStepperProps) {
  const navigate = useNavigate();
  async function goTo(path: string) {
    if (!projectId) return;
    try {
      await onBeforeNavigate?.();
    } catch {
      // still navigate; the page shows its own save error on return
    }
    navigate(`${path}?projectId=${encodeURIComponent(projectId)}`);
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-3xl">{title}</h2>
        <p className="mt-1 text-xs text-[#AAB5C3] sm:text-sm">{subtitle}</p>
      </div>

      <span className="rounded-full border border-[#0D806A]/70 bg-[#0D806A]/25 px-3 py-1 text-xs font-semibold text-[#6ee7b7]">
        Step {currentStep} of {STEPS.length}
      </span>

      <nav aria-label="Creation progress" className="w-full pt-1">
        <ol className="flex items-center justify-between gap-1 sm:gap-2">
          {STEPS.map((step, idx) => {
            const isActive = step.num === currentStep;
            const isDone = step.num < currentStep;

            return (
              <Fragment key={step.num}>
                <li className="flex flex-col items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isActive || !projectId}
                    onClick={() => void goTo(step.path)}
                    aria-current={isActive ? 'step' : undefined}
                    aria-label={projectId && !isActive ? `Go to step ${step.num}: ${step.label}` : `Step ${step.num}: ${step.label}`}
                    title={projectId && !isActive ? `Go to ${step.label}` : undefined}
                    className="group flex flex-col items-center gap-1.5 disabled:cursor-default"
                  >
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                        isActive
                          ? 'border-2 border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F] shadow-[0_0_16px_rgba(212,175,106,0.5)]'
                          : isDone
                            ? 'bg-[#0D806A] text-[#F5F1E8] group-enabled:group-hover:ring-2 group-enabled:group-hover:ring-[#D4AF6A]/60'
                            : 'border border-[#D4AF6A]/35 bg-[#101C2C] text-[#AAB5C3] group-enabled:group-hover:border-[#D4AF6A]'
                      }`}
                    >
                      {step.num}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        isActive ? 'text-[#D4AF6A]' : isDone ? 'text-[#F5F1E8] group-enabled:group-hover:text-[#D4AF6A]' : 'text-[#AAB5C3]'
                      }`}
                    >
                      {step.label}
                      {isDone && <Check className="h-3 w-3 text-[#34d399]" aria-hidden="true" />}
                    </span>
                  </button>
                </li>
                {idx < STEPS.length - 1 && (
                  <li aria-hidden="true" className="mb-5 h-px flex-1 bg-[#D4AF6A]/25" />
                )}
              </Fragment>
            );
          })}
        </ol>
      </nav>
    </div>
  );
}
