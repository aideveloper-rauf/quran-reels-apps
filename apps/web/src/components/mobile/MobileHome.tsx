/**
 * Phone home screen (below 768px), after the Quran Studio app design: ayah carousel over the
 * mosque arch, the two main actions, quick tiles, continue reading, popular surahs and the daily
 * ayah. Arabic is always our verified text (exported unchanged); translations come from Qurani.ai.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BookOpen,
  BookOpenText,
  Bookmark,
  ChevronRight,
  Clapperboard,
  Globe,
  GraduationCap,
  Headphones,
  Layers,
  ListMusic,
  MoonStar,
  Play,
  Search,
  X,
} from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { useLang } from '../../site/lang.ts';
import { listenStorage } from '../listen/listenData.ts';

/** Wraps a translation in quotes unless the provider's text already carries its own. */
const quoted = (t: string) => (/["“”]/.test(t) ? t : `“${t}”`);

const QURAN_FONT = "'Amiri Quran','Amiri',serif";

/** Carousel ayahs and the daily-ayah rotation (references only; the text is loaded). */
const HERO_REFS: Array<[number, number]> = [
  [13, 28],
  [2, 152],
  [94, 6],
  [40, 60],
];
const DAILY_REFS: Array<[number, number]> = [
  [16, 127], [2, 153], [3, 139], [14, 7], [29, 69], [50, 16], [94, 5], [2, 286], [65, 3], [39, 53], [20, 114], [3, 200],
];

const POPULAR: Array<{ surah: number; img: string }> = [
  { surah: 18, img: '/images/m/surah-kahf.webp' },
  { surah: 36, img: '/images/m/surah-yasin.webp' },
  { surah: 67, img: '/images/m/surah-mulk.webp' },
  { surah: 55, img: '/images/m/surah-rahman.webp' },
  { surah: 56, img: '/images/m/surah-waqiah.webp' },
  { surah: 1, img: '/images/m/surah-fatihah.webp' },
];

interface LoadedAyah {
  surah: number;
  ayah: number;
  arabic: string;
  translation: string | null;
}

/** Verified Arabic (our edition) + the English translation of one ayah. */
async function loadAyah(surah: number, ayah: number): Promise<LoadedAyah | null> {
  const [ar, tr] = await Promise.all([
    api.getSurahAyahs(surah).catch(() => null),
    api.discover.ayah(`${surah}:${ayah}`, ['en.sahih']).catch(() => null),
  ]);
  const arabic = ar?.ayahs.find((a) => a.ayahNumber === ayah)?.textCanonical;
  if (!arabic) return null;
  return { surah, ayah, arabic, translation: tr?.ayahs[0]?.text ?? null };
}

const card = 'rounded-2xl border border-[#1F5C49]/70 bg-gradient-to-b from-[#0B2C23]/95 to-[#071F19]/95 shadow-[0_8px_24px_rgba(0,0,0,0.3)]';

function Lantern({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 40 120" className={className} aria-hidden="true">
      <line x1="20" y1="0" x2="20" y2="38" stroke="#C9A55C" strokeWidth="1.2" />
      <path d="M12 40 h16 l-3 6 h-10z" fill="#B88A3A" />
      <path d="M11 46 h18 l3 10 v26 l-4 8 h-16 l-4 -8 v-26z" fill="#F6C766" opacity="0.92" />
      <path d="M15 52 h10 v28 h-10z" fill="#FFF1C2" opacity="0.9" />
      <path d="M11 46 h18 l3 10 v26 l-4 8 h-16 l-4 -8 v-26z" fill="none" stroke="#8E6526" strokeWidth="1.4" />
      <path d="M14 90 h12 l-3 7 h-6z" fill="#B88A3A" />
      <circle cx="20" cy="66" r="18" fill="#FFD27A" opacity="0.18" />
    </svg>
  );
}

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-2.5 mt-6 text-lg font-bold text-[#F5F1E8]">{children}</h2>;
}

/** `afterHero` is placed right below the hero (the homepage puts the Play Quran player there). */
export function MobileHome({ afterHero }: { afterHero?: ReactNode } = {}) {
  const { t, lang } = useLang();
  const hijri = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(`${lang}-u-ca-islamic-umalqura-nu-latn`, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    } catch {
      return null;
    }
  }, [lang]);
  const navigate = useNavigate();
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [hero, setHero] = useState<LoadedAyah[]>([]);
  const [slide, setSlide] = useState(0);
  const [daily, setDaily] = useState<LoadedAyah | null>(null);
  const [dailyClosed, setDailyClosed] = useState(false);
  const [progress] = useState(() => listenStorage.progress());
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    let alive = true;
    api.getSurahs().then((r) => alive && setSurahs(r.surahs)).catch(() => undefined);
    void Promise.all(HERO_REFS.map(([s, a]) => loadAyah(s, a))).then((list) => alive && setHero(list.filter((x): x is LoadedAyah => Boolean(x))));
    const day = Math.floor(Date.now() / 86_400_000);
    const [ds, da] = DAILY_REFS[day % DAILY_REFS.length];
    void loadAyah(ds, da).then((x) => alive && setDaily(x));
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (hero.length < 2) return;
    const t = window.setInterval(() => setSlide((s) => (s + 1) % hero.length), 8000);
    return () => window.clearInterval(t);
  }, [hero.length, slide]);

  const name = (n: number) => surahs[n - 1]?.nameTransliteration ?? `Surah ${n}`;
  const current = hero[slide] ?? null;
  const last = progress.last;
  const lastMeta = last ? surahs[last.surah - 1] : null;
  const lastPct = last && lastMeta ? Math.min(100, Math.round(((progress.furthest[String(last.surah)] ?? last.ayah) / lastMeta.ayahCount) * 100)) : 0;

  const tiles: Array<{ label: string; sub?: string; icon: typeof BookOpen; to: string }> = [
    { label: '114', sub: 'Surahs', icon: BookOpenText, to: '/quran?panel=surahs' },
    { label: 'Reciters', icon: Headphones, to: '/quran?panel=reciters' },
    { label: 'Translation', icon: Globe, to: '/quran?tab=translation' },
    { label: 'Tafsir', icon: Layers, to: '/quran?tab=tafsir' },
    { label: 'Bookmarks', icon: Bookmark, to: '/quran?panel=library' },
    { label: 'Playlists', icon: ListMusic, to: '/quran?panel=playlists' },
  ];
  const quick: Array<{ label: string; icon: typeof BookOpen; to: string; on?: boolean }> = [
    { label: 'Listen', icon: Headphones, to: '/quran?mode=audio' },
    { label: 'Read', icon: BookOpen, to: '/quran?mode=word', on: true },
    { label: 'Videos', icon: Clapperboard, to: '/app/studio' },
    { label: 'Learn', icon: GraduationCap, to: '/quran?learn=1' },
  ];

  return (
    <div
      className="pb-6 text-[#F5F1E8]"
      style={{
        background:
          'radial-gradient(600px 380px at 50% 0%, rgba(16,120,90,0.35), transparent 70%), radial-gradient(500px 300px at 100% 60%, rgba(13,128,106,0.14), transparent), #03140F',
      }}
    >
      {/* Greeting and today's Hijri date */}
      <div className="px-4 pt-3 text-center">
        <p lang="ar" dir="rtl" data-no-translate className="font-quran text-[22px] leading-snug text-[#F5D27A]">
          السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
        </p>
        <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
          <span className="text-xs font-semibold text-[#A7F3D0]">{t('welcome')}</span>
          {hijri && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#D4AF6A]/40 bg-black/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#F5D27A]">
              <MoonStar className="h-3 w-3" aria-hidden="true" /> {hijri}
            </span>
          )}
        </div>
      </div>

      {/* Hero: ayah carousel under the mosque arch */}
      <section className="relative mx-3 mt-2" aria-roledescription="carousel" aria-label="Ayahs from the Quran">
        <div className="relative mx-auto aspect-[4/3] w-[74%] max-w-[300px] overflow-hidden rounded-t-[999px] rounded-b-2xl border-2 border-[#D4AF6A]/70 shadow-[0_0_40px_rgba(212,175,106,0.25)]">
          <img src="/images/m/hero-mosque.webp" alt="" className="h-full w-full object-cover object-[30%_55%]" />
          <div className="absolute inset-0 bg-gradient-to-b from-[#03140F]/10 via-transparent to-[#03140F]/70" />
          <svg viewBox="0 0 24 24" className="absolute left-1/2 top-[14%] h-7 w-7 -translate-x-1/2 text-[#FDF3D2]" aria-hidden="true">
            <path fill="currentColor" d="M14.5 2.5a9.5 9.5 0 1 0 7 15.9A8 8 0 1 1 14.5 2.5z" />
          </svg>
        </div>
        <Lantern className="pointer-events-none absolute left-1 top-0 h-24 w-8 drop-shadow-[0_0_14px_rgba(255,200,100,0.6)]" />
        <Lantern className="pointer-events-none absolute right-1 top-0 h-24 w-8 drop-shadow-[0_0_14px_rgba(255,200,100,0.6)]" />

        <div
          className="relative mt-3 px-1 text-center"
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (touchX.current === null || hero.length < 2) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) < 40) return;
            setSlide((s) => (s + (dx < 0 ? 1 : hero.length - 1)) % hero.length);
          }}
        >
          {current ? (
            <Link to={`/quran/${current.surah}?ayah=${current.ayah}`} className="block" aria-live="polite">
              <p dir="rtl" lang="ar" className={`mx-auto max-w-full break-words px-2 leading-[1.9] text-[#FDF6E3] [text-shadow:0_2px_12px_rgba(0,0,0,0.6)] ${current.arabic.length > 90 ? 'text-[20px]' : 'text-[24px]'}`} style={{ fontFamily: QURAN_FONT }}>
                <span className="text-[#D4AF6A]" aria-hidden="true">﴿ </span>
                {current.arabic}
                <span className="text-[#D4AF6A]" aria-hidden="true"> ﴾</span>
              </p>
              {current.translation && <p className="en-only mx-auto mt-1 line-clamp-3 max-w-sm px-2 text-[14px] leading-snug text-[#E6E1D3]">{quoted(current.translation)}</p>}
              <span className="mt-2.5 inline-block rounded-full border border-[#D4AF6A]/70 px-5 py-1 text-sm text-[#F5D27A]">
                Surah {name(current.surah)} ({current.surah}:{current.ayah})
              </span>
            </Link>
          ) : (
            <div className="mx-auto mt-6 h-24 w-3/4 animate-pulse rounded-2xl bg-white/5" aria-hidden="true" />
          )}
          <div className="mt-3 flex justify-center gap-2">
            {(hero.length ? hero : HERO_REFS).map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Ayah ${i + 1}`}
                aria-current={i === slide}
                onClick={() => setSlide(i)}
                className={`h-2 rounded-full transition-all ${i === slide ? 'w-6 bg-[#F5F1E8]' : 'w-2 bg-[#4C7C6D]'}`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Creator Studio teaser: Quran Studio is for creating too */}
      <Link
        to="/app/studio/new?method=quran"
        className="mx-3 mt-4 flex items-center gap-3 rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-r from-[#0D806A]/30 via-[#0A2A22] to-[#1A1A0E] p-3 shadow-[0_0_24px_rgba(212,175,106,0.15)] rtl:bg-gradient-to-l"
      >
        <span className="relative flex h-16 w-10 shrink-0 items-end justify-center overflow-hidden rounded-lg border-2 border-[#D4AF6A]/70 bg-black">
          <img src="/images/home/hero.webp" alt="" aria-hidden="true" className="qs-kenburns absolute inset-0 h-full w-full object-cover" />
          <span className="relative mb-1.5 h-0.5 w-6 overflow-hidden rounded-full bg-white/25">
            <span className="qs-progress block h-full bg-[#E9C46A]" />
          </span>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-wider text-[#34D399]">{t('heroStudioTag')}</span>
          <span className="block text-[15px] font-bold text-[#F5F1E8]">{t('createVideo')}</span>
          <span className="line-clamp-2 block text-[12px] leading-snug text-[#B9C6C1]">{t('scCaption')}</span>
        </span>
        <Clapperboard className="h-6 w-6 shrink-0 text-[#E9C46A]" aria-hidden="true" />
      </Link>

      {afterHero}

      <div className="px-4">
        {/* Main actions */}
        <div className="mt-5 space-y-3">
          <Link
            to={last ? `/quran/${last.surah}?ayah=${last.ayah}` : '/quran'}
            className="flex items-center gap-3 rounded-2xl border-2 border-[#D4AF6A]/80 bg-gradient-to-b from-[#159A73] to-[#0A5E47] px-5 py-3.5 text-[17px] font-bold text-white shadow-[0_0_24px_rgba(16,185,129,0.35)]"
          >
            <BookOpen className="h-6 w-6" />
            <span className="flex-1 text-center">Read &amp; Listen to the Quran</span>
            <ChevronRight className="h-5 w-5" />
          </Link>
          <Link
            to="/quran?panel=surahs"
            className="flex items-center gap-3 rounded-2xl border-2 border-[#D4AF6A]/70 bg-[#06221B] px-5 py-3.5 text-[17px] font-bold text-white"
          >
            <Play className="h-6 w-6 fill-[#F5D27A] text-[#F5D27A]" />
            <span className="flex-1 text-center">Explore the Holy Quran</span>
            <ChevronRight className="h-5 w-5" />
          </Link>
        </div>

        {/* Tiles */}
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {tiles.map((t) => (
            <Link key={t.label} to={t.to} className={`${card} flex h-[88px] flex-col items-center justify-center gap-1.5 text-center`}>
              <t.icon className="h-7 w-7 text-[#D4AF6A]" strokeWidth={1.6} />
              <span className="text-[13px] font-semibold leading-tight text-[#F5F1E8]">
                {t.label}
                {t.sub && <span className="block">{t.sub}</span>}
              </span>
            </Link>
          ))}
        </div>

        {/* Greeting + search + quick actions */}
        <section className="relative mt-6 overflow-hidden rounded-2xl">
          <img src="/images/m/hero-mosque.webp" alt="" aria-hidden="true" className="absolute inset-y-0 right-0 h-full w-2/3 object-cover opacity-40" style={{ maskImage: 'linear-gradient(to right, transparent, black 60%)' }} />
          <div className="relative py-1">
            <h2 className="text-2xl font-bold">Assalamu Alaikum</h2>
            <p className="mt-0.5 text-[15px] text-[#D5DDD9]">Continue your Quran journey today.</p>
          </div>
        </section>
        <button
          type="button"
          onClick={() => navigate('/quran?panel=search')}
          className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-[#2C5A4C] bg-[#071D17]/90 px-4 py-3 text-start text-[15px] text-[#9FB2AB]"
        >
          <Search className="h-5 w-5 text-[#D5DDD9]" /> Search Surah, Ayah or Topic…
        </button>
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          {quick.map((q) => (
            <Link
              key={q.label}
              to={q.to}
              className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 text-[13px] font-medium ${
                q.on ? 'border-[#D4AF6A] bg-gradient-to-b from-[#3B3416] to-[#1D2A16] text-white' : 'border-[#1F5C49]/70 bg-[#0A2A21]/80 text-[#E3E8E6]'
              }`}
            >
              <q.icon className={`h-6 w-6 ${q.on ? 'text-[#F5D27A]' : ''}`} strokeWidth={1.7} />
              {q.label}
            </Link>
          ))}
        </div>

        {/* Continue reading */}
        <SectionTitle>{last ? 'Continue Reading' : 'Start Reading'}</SectionTitle>
        <Link to={last ? `/quran/${last.surah}?ayah=${last.ayah}` : '/quran/1'} className={`${card} flex items-center gap-3 p-3`}>
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/60 bg-[#0D3A2D]">
            <BookOpenText className="h-6 w-6 text-[#D4AF6A]" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-semibold">{last ? name(last.surah) : 'Al-Fatihah'}</span>
            <span className="block text-sm text-[#AFC0BA]">{last && lastMeta ? `Ayah ${last.ayah} of ${lastMeta.ayahCount}` : 'The Opening · 7 ayahs'}</span>
            {last && (
              <span className="mt-1.5 flex items-center gap-2">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#21423A]">
                  <span className="block h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] rtl:bg-gradient-to-l" style={{ width: `${Math.max(3, lastPct)}%` }} />
                </span>
                <span className="text-xs text-[#AFC0BA]">{lastPct}%</span>
              </span>
            )}
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#16A57B] to-[#0B6B52] shadow-[0_0_14px_rgba(16,185,129,0.45)]">
            <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
          </span>
        </Link>

        {/* Popular surahs */}
        <SectionTitle>Popular Surahs</SectionTitle>
        <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {POPULAR.map((p) => {
            const meta = surahs[p.surah - 1];
            return (
              <Link key={p.surah} to={`/quran/${p.surah}`} className={`${card} w-[150px] shrink-0 snap-start overflow-hidden p-0`}>
                <img src={p.img} alt="" loading="lazy" className="h-[92px] w-full object-cover" />
                <span className="flex items-end justify-between gap-2 px-3 pb-2.5 pt-2">
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold">{meta?.nameTransliteration ?? `Surah ${p.surah}`}</span>
                    <span className="block truncate text-xs text-[#AFC0BA]">{meta?.nameEnglish ?? ''}</span>
                  </span>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#16A57B] to-[#0B6B52]">
                    <Play className="ml-0.5 h-4 w-4 fill-white text-white" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>

        {/* Daily ayah */}
        {daily && !dailyClosed && (
          <section id="daily-ayah" className={`${card} relative mt-6 scroll-mt-4 p-4`}>
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <BookOpen className="h-5 w-5 text-[#D4AF6A]" /> Daily Ayah
              </h2>
              <button type="button" aria-label="Hide daily ayah" onClick={() => setDailyClosed(true)} className="rounded-full p-1 text-[#8FA79F]">
                <X className="h-4 w-4" />
              </button>
            </div>
            <Link to={`/quran/${daily.surah}?ayah=${daily.ayah}`} className="block text-center">
              <p dir="rtl" lang="ar" className="mt-2 text-[22px] leading-[2] text-[#FDF6E3]" style={{ fontFamily: QURAN_FONT }}>
                <span className="text-[#D4AF6A]" aria-hidden="true">﴿ </span>
                {daily.arabic}
                <span className="text-[#D4AF6A]" aria-hidden="true"> ﴾</span>
              </p>
              {daily.translation && <p className="en-only mt-1 text-[15px] leading-snug text-[#E6E1D3]">{quoted(daily.translation)}</p>}
              <span className="mt-3 inline-block rounded-full border border-[#D4AF6A]/70 px-5 py-1 text-sm text-[#F5D27A]">
                Surah {name(daily.surah)} ({daily.surah}:{daily.ayah})
              </span>
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}
