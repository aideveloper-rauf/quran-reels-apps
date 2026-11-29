import { CheckCircle2, ShieldCheck } from 'lucide-react';

const INTEGRITY_POINTS = [
  'Original, verified Quran text (Uthmani)',
  'Correct Surah & Ayah references',
  'Mapping and synchronization with recitation',
  'Transparent and trustworthy process',
];

export function IntegritySection() {
  return (
    <section id="about" className="border-b border-[#D4AF6A]/15 bg-[#07111F] py-12 md:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-r from-[#0A1E24] via-[#101C2C] to-[#0E1826] p-6 sm:p-8 lg:p-10">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            {/* Left: Shield Emblem + Headline */}
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center lg:col-span-6">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-[#0D806A] bg-[#0D806A]/20 text-[#34d399] shadow-lg">
                <ShieldCheck className="h-10 w-10" aria-hidden="true" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#F5F1E8]">
                  Quran Integrity &amp; Verification
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#AAB5C3]">
                  The Quran text in this platform is retrieved from an authentic, versioned
                  database (e.g., Uthmani script). It is never generated or modified by AI.
                </p>
                <p className="mt-2 text-xs text-[#D4AF6A]">
                  Deterministic content verification is separate from AI audio synchronization
                  confidence—uncertain word timings are flagged for manual review before export.
                </p>
              </div>
            </div>

            {/* Right: 4 Verification Pillars + Illuminated Rehal Stand */}
            <div className="flex flex-col items-center gap-5 sm:flex-row lg:col-span-6">
              <ul className="grid flex-1 gap-3">
                {INTEGRITY_POINTS.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2.5 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/65 p-3 text-sm text-[#F5F1E8]"
                  >
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#0D806A]"
                      aria-hidden="true"
                    />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="hidden w-36 shrink-0 overflow-hidden rounded-xl border border-[#D4AF6A]/35 bg-[#07111F] shadow-lg sm:block">
                <img
                  src="/images/quran-rehal.jpg"
                  alt="Ornamental wooden Quran stand"
                  loading="lazy"
                  className="h-44 w-full object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
