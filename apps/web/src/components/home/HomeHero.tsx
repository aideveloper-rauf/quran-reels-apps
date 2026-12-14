/**
 * Homepage hero (design 28, spec §1.3B). "Start Listening" scrolls to the Play Quran player and
 * starts it — the click is the visitor's own gesture, so browsers allow the sound.
 */
import { useMemo } from 'react';
import { ArrowRight, BookOpen, Clapperboard, Headphones, MoonStar } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';
import { useLang, type Lang } from '../../site/lang.ts';
import { StudioShowcase } from './StudioShowcase.tsx';

export const PLAY_QURAN_EVENT = 'qs:play-quran';

/** Today in the Umm al-Qura Hijri calendar, in the site language, worked out by the browser. */
function useHijriToday(lang: Lang) {
  return useMemo(() => {
    try {
      return new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura-nu-latn`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    } catch {
      return null;
    }
  }, [lang]);
}

export function HomeHero({ ayah = null }: { ayah?: QuranAyah | null }) {
  const { t, lang } = useLang();
  const hijri = useHijriToday(lang);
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
      <div className="absolute inset-0 -z-10 bg-gradient-to-r rtl:bg-gradient-to-l from-[#06101C] via-[#06101C]/80 to-[#06101C]/5 sm:from-[#06101C] sm:from-[28%] sm:via-[#06101C]/45 sm:via-[45%] sm:to-[#06101C]/25" />
      <div className="absolute inset-x-0 bottom-0 -z-10 h-24 bg-gradient-to-t from-[#06101C] to-transparent" />
      <svg className="pointer-events-none absolute -left-6 -top-6 -z-10 h-40 w-40 text-[#D4AF6A]/35" viewBox="0 0 100 100" aria-hidden="true">
        <path d="M2 98 V30 Q2 2 30 2 H98" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M10 98 V34 Q10 10 34 10 H98" fill="none" stroke="currentColor" strokeWidth="0.8" />
      </svg>

      <div className="mx-auto grid max-w-[1680px] items-center gap-10 px-3 py-9 sm:px-5 sm:py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)] lg:py-12 xl:grid-cols-[minmax(0,1fr)_600px] xl:gap-16">
        <div className="max-w-xl">
          {/* Greeting and today's Hijri date */}
          <p lang="ar" dir="rtl" className="w-fit font-quran text-[26px] leading-snug text-[#F5D27A] [text-shadow:0_2px_14px_rgba(0,0,0,0.6)] sm:text-[30px]" data-no-translate>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-[#A7F3D0]">{t('welcome')}</span>
            {hijri && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF6A]/45 bg-[#06101C]/70 px-3 py-1 text-xs font-semibold text-[#F5D27A] backdrop-blur">
                <MoonStar className="h-3.5 w-3.5" aria-hidden="true" />
                <time dateTime={new Date().toISOString().slice(0, 10)}>{hijri}</time>
              </span>
            )}
          </div>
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
            <Link
              to="/app/studio/new?method=quran"
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/5 px-5 py-3 text-sm font-bold text-[#F5F1E8] backdrop-blur transition hover:border-[#E9C46A]/60 hover:text-[#F5D27A] lg:hidden"
            >
              <Clapperboard className="h-5 w-5" aria-hidden="true" /> {t('createVideo')}
            </Link>
          </div>
          <p className="mt-5 hidden max-w-md text-sm leading-relaxed text-[#AAB5C3] lg:block">
            <span className="me-1.5 inline-flex rounded-full border border-[#E9C46A]/40 bg-[#E9C46A]/10 px-2 py-0.5 text-[11px] font-bold text-[#F5D27A]">{t('heroStudioTag')}</span>
            {t('scCaption')}
          </p>
        </div>
        <div className="hidden justify-self-center pb-6 lg:block">
          <StudioShowcase ayah={ayah} />
        </div>
      </div>
    </section>
  );
}
