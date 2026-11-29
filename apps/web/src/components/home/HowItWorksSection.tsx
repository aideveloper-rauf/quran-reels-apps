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
    <section id="how-it-works" className="border-b border-[#D4AF6A]/15 bg-[#0A1626] py-14 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-4">
            <span className="gold-divider hidden w-20 sm:block" aria-hidden="true" />
            <h2 className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-3xl">
              How It Works
            </h2>
            <span className="gold-divider hidden w-20 sm:block" aria-hidden="true" />
          </div>
          <p className="mt-2.5 text-sm text-[#AAB5C3]">
            Create a professional Quran video in just a few simple steps.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-5">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div key={step.num} className="relative flex items-stretch">
                <div className="flex w-full flex-col items-center rounded-xl border border-[#D4AF6A]/25 bg-[#101C2C] p-5 pt-7 text-center">
                  <span className="absolute -top-3.5 left-1/2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full border border-[#D4AF6A] bg-[#0D806A] text-xs font-bold text-[#F5F1E8]">
                    {step.num}
                  </span>
                  <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-[#D4AF6A]/30 bg-[#07111F] text-[#D4AF6A]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-3.5 text-sm font-semibold text-[#F5F1E8]">{step.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#AAB5C3]">
                    {step.description}
                  </p>
                </div>
                {idx < STEPS.length - 1 && (
                  <ChevronsRight
                    aria-hidden="true"
                    className="mx-1 hidden h-5 w-5 shrink-0 self-center text-[#D4AF6A]/60 md:block"
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
