/**
 * Phone home screen (app design, screen 3): greeting, today's ayahs, nine tiles and continue reading; below them the other
 * sections and popular surahs. Arabic is always our verified text; translations come from Qurani.ai.
 */
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BookOpenText, ChevronRight, CirclePlay, Headphones, MoonStar, Music, Play, Search, Trophy, Users, Waves, type LucideIcon } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { LANGUAGES, useLang } from '../../site/lang.ts';
import { MONTHS, hijri, localDay } from '../../site/hijri.ts';
import { useSession } from '../../site/session.ts';
import { listenStorage } from '../listen/listenData.ts';
import { useUnread } from '../community/store.ts';
import { BrandLogo } from '../BrandLogo.tsx';
import { AppMenu } from './AppMenu.tsx';
import { SadakaNowButton } from '../SadakaNow.tsx';
import { InstallAppButton } from '../InstallApp.tsx';
import { usePhoto } from '../app/activity.ts';
import nightArt from '../../assets/app/night.webp';
import iQuran from '../../assets/app/i-quran.webp';
import iHadith from '../../assets/app/i-hadith.webp';
import iKids from '../../assets/app/i-kids.webp';
import iTalks from '../../assets/app/i-talks.webp';
import iNews from '../../assets/app/i-news.webp';
import iDua from '../../assets/app/i-dua.webp';
import iAdhkar from '../../assets/app/i-adhkar.webp';
import iStudio from '../../assets/app/i-studio.webp';
import iLearn from '../../assets/app/i-learn.webp';
import { AyahEnd, QAyah } from '../quran-text/QuranWords.tsx';
import iMushaf from '../../assets/app/i-mushaf.webp';

