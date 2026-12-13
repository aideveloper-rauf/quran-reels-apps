/**
 * Homepage hero (design 28, spec §1.3B). "Start Listening" scrolls to the Play Quran player and
 * starts it — the click is the visitor's own gesture, so browsers allow the sound.
 */
import { BookOpen, Headphones, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLang } from '../../site/lang.ts';

export const PLAY_QURAN_EVENT = 'qs:play-quran';

export function HomeHero() {
  const { t } = useLang();
  const startListening = () => {
    document.getElementById('play-quran')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.dispatchEvent(new Event(PLAY_QURAN_EVENT));
  };

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-[#D4AF6A]/20 bg-[#06101C]">
      <img
        src="/images/home/hero.webp"
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="absolute inset-y-0 right-0 -z-20 h-full w-full object-cover object-[70%_60%] brightness-125 saturate-[1.2] sm:w-[72%] rtl:left-0 rtl:right-auto"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r rtl:bg-gradient-to-l from-[#06101C] via-[#06101C]/80 to-[#06101C]/5 sm:from-[#06101C] sm:from-[28%] sm:via-[#06101C]/45 sm:via-[45%] sm:to-transparent" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-[#06101C] to-transparent" />
      <svg className="pointer-events-none absolute -left-6 -top-6 -z-10 h-40 w-40 text-[#D4AF6A]/35" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M2 98 V30 Q2 2 30 2 H98" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 98 V34 Q10 10 34 10 H98" fill="none" stroke="currentColor" strokeWidth="0.8" />
      </svg>

      <div className="mx-auto max-w-[1680px] px-3 py-9 sm:px-5 sm:py-10 lg:py-11">
        <div className="max-w-xl">
          <span className="inline-flex rounded-full border border-[#10B981]/50 bg-[#0D806A]/25 px-3 py-1 text-xs font-semibold text-[#A7F3D0]">Quran Studio</span>
          <h1 id="hero-title" className="mt-3 font-display text-4xl font-bold leading-[1.08] text-[#F5F1E8] sm:text-5xl lg:text-[52px]">
            {t('heroA')} <span className="block bg-gradient-to-b from-[#FDE68A] via-[#E9C46A] to-[#C9962E] bg-clip-text text-transparent">{t('heroB')}</span>
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-[#D5DCE6] sm:text-lg">
            {t('heroSub')}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to="/quran"
              className="inline-flex items-center gap-2 rounded-xl border border-[#34D399]/60 bg-gradient-to-b from-[#10B981] to-[#0D806A] px-5 py-3 text-sm font-bold text-white shadow-[0_0_24px_rgba(16,185,129,0.35)] transition hover:brightness-110"
            >
              <BookOpen className="h-5 w-5" aria-hidden="true" /> {t('read')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={startListening}
              className="inline-flex items-center gap-2 rounded-xl border border-[#E9C46A] bg-[#E9C46A]/10 px-5 py-3 text-sm font-bold text-[#F5D27A] transition hover:bg-[#E9C46A]/20"
            >
              <Headphones className="h-5 w-5" aria-hidden="true" /> {t('startListening')}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
