import { Fragment } from 'react';
import { BookOpen, ChevronsRight, Layers, Mic, Play, Sparkles } from 'lucide-react';

const STEPS = [
  {
    num: 1,
    icon: BookOpen,
    title: 'Select Quran Verses',
    description: 'Choose a Surah and the Ayah(s) you want.',
  },
  {
    num: 2,
    icon: Mic,
    title: 'Choose Recitation',
    description: 'Pick our recitations or upload your own audio.',
  },
  {
    num: 3,
    icon: Layers,
    title: 'Customize Design',
    description: 'Pick a template, background, fonts and translation.',
  },
  {
    num: 4,
    icon: Sparkles,
    title: 'AI Synchronize',
    description: 'Automatically highlight each word with the recitation.',
  },
  {
    num: 5,
    icon: Play,
    title: 'Export & Share',
    description: 'Generate your video and share on Reels, TikTok, etc.',
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="border-b border-[#D4AF6A]/15 bg-[#081322] py-14 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-4">
            <span className="hidden items-center sm:flex" aria-hidden="true">
              <span className="h-px w-20 bg-gradient-to-r from-transparent to-[#D4AF6A]/70" />
              <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
            </span>
            <h2 className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-3xl">
              How It Works
            </h2>
            <span className="hidden items-center sm:flex" aria-hidden="true">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
              <span className="h-px w-20 bg-gradient-to-l from-transparent to-[#D4AF6A]/70" />
            </span>
          </div>
          <p className="mt-2 text-sm text-[#AAB5C3]">
            Create a professional Quran video in just a few simple steps.
          </p>
        </div>

        <div className="mt-12 flex flex-col items-stretch gap-5 md:flex-row md:items-center md:gap-2">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <Fragment key={step.num}>
                <div className="relative flex flex-1 flex-col items-center rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#101E30] to-[#0B1523] px-4 pb-5 pt-7 text-center shadow-lg transition hover:border-[#D4AF6A]/65">
                  <span className="absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-[#0D806A] text-xs font-bold text-[#F5F1E8] ring-2 ring-[#081322]">
                    {step.num}
                  </span>
                  <Icon className="h-7 w-7 text-[#D4AF6A]" aria-hidden="true" />
                  <h3 className="mt-3 text-sm font-semibold text-[#F5F1E8]">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#AAB5C3]">
                    {step.description}
                  </p>
                </div>
                {idx < STEPS.length - 1 && (
                  <ChevronsRight
                    aria-hidden="true"
                    className="hidden h-5 w-5 shrink-0 text-[#D4AF6A]/65 md:block"
                  />
                )}
              </Fragment>
            );
          })}
        </div>
      </div>
    </section>
  );
}
