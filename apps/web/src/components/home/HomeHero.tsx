/**
 * Homepage hero ("Experience the Holy Quran"): greeting, today's Hijri date, the two ways in
 * (read & listen, or the Creator Studio) and a device scene — a phone playing Surah Al-Ikhlas with
 * word highlighting (verified text from our API) in front of a laptop showing a real screenshot of
 * the Creator Studio editor. A strip of what the site offers closes the banner.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Clapperboard,
  Headphones,
  Heart,
  Languages,
  Layers,
  MoonStar,
  Pause,
  Repeat,
  SkipBack,
  SkipForward,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { useLang, type Lang } from '../../site/lang.ts';

/** Starts the Play Quran player below the hero (fired by a visitor's click). */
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

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

/**
 * Surah Al-Ikhlas 112:1: words from our verified edition, English meaning from the translation
 * service. The edition stores the Bismillah as the first four words of ayah 1; like the reader, the
 * phone shows it as its own line above the ayah.
 */
function useIkhlas() {
  const [state, setState] = useState<{ basmala: string[]; words: string[]; translation: string | null } | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([api.getSurahAyahs(112).catch(() => null), api.discover.ayah('112:1', ['en.sahih']).catch(() => null)]).then(([ar, tr]) => {
      const a = ar?.ayahs.find((x: QuranAyah) => x.ayahNumber === 1);
      if (!live || !a) return;
      const all = a.words?.length ? a.words.map((w) => w.tokenCanonical) : a.textCanonical.split(/\s+/).filter(Boolean);
      const hasBasmala = all.length > 4 && all[0].startsWith('بِسْمِ');
      setState({ basmala: hasBasmala ? all.slice(0, 4) : [], words: hasBasmala ? all.slice(4) : all, translation: tr?.ayahs[0]?.text ?? null });
    });
    return () => {
      live = false;
    };
  }, []);
  return state;
}

function Lantern({ className, delay = '0s' }: { className: string; delay?: string }) {
  return (
    <svg viewBox="0 0 60 190" className={className} aria-hidden="true">
      <defs>
        <radialGradient id="qs-lantern-glow" cx="50%" cy="62%" r="50%">
          <stop offset="0%" stopColor="#FFE9A8" stopOpacity="0.95" />
          <stop offset="55%" stopColor="#F4B840" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#F4B840" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="qs-lantern-metal" x1="0" x2="1">
          <stop offset="0%" stopColor="#8A6424" />
          <stop offset="50%" stopColor="#E9C46A" />
          <stop offset="100%" stopColor="#8A6424" />
        </linearGradient>
      </defs>
      <line x1="30" y1="0" x2="30" y2="62" stroke="#B48A3C" strokeWidth="1.4" />
      <circle cx="30" cy="66" r="4" fill="none" stroke="url(#qs-lantern-metal)" strokeWidth="2" />
      <circle className="qs-flicker" style={{ animationDelay: delay }} cx="30" cy="122" r="46" fill="url(#qs-lantern-glow)" />
      <path d="M30 70 L46 86 H14 Z" fill="url(#qs-lantern-metal)" />
      <rect x="13" y="86" width="34" height="5" rx="1.5" fill="url(#qs-lantern-metal)" />
      <path d="M15 91 H45 L49 104 V140 L44 152 H16 L11 140 V104 Z" fill="#3A2710" stroke="url(#qs-lantern-metal)" strokeWidth="2" />
      <path className="qs-flicker" style={{ animationDelay: delay }} d="M19 98 H41 L44 107 V138 L40 146 H20 L16 138 V107 Z" fill="#FFD77A" />
      <path d="M30 98 V146 M16 118 H44" stroke="#8A6424" strokeWidth="1.6" opacity="0.8" />
      <path d="M16 152 H44 L38 162 H22 Z" fill="url(#qs-lantern-metal)" />
      <circle cx="30" cy="168" r="3.5" fill="#E9C46A" />
    </svg>
  );
}

