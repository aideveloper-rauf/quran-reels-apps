import { AudioWaveform, BookOpen, Languages, Layers, Mic, ShieldCheck } from 'lucide-react';

const FEATURES = [
  {
    icon: BookOpen,
    title: 'Quran Explorer',
    description: 'Browse 114 Surahs, search and select any Ayah.',
  },
  {
    icon: ShieldCheck,
    title: 'Verified Quran Text',
    description: 'From an authentic, versioned Quran database.',
  },
  {
    icon: Mic,
    title: 'Recitation Library',
    description: 'Built-in recitations and upload your own audio.',
  },
  {
    icon: AudioWaveform,
    title: 'Word Synchronization',
    description: 'Automatic word-by-word highlighting with recitation.',
  },
  {
    icon: Layers,
    title: 'Video Templates',
    description: 'Beautiful, ready-made reels templates.',
  },
  {
    icon: Languages,
    title: 'Multilingual',
    description: 'Arabic + many translations worldwide.',
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="relative z-20 -mt-3 bg-[#07111F] pb-14 pt-4 md:pb-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="flex items-center justify-center gap-4">
            <span className="hidden items-center sm:flex" aria-hidden="true">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
            </span>
            <h2 className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-3xl">
              Why Choose Our Platform?
            </h2>
            <span className="hidden items-center sm:flex" aria-hidden="true">
              <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF6A]" />
            </span>
          </div>
          <p className="mt-2 text-sm text-[#AAB5C3]">
            A complete, free and easy solution to create authentic Quran videos for everyone.
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article
                key={f.title}
                className="group flex flex-col items-center rounded-2xl bg-gradient-to-b from-[#0E1D30] to-[#0A1626] px-4 py-6 text-center shadow-[0_12px_30px_rgba(0,0,0,0.25)] ring-1 ring-white/5 transition duration-300 hover:-translate-y-1 hover:ring-[#10B981]/40 hover:shadow-[0_18px_40px_rgba(16,185,129,0.15)]"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#0D806A]/85 bg-gradient-to-b from-[#0D806A]/40 to-[#07111F] text-[#D4AF6A] shadow-[0_0_20px_rgba(13,128,106,0.3)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-[#F5F1E8]">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#AAB5C3]">{f.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
