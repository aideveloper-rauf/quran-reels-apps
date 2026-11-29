import { ArrowRight, BookOpen, Layers, Mic, Plus } from 'lucide-react';

interface StartCreatingSectionProps {
  creatingScratch: boolean;
  onCreateFromScratch: () => void;
  onStartWithTemplate: () => void;
  onUseMyRecitation: () => void;
  onStartWithQuran: () => void;
}

export function StartCreatingSection({
  creatingScratch,
  onCreateFromScratch,
  onStartWithTemplate,
  onUseMyRecitation,
  onStartWithQuran,
}: StartCreatingSectionProps) {
  const cards = [
    {
      title: 'Create from Scratch',
      description: 'Start a new video with your own selections.',
      icon: Plus,
      highlighted: true,
      disabled: creatingScratch,
      onClick: onCreateFromScratch,
    },
    {
      title: 'Start with Template',
      description: 'Choose a ready-made design and customize it.',
      icon: Layers,
      highlighted: false,
      disabled: false,
      onClick: onStartWithTemplate,
    },
    {
      title: 'Use My Recitation',
      description: 'Upload your own Quran recitation (audio).',
      icon: Mic,
      highlighted: false,
      disabled: false,
      onClick: onUseMyRecitation,
    },
    {
      title: 'Start with Quran',
      description: 'Select a Surah and Ayah(s) first, then design your video.',
      icon: BookOpen,
      highlighted: false,
      disabled: false,
      onClick: onStartWithQuran,
    },
  ];

  return (
    <section aria-labelledby="start-creating-heading" className="space-y-3">
      <div>
        <h2 id="start-creating-heading" className="text-lg font-bold text-[#F5F1E8]">
          <span className="mr-2 text-[#D4AF6A]" aria-hidden="true">
            &rarr;
          </span>
          Start Creating
        </h2>
        <p className="text-xs text-[#AAB5C3]">Choose how you want to begin your Quran video.</p>
      </div>

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.title}
              type="button"
              disabled={card.disabled}
              onClick={card.onClick}
              className={`group flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A] disabled:opacity-60 ${
                card.highlighted
                  ? 'border-[#D4AF6A]/80 bg-gradient-to-br from-[#0F2429] to-[#101C2C] shadow-[0_0_24px_rgba(212,175,106,0.14)] hover:border-[#D4AF6A]'
                  : 'border-[#D4AF6A]/25 bg-[#101C2C] hover:border-[#D4AF6A]/65 hover:bg-[#132236]'
              }`}
            >
              <div className="flex items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/45 bg-[#07111F] text-[#D4AF6A]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-[#F5F1E8]">
                    {card.disabled ? 'Creating...' : card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-snug text-[#AAB5C3]">{card.description}</p>
                </div>
              </div>
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D4AF6A] text-[#07111F] transition-transform group-hover:translate-x-0.5">
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