function Ornament({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 text-[#F5D27A]">
      <span className="h-px w-10 bg-gradient-to-r from-transparent to-[#E9C46A] sm:w-16 rtl:bg-gradient-to-l" aria-hidden="true" />
      <span className="h-2 w-2 rotate-45 border border-[#E9C46A]" aria-hidden="true" />
      {children}
      <span className="h-2 w-2 rotate-45 border border-[#E9C46A]" aria-hidden="true" />
      <span className="h-px w-10 bg-gradient-to-l from-transparent to-[#E9C46A] sm:w-16 rtl:bg-gradient-to-r" aria-hidden="true" />
    </div>
  );
}

/** The phone: Surah Al-Ikhlas with the words lighting up one after another. */
function PhonePlayer({ lang }: { lang: Lang }) {
  const ayah = useIkhlas();
  const reduced = useReducedMotion();
  const words = ayah?.words ?? [];
  const [active, setActive] = useState(0);
  useEffect(() => {
    if (!words.length || reduced) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % (words.length + 1)), 750);
    return () => window.clearInterval(id);
  }, [words.length, reduced]);
  const ar = lang === 'ar';

  return (
    <Link
      to="/quran/112"
      aria-label="Listen to Surah Al-Ikhlas"
      className="group relative block w-[184px] rounded-[34px] 2xl:w-[214px] bg-gradient-to-b from-[#3A3F48] via-[#16191F] to-[#3A3F48] p-[7px] shadow-[0_30px_60px_rgba(0,0,0,0.6),0_0_0_1px_rgba(255,255,255,0.08)] transition duration-500 hover:-translate-y-1 xl:w-[200px]"
    >
      <div className="relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#0B1626] via-[#08111D] to-[#050B14] px-3.5 pb-4 pt-3">
        <span className="absolute left-1/2 top-2 h-[18px] w-[62px] -translate-x-1/2 rounded-full bg-black" aria-hidden="true" />
        <div className="mt-6 flex items-center justify-between text-[#E2E8F0]" dir="ltr">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span className="text-[13px] font-semibold" data-no-translate>
            {ar ? 'الإخلاص (١١٢)' : 'Al-Ikhlas (112)'}
          </span>
          <Heart className="h-4 w-4 fill-[#10B981] text-[#10B981]" aria-hidden="true" />
        </div>
        <div className="mx-auto mt-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#E9C46A]/70 font-quran text-sm text-[#F5D27A] shadow-[0_0_14px_rgba(233,196,106,0.35)]" data-no-translate>
          {ar ? '١' : '1'}
        </div>
        {ayah?.basmala.length ? (
          <p lang="ar" dir="rtl" className="mt-3 text-center font-quran text-[15px] text-[#F5D27A]/90" data-no-translate>
            {ayah.basmala.join(' ')}
          </p>
        ) : null}
        <p lang="ar" dir="rtl" className="mt-2 flex min-h-[56px] flex-wrap items-center justify-center gap-x-1 gap-y-1.5 font-quran text-[27px] leading-[1.7] text-white" data-no-translate>
          {words.length ? (
            words.map((w, i) => (
              <span
                key={i}
                className={`rounded-lg px-1 transition-all duration-300 ${i === active ? 'bg-[#0D806A] text-[#FDE68A] shadow-[0_0_16px_rgba(16,185,129,0.6)] ring-1 ring-[#34D399]/70' : ''}`}
              >
                {w}
              </span>
            ))
          ) : (
            <span className="h-7 w-32 animate-pulse rounded bg-white/10" />
          )}
        </p>
        {!ar && ayah?.translation && (
          <p className="mt-2 line-clamp-2 min-h-[34px] text-center text-[12px] italic leading-snug text-[#CBD5E1]" data-no-translate>
            {ayah.translation}
          </p>
        )}
        <div className="mt-4" dir="ltr">
          <div className="h-1 overflow-hidden rounded-full bg-white/10">
            <span className="qs-progress block h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399]" style={{ animationDuration: '9s', animationIterationCount: 'infinite' }} />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[9px] text-[#8FA0B5]" data-no-translate>
            <span>0:00</span>
            <span>0:21</span>
          </div>
          <div className="mt-2.5 flex items-center justify-between px-1 text-[#CBD5E1]">
            <Timer className="h-3.5 w-3.5" aria-hidden="true" />
            <SkipBack className="h-4 w-4" aria-hidden="true" />
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-b from-[#10B981] to-[#0D806A] text-white shadow-[0_0_18px_rgba(16,185,129,0.55)]">
              <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
            </span>
            <SkipForward className="h-4 w-4" aria-hidden="true" />
            <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
        </div>
      </div>
    </Link>
  );
}

/**
 * The laptop: the Creator Studio editor. The picture carries no Quran text of its own: the ayah on
 * the canvas and on the timeline clip is our verified Surah Al-Ikhlas 112:1, written on top.
 */
function StudioLaptop() {
  const ayah = useIkhlas();
  const words = ayah?.words ?? [];
  return (
    <Link to="/app/studio" aria-label="Open Creator Studio" className="group relative block" dir="ltr">
      <div className="relative rounded-t-[18px] border border-white/15 bg-gradient-to-b from-[#2A2F37] to-[#14171C] p-[9px] pb-[11px] shadow-[0_40px_80px_rgba(0,0,0,0.65)]">
        <span className="absolute left-1/2 top-[3px] h-1 w-1 -translate-x-1/2 rounded-full bg-[#4B5563]" aria-hidden="true" />
        <div className="relative overflow-hidden rounded-[6px] bg-black [container-type:inline-size]">
          <img
            src="/images/home/studio-editor.webp"
            alt="The Quran Studio Creator Studio video editor"
            width={1672}
            height={941}
            decoding="async"
            className="block aspect-[1672/941] w-full object-cover"
          />
          {words.length > 0 && (
            <>
              <p
                lang="ar"
                dir="rtl"
                className="absolute left-[59.2%] top-[35.8%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-quran text-[2.2cqw] font-bold leading-none text-white [text-shadow:0_0.2cqw_0.6cqw_rgba(0,0,0,0.8)]"
                data-no-translate
              >
                {words.map((w, i) => (
                  <span key={i} className={i === 2 ? 'text-[#FFD700] [text-shadow:0_0_1cqw_rgba(255,215,0,0.7)]' : ''}>
                    {w}{i < words.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </p>
              <p lang="ar" dir="rtl" className="absolute left-[47.1%] top-[85.2%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-quran text-[1cqw] font-bold leading-none text-white" data-no-translate>
                {words.join(' ')}
              </p>
            </>
          )}
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.09]" aria-hidden="true" />
        </div>
      </div>
      <div className="relative -mx-[7%] h-[14px] rounded-b-[14px] bg-gradient-to-b from-[#C9CDD3] via-[#8E949C] to-[#4B5058] shadow-[0_18px_30px_rgba(0,0,0,0.55)]" aria-hidden="true">
        <span className="absolute left-1/2 top-0 h-[5px] w-[16%] -translate-x-1/2 rounded-b-md bg-[#6B7078]" />
      </div>
    </Link>
  );
}

const FEATURES = [
  { icon: BookOpen, title: '114 Surahs', sub: 'The complete Quran' },
  { icon: Headphones, title: 'Famous Reciters', sub: 'Verified recitations' },
  { icon: ArrowRightLeft, title: 'Word-by-Word Sync', sub: 'Real-time highlighting' },
  { icon: Languages, title: 'Translations', sub: 'English, Tamil, Urdu & more' },
  { icon: Layers, title: 'Tafsir & Explanation', sub: 'Deeper understanding' },
  { icon: Clapperboard, title: 'Quran Video Creator', sub: 'Create, edit & share' },
];

export function HomeHero(_props: { ayah?: QuranAyah | null }) {
  const { t, lang } = useLang();
  const hijri = useHijriToday(lang);

  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-[#D4AF6A]/25 bg-[#050C17]">
      {/* Arches framing a lit mosque over the water, at night */}
      <img
        src="/images/home/hero-arch.webp"
        alt=""
        aria-hidden="true"
        fetchPriority="high"
        className="absolute inset-0 -z-30 h-full w-full object-cover object-[60%_45%] saturate-[1.1]"
      />
      <div className="absolute inset-0 -z-20 bg-gradient-to-r from-[#050C17] from-[8%] via-[#050C17]/80 via-[40%] to-[#050C17]/15 rtl:bg-gradient-to-l" />
      <div className="absolute inset-x-0 bottom-0 -z-20 h-1/2 bg-gradient-to-t from-[#050C17] via-[#050C17]/75 to-transparent" />
      <div className="absolute inset-x-0 top-0 -z-20 h-28 bg-gradient-to-b from-[#050C17]/70 to-transparent" />

      {/* Hanging lanterns */}
      <Lantern className="pointer-events-none absolute left-3 top-0 -z-10 hidden h-44 w-14 2xl:block" />
      <Lantern className="pointer-events-none absolute right-3 top-0 -z-10 hidden h-44 w-14 2xl:block" delay="1.3s" />

      <div className="mx-auto grid max-w-[1640px] items-center gap-14 px-5 pb-6 pt-10 sm:px-8 lg:px-12 lg:pt-12 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] xl:gap-4 2xl:px-20">
        <div className="max-w-[620px]">
          <p lang="ar" dir="rtl" className="w-fit font-quran text-[30px] leading-snug text-[#F5D27A] [text-shadow:0_2px_18px_rgba(233,196,106,0.35)] sm:text-[36px]" data-no-translate>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </p>
          <div className="mt-2">
            <Ornament>
              <span className="font-display text-lg font-semibold tracking-wide text-[#F5F1E8] sm:text-xl">{t('assalam')}</span>
            </Ornament>
          </div>
          {hijri && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-[#D4AF6A]/45 bg-[#050C17]/70 px-3 py-1 text-xs font-semibold text-[#F5D27A] backdrop-blur">
              <MoonStar className="h-3.5 w-3.5" aria-hidden="true" />
              <time dateTime={new Date().toISOString().slice(0, 10)}>{hijri}</time>
            </p>
          )}
          <h1 id="hero-title" className="mt-4 font-display font-bold leading-[1.02] [text-shadow:0_4px_30px_rgba(0,0,0,0.5)] rtl:leading-[1.5]">
            <span className="block text-4xl italic text-[#F5F1E8] sm:text-5xl xl:text-[56px] rtl:not-italic">{t('heroExp1')}</span>
            <span className="block w-fit bg-gradient-to-b from-[#FFF0B8] via-[#F2C94C] to-[#B8862B] bg-clip-text pb-2 pe-3 text-[52px] italic text-transparent sm:text-7xl xl:text-[84px] rtl:not-italic rtl:px-2 rtl:pt-1">
              {t('heroExp2')}
            </span>
          </h1>
          <p className="mt-1 font-display text-xl italic text-[#F5F1E8] sm:text-2xl xl:text-[28px] rtl:not-italic">{t('heroPillars')}</p>
          <p className="mt-4 max-w-[540px] text-[15px] leading-relaxed text-[#D5DCE6] sm:text-base xl:text-[17px]">{t('heroDesc')}</p>
          <div className="mt-7 flex flex-wrap gap-3.5">
            <Link
              to="/quran"
              className="inline-flex items-center gap-2.5 rounded-2xl border border-[#4ADE80]/70 bg-gradient-to-b from-[#16A34A] to-[#0B6B45] px-6 py-3.5 text-[15px] font-bold text-white shadow-[0_0_28px_rgba(34,197,94,0.45)] transition hover:brightness-110"
            >
              <BookOpen className="h-5 w-5" aria-hidden="true" /> {t('heroReadNow')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              to="/app/studio/new?method=quran"
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-b from-[#FDE68A] via-[#F2C94C] to-[#C9962E] px-6 py-3.5 text-[15px] font-bold text-[#111827] shadow-[0_0_28px_rgba(242,201,76,0.45)] transition hover:brightness-110"
            >
              <Clapperboard className="h-5 w-5" aria-hidden="true" /> {t('heroOpenStudio')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Phone in front of the laptop */}
        <div className="relative mx-auto mt-6 w-full max-w-[720px] pb-14 xl:mt-0 xl:max-w-[880px]">
          {/* Crescent moon */}
          <svg
            viewBox="0 0 100 100"
            className="qs-float-slow pointer-events-none absolute -top-16 start-[3%] h-16 w-16 drop-shadow-[0_0_24px_rgba(255,236,170,0.7)] xl:-top-14 xl:h-20 xl:w-20"
            aria-hidden="true"
          >
            <defs>
              <mask id="qs-crescent">
                <rect width="100" height="100" fill="white" />
                <circle cx="62" cy="40" r="36" fill="black" />
              </mask>
            </defs>
            <circle cx="46" cy="52" r="38" fill="#FFF4CF" mask="url(#qs-crescent)" />
          </svg>
          <div className="ms-[13%]">
            <StudioLaptop />
          </div>
          <div className="qs-float absolute bottom-0 start-0 z-10">
            <PhonePlayer lang={lang} />
          </div>
        </div>
      </div>

      {/* What the site offers */}
      <div className="mx-auto max-w-[1640px] px-5 pb-8 sm:px-8 lg:px-12 2xl:px-20">
        <ul className="grid grid-cols-2 gap-y-6 border-t border-[#D4AF6A]/20 pt-7 sm:grid-cols-3 xl:grid-cols-6">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <li key={f.title} className={`flex flex-col items-center px-2 text-center ${i ? 'xl:border-s xl:border-[#D4AF6A]/25' : ''}`}>
                <span className="flex h-14 w-14 items-center justify-center rounded-full border border-[#D4AF6A]/70 bg-gradient-to-b from-[#1F2A1E] to-[#0B1410] text-[#F2C94C] shadow-[0_0_18px_rgba(242,201,76,0.22)]">
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="mt-2.5 text-[15px] font-bold text-[#F5F1E8]">{f.title}</span>
                <span className="text-[13px] text-[#AAB5C3]">{f.sub}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
