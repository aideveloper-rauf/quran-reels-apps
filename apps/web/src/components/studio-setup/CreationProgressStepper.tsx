import { Fragment } from 'react';

const STEPS = [
  { num: 1, label: 'Setup' },
  { num: 2, label: 'Quran' },
  { num: 3, label: 'Audio' },
  { num: 4, label: 'Synchronization' },
  { num: 5, label: 'Design' },
  { num: 6, label: 'Editor' },
];

interface CreationProgressStepperProps {
  currentStep?: number;
  title?: string;
  subtitle?: string;
}

export function CreationProgressStepper({
  currentStep = 1,
  title = 'New Video Setup',
  subtitle = 'Configure your project settings and prepare your Quran video.',
}: CreationProgressStepperProps) {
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
                  <span
                    aria-current={isActive ? 'step' : undefined}
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold transition ${
                      isActive
                        ? 'border-2 border-[#D4AF6A] bg-[#D4AF6A] text-[#07111F] shadow-[0_0_16px_rgba(212,175,106,0.5)]'
                        : isDone
                          ? 'bg-[#0D806A] text-[#F5F1E8]'
                          : 'border border-[#D4AF6A]/35 bg-[#101C2C] text-[#AAB5C3]'
                    }`}
                  >
                    {step.num}
                  </span>
                  <span
                    className={`text-[11px] font-medium ${
                      isActive ? 'text-[#D4AF6A]' : 'text-[#AAB5C3]'
                    }`}
                  >
                    {step.label}
                  </span>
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
