/**
 * "Quran Integrity & Verification": how the Quran text stays exact, as a chain of four steps, with a
 * verification card naming the edition actually served by the API. Every claim here describes what
 * the platform really does (see the content-sources page); no counts or badges are invented.
 */
import { BadgeCheck, BookMarked, CheckCircle2, Database, LockKeyhole, ShieldCheck, AudioLines, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

const STEPS = [
  {
    icon: Database,
    title: 'One verified source',
    text: 'The Arabic text is the Tanzil Uthmani edition, kept as a fixed, versioned copy in our own database.',
  },
  {
    icon: LockKeyhole,
    title: 'Read-only — never changed by AI',
    text: 'The Quran text is never generated, rewritten or autocorrected by AI. It is shown exactly as it is stored.',
  },
  {
    icon: BookMarked,
    title: 'Exact surah and ayah references',
    text: 'Every ayah keeps its surah and ayah number, so every verse you read, hear or share can be traced.',
  },
  {
    icon: AudioLines,
    title: 'Checked recitation sync',
    text: 'Words are highlighted only when their timing is verified. Uncertain timings are flagged for review before any video is exported.',
  },
];

const CHECKS = ['Text identical to the source edition', 'No AI changes to the Quran text', 'Surah and ayah references kept', 'Verification before every video export'];

/** Faint eight-pointed star pattern behind the section. */
function StarPattern() {
  return (
    <svg className="pointer-events-none absolute inset-0 -z-10 h-full w-full text-[#D4AF6A]/[0.05]" aria-hidden="true">
      <defs>
        <pattern id="qs-star" width="64" height="64" patternUnits="userSpaceOnUse">
          <path d="M32 6l7 19 19 7-19 7-7 19-7-19-19-7 19-7z" fill="none" stroke="currentColor" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#qs-star)" />
    </svg>
  );
}

export function IntegritySection({ editionId }: { editionId?: string }) {
  const edition = editionId || 'tanzil-uthmani-v1';
  return (
    <section id="about" aria-labelledby="integrity-title" className="relative isolate overflow-hidden bg-[#07111F] py-16 md:py-20">
      <StarPattern />
      <div className="pointer-events-none absolute left-1/2 top-0 -z-10 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-[#0D806A]/15 blur-[110px]" />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#34D399]/40 bg-[#0D806A]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-[0.18em] text-[#A7F3D0]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Trust &amp; authenticity
          </span>
          <h2 id="integrity-title" className="mt-4 font-display text-3xl font-bold leading-tight text-[#F5F1E8] sm:text-4xl">
            Quran Integrity <span className="text-[#E9C46A]">&amp; Verification</span>
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#AAB5C3]">
            Every letter you read, hear and share on Quran Studio comes from one verified source — and stays exactly as it is.
          </p>
        </div>

        <div className="mt-12 grid items-stretch gap-8 lg:grid-cols-12">
          {/* The chain of trust */}
          <ol className="relative grid gap-4 lg:col-span-7">
            <span className="absolute bottom-10 start-[27px] top-10 w-px bg-gradient-to-b from-[#34D399]/70 via-[#D4AF6A]/50 to-[#34D399]/70" aria-hidden="true" />
            {STEPS.map((s, i) => {
              const Icon = s.icon;
              return (
                <li key={s.title} className="group relative flex gap-4 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-[#0E1D30] to-[#0A1626] p-4 transition duration-300 hover:border-[#D4AF6A]/40 hover:shadow-[0_14px_36px_rgba(0,0,0,0.35)] sm:p-5">
                  <span className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#34D399]/45 bg-[#06201A] text-[#34D399] shadow-[0_0_20px_rgba(16,185,129,0.2)] transition group-hover:scale-105">
                    <Icon className="h-6 w-6" aria-hidden="true" />
                    <span className="absolute -end-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#E9C46A] text-[11px] font-bold text-[#07111F]">{i + 1}</span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-semibold text-[#F5F1E8]">{s.title}</span>
                    <span className="mt-1 block text-sm leading-relaxed text-[#AAB5C3]">{s.text}</span>
                  </span>
                </li>
              );
            })}
          </ol>

          {/* Verification card */}
          <div className="relative overflow-hidden rounded-3xl border border-[#D4AF6A]/40 bg-gradient-to-b from-[#12233A] to-[#0A1626] shadow-[0_24px_60px_rgba(0,0,0,0.45)] lg:col-span-5">
            <div className="relative h-48 overflow-hidden">
              <img src="/images/quran-rehal.jpg" alt="An open Quran on a carved wooden stand" loading="lazy" className="h-full w-full object-cover object-center" />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0A1626]/30 to-[#12233A]" />
              <span className="absolute start-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1 text-xs font-bold text-white shadow-lg">
                <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Verified
              </span>
            </div>
            <div className="p-6 pt-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#D4AF6A]">Verified edition</p>
              <p className="mt-1.5 inline-flex rounded-lg border border-[#D4AF6A]/35 bg-black/30 px-3 py-1.5 font-mono text-sm text-[#F5D27A]" dir="ltr" data-no-translate>
                {edition}
              </p>
              <ul className="mt-5 grid gap-2.5">
                {CHECKS.map((c) => (
                  <li key={c} className="flex items-center gap-2.5 text-sm text-[#E2E8F0]">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" /> {c}
                  </li>
                ))}
              </ul>
              <Link to="/content-sources" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#E9C46A] hover:underline">
                How we source our content <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