const TodaySheet = lazy(() => import('./TodaySheet.tsx').then((m) => ({ default: m.TodaySheet })));
type Two = [string, string];
const quoted = (t: string) => (/["“”]/.test(t) ? t : `“${t}”`);

/** Short whole ayahs; four of them each day. */
export const REFS: [number, number][] = [
  [94, 6], [13, 28], [2, 152], [40, 60], [94, 5], [93, 5], [65, 3], [20, 114], [3, 139], [16, 128], [2, 153], [39, 53],
  [50, 16], [14, 7], [29, 69], [16, 127], [55, 60], [49, 10], [64, 11], [33, 41], [87, 14], [93, 11], [103, 3], [112, 1],
];
export interface Ayah {
  surah: number;
  ayah: number;
  arabic: string;
  translation: string | null;
}
export async function loadAyah(surah: number, ayah: number, edition: string): Promise<Ayah | null> {
  const [a, t] = await Promise.all([api.getSurahAyahs(surah).catch(() => null), edition ? api.discover.ayah(`${surah}:${ayah}`, [edition]).catch(() => null) : null]);
  const arabic = a?.ayahs.find((x) => x.ayahNumber === ayah)?.textCanonical;
  return arabic ? { surah, ayah, arabic, translation: t?.ayahs[0]?.text ?? null } : null;
}

const GREEN_RING = 'border-[#4ADE80]/70 shadow-[inset_0_0_22px_rgba(74,222,128,0.16)]';
const GOLD_RING = 'border-[#EAB308]/60 shadow-[inset_0_0_22px_rgba(234,179,8,0.12)]';
const TILES: { label: Two; icon: string; to: string; ring: string }[] = [
  { label: ['Quran', 'القرآن'], icon: iQuran, to: '/quran', ring: GREEN_RING },
  { label: ['Hadith', 'الحديث'], icon: iHadith, to: '/hadith', ring: GOLD_RING },
  { label: ['Kids', 'الأطفال'], icon: iKids, to: '/kids/quran', ring: 'border-[#38BDF8]/60 shadow-[inset_0_0_22px_rgba(56,189,248,0.14)]' },
  { label: ['News', 'الأخبار'], icon: iNews, to: '/news', ring: 'border-[#818CF8]/60 shadow-[inset_0_0_22px_rgba(129,140,248,0.14)]' },
  { label: ['Talks', 'المحاضرات'], icon: iTalks, to: '/talks', ring: GREEN_RING },
  { label: ['Adhkar', 'الأذكار'], icon: iAdhkar, to: '/daily-adhkar', ring: GREEN_RING },
  { label: ['Duas', 'الأدعية'], icon: iDua, to: '/duas', ring: GOLD_RING },
  { label: ['Learn', 'تعلّم'], icon: iLearn, to: '/learn', ring: GREEN_RING },
  { label: ['Create Studio', 'الاستوديو'], icon: iStudio, to: '/app/studio', ring: 'border-[#D946EF]/80 !from-[#3B0F63] !to-[#1B0733] shadow-[inset_0_0_26px_rgba(217,70,239,0.25)]' },
];
const MORE: { label: Two; icon: LucideIcon; to: string }[] = [
  { label: ['Listen', 'استماع'], icon: Headphones, to: '/listen' },
  { label: ["Qira'at", 'القراءات'], icon: Waves, to: '/qiraat' },
  { label: ['Manzil', 'المنزل'], icon: CirclePlay, to: '/manzil' },
  { label: ['Ummah', 'الأمة'], icon: Users, to: '/ummah' },
  { label: ['Quiz', 'المسابقات'], icon: Trophy, to: '/competitions' },
  { label: ['Nasheeds', 'الأناشيد'], icon: Music, to: '/nasheeds' },
];
const POPULAR: { surah: number; img: string }[] = [
  { surah: 18, img: '/images/m/surah-kahf.webp' },
  { surah: 36, img: '/images/m/surah-yasin.webp' },
  { surah: 67, img: '/images/m/surah-mulk.webp' },
  { surah: 55, img: '/images/m/surah-rahman.webp' },
  { surah: 56, img: '/images/m/surah-waqiah.webp' },
  { surah: 1, img: '/images/m/surah-fatihah.webp' },
];

export function MobileHome() {
  const { lang, t } = useLang();
  const ar = lang === 'ar';
  const say = (x: Two) => x[ar ? 1 : 0];
  const { user } = useSession();
  const unread = useUnread();
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [ayahs, setAyahs] = useState<Ayah[]>([]);
  const [slide, setSlide] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [progress] = useState(() => listenStorage.progress());
  const touch = useRef<number | null>(null);
  const h = useMemo(() => hijri(localDay()), []);

  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
  }, []);
  useEffect(() => {
    let alive = true;
    const day = Math.floor(localDay().getTime() / 864e5);
    const refs = [0, 1, 2, 3].map((i) => REFS[(day * 4 + i) % REFS.length]);
    // On the Arabic site the ayah stands alone.
    const edition = ar ? '' : (LANGUAGES.find((l) => l.code === lang)?.translation ?? 'en.sahih');
    void Promise.all(refs.map(([s, a]) => loadAyah(s, a, edition))).then((l) => alive && setAyahs(l.filter((x): x is Ayah => Boolean(x))));
    return () => {
      alive = false;
    };
  }, [lang, ar]);
  useEffect(() => {
    if (ayahs.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const id = window.setInterval(() => setSlide((s) => (s + 1) % ayahs.length), 9000);
    return () => window.clearInterval(id);
  }, [ayahs.length, slide]);

  const name = (n: number) => {
    const s = surahs[n - 1];
    return s ? (ar ? s.nameArabic : s.nameTransliteration) : `${n}`;
  };
  const [photo] = usePhoto();
  const now = ayahs[slide % Math.max(1, ayahs.length)];
  const last = progress.last;
  const meta = last ? surahs[last.surah - 1] : null;
  const pct = last && meta ? Math.min(100, Math.round(((progress.furthest[String(last.surah)] ?? last.ayah) / meta.ayahCount) * 100)) : 0;
  const round = 'relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-[#0C2723] text-[#F1F5F9] active:scale-95';
  const heading = 'text-[19px] font-bold text-white';
  const first = user?.displayName.trim().split(/\s+/)[0];

  return (
    <div data-no-translate className="bg-[radial-gradient(600px_420px_at_50%_0%,rgba(13,90,75,0.45),transparent_70%)] px-4 pb-6 pt-[max(12px,calc(env(safe-area-inset-top)+6px))] text-[#F5F1E8]">
      <header className="flex items-center gap-2.5">
        <span className="flex h-[50px] w-[50px] shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/70 bg-[#06261F]">
          {photo ? <img src={photo} alt="" className="h-full w-full rounded-full object-cover" /> : <BrandLogo variant="mark" className="h-[42px] w-[42px]" />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] text-white">
            {say(['Assalamu Alaikum', 'السلام عليكم'])}
            {first && <bdi>{ar ? `، ${first}` : `, ${first}`}</bdi>}
          </p>
          <h1 dir="ltr" className="w-fit text-[19px] font-bold leading-tight text-[#FACC15]">
            Quran Studio
          </h1>
        </div>
        <Link to="/search" aria-label={t('search')} className={round}>
          <Search className="h-5 w-5" aria-hidden="true" />
        </Link>
        <button type="button" onClick={() => setSheet(true)} aria-label={say([unread ? `Today, new answers: ${unread}` : 'Today', unread ? `اليوم، ردود جديدة: ${unread}` : 'اليوم'])} className={round}>
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unread > 0 && <span className="absolute end-1 top-1 h-3 w-3 rounded-full bg-[#EF4444] ring-2 ring-[#0C2723]" />}
        </button>
        <AppMenu className={round} />
      </header>
      <div className="mt-3 flex gap-2.5">
        <InstallAppButton
          label={say(['Install App', 'ثبّت التطبيق'])}
          className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-xl border border-[#10B981]/60 bg-[#0D806A]/45 px-2 text-[15px] font-bold text-white active:brightness-125"
        />
        <SadakaNowButton className="flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] px-2 text-[15px] font-bold text-[#1A1405] active:brightness-110" />
      </div>

      <section
        aria-label={say(["Today's Ayah", 'آية اليوم'])}
        className="relative mt-4 overflow-hidden rounded-2xl border border-[#D4AF6A]/55 bg-gradient-to-br from-[#0B3A33] via-[#0A2429] to-[#150F2B]"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current === null || ayahs.length < 2) return;
          const dx = (e.changedTouches[0].clientX - touch.current) * (ar ? -1 : 1);
          touch.current = null;
          if (Math.abs(dx) > 40) setSlide((s) => (s + (dx < 0 ? 1 : ayahs.length - 1)) % ayahs.length);
        }}
      >
        <img src={nightArt} alt="" className="absolute inset-y-0 end-0 h-full w-[70%] object-cover opacity-75 [mask-image:linear-gradient(to_right,transparent,black_70%)] rtl:[mask-image:linear-gradient(to_left,transparent,black_70%)]" />
        <span className="absolute inset-0 bg-[#04151A]/40" aria-hidden="true" />
        <div className="relative flex min-h-[188px] flex-col px-4 pb-3.5 pt-3">
          <h2 className="text-[19px] font-bold text-[#FACC15]">{say(["Today's Ayah", 'آية اليوم'])}</h2>
          {now ? (
            <Link to={`/quran/${now.surah}?ayah=${now.ayah}`} className="flex flex-1 flex-col items-center justify-center pt-4 text-center">
              <p lang="ar" dir="rtl" className={`font-quran leading-[2.05] text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.9)] ${now.arabic.length > 110 ? 'text-[19px]' : now.arabic.length > 60 ? 'text-[23px]' : 'text-[28px]'}`}>
                <QAyah surah={now.surah} ayah={now.ayah} text={now.arabic} /><AyahEnd surah={now.surah} ayah={now.ayah} className="text-[#FACC15]" />
              </p>
              {now.translation && (
                <p dir="auto" className="mt-3 text-[15px] leading-snug text-[#F1F5F9] [text-shadow:0_1px_8px_rgba(0,0,0,0.95)]">
                  {quoted(now.translation)}
                </p>
              )}
              <span className="mt-2.5 rounded-full border border-[#FACC15]/80 bg-black/35 px-4 py-0.5 text-[14px] text-[#FFE27A]">
                {name(now.surah)} <bdi>{now.surah}:{now.ayah}</bdi>
              </span>
            </Link>
          ) : (
            <div className="m-auto h-16 w-3/4 animate-pulse rounded-xl bg-white/5" aria-hidden="true" />
          )}
        </div>
      </section>
      <div className="mt-1 flex justify-center">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} type="button" aria-label={`${say(['Ayah', 'آية'])} ${i + 1}`} aria-current={i === slide} onClick={() => setSlide(i)} className="p-2">
            <span className={`block h-2.5 w-2.5 rounded-full ${i === slide ? 'bg-[#FACC15]' : 'bg-white/30'}`} />
          </button>
        ))}
      </div>

      <nav aria-label={say(['Sections', 'الأقسام'])} className="mt-1.5 grid grid-cols-3 gap-2.5">
        {TILES.map((x) => (
          <Link key={x.to} to={x.to} className={`flex h-[100px] flex-col items-center justify-center gap-1 rounded-2xl border bg-gradient-to-b from-[#0A2B27] to-[#041613] text-center active:scale-[0.97] ${x.ring}`}>
            <img src={x.icon} alt="" width={48} height={48} className="h-12 w-12" />
            <span className="text-[15px] font-semibold leading-tight text-white">{say(x.label)}</span>
          </Link>
        ))}
      </nav>

      <div className="mb-2.5 mt-6 flex items-center justify-between">
        <h2 className={heading}>{last ? say(['Continue Reading', 'تابع القراءة']) : say(['Start Reading', 'ابدأ القراءة'])}</h2>
        <Link to="/my/library" className="inline-flex items-center gap-1 text-[15px] text-[#E3E8EE]">
          {say(['View All', 'عرض الكل'])} <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
      <Link to={last ? `/quran/${last.surah}?ayah=${last.ayah}` : '/quran/1'} className="flex items-center gap-3 rounded-2xl border border-[#1F6B55]/80 bg-gradient-to-r from-[#0A2F29] to-[#051C18] p-3">
        <span className="flex h-[66px] w-[66px] shrink-0 items-center justify-center rounded-xl border border-[#A3A23A]/60 bg-[#0A241C]">
          <img src={iMushaf} alt="" className="h-12 w-12" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold text-white">{name(last?.surah ?? 1)}</span>
          <span className="mt-0.5 flex justify-between text-[14px] text-[#D5E2DE]">
            {last && meta ? (
              <>
                <span>{say([`Ayah ${last.ayah} of ${meta.ayahCount}`, `الآية ${last.ayah} من ${meta.ayahCount}`])}</span>
                <span>{pct}%</span>
              </>
            ) : (
              <span>{say(['7 ayahs', '7 آيات'])}</span>
            )}
          </span>
          {last && (
            <span className="mt-2 block h-2 overflow-hidden rounded-full bg-white/15">
              <span className="block h-full rounded-full bg-gradient-to-r from-[#22C55E] to-[#4ADE80]" style={{ width: `${Math.max(3, pct)}%` }} />
            </span>
          )}
        </span>
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#34E26C] to-[#16A34A] shadow-[0_0_18px_rgba(34,197,94,0.55)]">
          <Play className="ms-0.5 h-6 w-6 fill-[#052E16] text-[#052E16] rtl:-scale-x-100" aria-hidden="true" />
        </span>
      </Link>

      <h2 className={`${heading} mb-2.5 mt-6`}>{say(['More for You', 'المزيد لك'])}</h2>
      <nav aria-label={say(['More sections', 'أقسام أخرى'])} className="grid grid-cols-3 gap-2.5">
        {MORE.map((m) => (
          <Link key={m.to} to={m.to} className="flex items-center justify-center gap-2 rounded-xl border border-white/12 bg-[#0A211E] px-1.5 py-3 text-[14px] font-medium text-white">
            <m.icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> <span className="truncate">{say(m.label)}</span>
          </Link>
        ))}
      </nav>
      <Link to="/ummah?t=calendar" className="mt-3 flex items-center gap-3 rounded-xl border border-[#D4AF6A]/40 bg-[#0A211E] px-4 py-3 text-[15px] text-white">
        <MoonStar className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
        <span className="flex-1">
          {h.day} {say(MONTHS[h.month - 1])} {h.year}
        </span>
        <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>

      <h2 className={`${heading} mb-2.5 mt-6 flex items-center gap-2`}>
        <BookOpenText className="h-5 w-5 text-[#FACC15]" aria-hidden="true" /> {say(['Popular Surahs', 'سور مختارة'])}
      </h2>
      <div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {POPULAR.map((p) => (
          <Link key={p.surah} to={`/listen/${p.surah}`} className="w-[150px] shrink-0 snap-start overflow-hidden rounded-2xl border border-[#1F6B55]/80 bg-[#071F1B]">
            <img src={p.img} alt="" loading="lazy" className="h-[92px] w-full object-cover" />
            <span className="flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="truncate text-[15px] font-semibold text-white">{name(p.surah)}</span>
              <Headphones className="h-5 w-5 shrink-0 text-[#4ADE80]" aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
      {sheet && (
        <Suspense fallback={null}>
          <TodaySheet onClose={() => setSheet(false)} />
        </Suspense>
      )}
    </div>
  );
}
