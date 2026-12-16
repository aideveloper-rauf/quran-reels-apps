/**
 * Homepage hero ("Experience the Holy Quran"): greeting, today's Hijri date, the two ways in
 * (read & listen, or the Creator Studio) and a device scene — a phone playing Surah Al-Ikhlas with
 * word highlighting (verified text from our API) in front of a laptop showing a real screenshot of
 * the Creator Studio editor. A strip of what the site offers closes the banner.
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import '@fontsource/el-messiri/arabic-700.css';
import '@fontsource/tajawal/arabic-500.css';
import '@fontsource/tajawal/arabic-700.css';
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
  MapPin,
  MoonStar,
  Clock,
  Pause,
  Repeat,
  SkipBack,
  SkipForward,
  Timer,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuranAyah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import heroBanner from '../../assets/home/hero-banner.webp';
import heroBannerRtl from '../../assets/home/hero-banner-rtl.webp';
import editorScreen from '../../assets/home/editor-screen.webp';
import { useContent } from '../site/PageKit.tsx';
import { nextPrayer, usePlace, type PrayerData } from '../../pages/UmmahPage.tsx';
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

const PRAYER_AR: Record<string, string> = { fajr: 'الفجر', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء' };

/**
 * Next prayer for the visitor's location (asked from the browser; the place stays on this device).
 * If location is already allowed it fills in by itself; otherwise one tap asks for it. Times come
 * from the prayer-times service for that location and are shown in that location's time zone.
 */
function NextPrayerChip({ card = false }: { card?: boolean }) {
  const { lang } = useLang();
  const { place: saved, locate, locating, error } = usePlace();
  const [approx, setApprox] = useState<{ name: string; lat: number; lng: number } | null>(null);
  const place = saved ?? approx;
  const prayer = useContent<PrayerData>(place ? `/prayer-times?lat=${place.lat}&lng=${place.lng}` : null);
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 30_000);
    return () => window.clearInterval(id);
  }, []);
  // No saved place yet: show the times for the visitor's approximate city at once (from the connection,
  // nothing stored), then ask the browser for the exact location; if allowed, that replaces it and is saved.
  useEffect(() => {
    let alive = true;
    fetch('/api/v1/where', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((w: { lat: number | null; lng: number | null; city: string | null } | null) => {
        if (alive && w && w.lat != null && w.lng != null) setApprox({ name: w.city ?? '', lat: Math.round(w.lat * 100) / 100, lng: Math.round(w.lng * 100) / 100 });
      })
      .catch(() => undefined);
    if (!saved && navigator.geolocation) locate();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ar = lang === 'ar';
  const loc = ar ? 'ar-u-nu-arab' : lang;
  const d = prayer.data?.prayer;
  // A place name to show. An exact browser location has no name of its own: use the city found for the
  // connection when it is close by, otherwise the city of the place's time zone (e.g. Asia/Colombo → Colombo).
  const placeName = (() => {
    if (!place) return '';
    if (place.name && place.name !== 'My location') return place.name;
    if (approx?.name && Math.hypot(approx.lat - place.lat, (approx.lng - place.lng) * Math.cos((place.lat * Math.PI) / 180)) < 0.7) return approx.name;
    const tz = d?.timezone?.split('/').pop()?.replace(/_/g, ' ');
    return tz && tz !== 'UTC' ? tz : ar ? 'موقعك' : 'your location';
  })();
  const fmt = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(loc, { hour: 'numeric', minute: '2-digit', timeZone: d?.timezone }).format(new Date(iso));
    } catch {
      return iso.slice(11, 16);
    }
  };
  const inText = (min: number) => {
    const rtf = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
    if (min < 60) return rtf.format(Math.max(1, min), 'minute');
    const h = Math.floor(min / 60);
    const m = min % 60;
    return ar ? rtf.format(h, 'hour') + (m ? ` و${new Intl.NumberFormat(loc).format(m)} د` : '') : `in ${h}h${m ? ` ${m}m` : ''}`;
  };
  const name = (k: string, label: string) => (ar ? PRAYER_AR[k] ?? label : label);

  const chip = 'inline-flex items-center gap-1.5 rounded-full border border-[#34D399]/45 bg-[#050C17]/70 px-3 py-1 text-xs font-semibold text-[#A7F3D0] backdrop-blur';
  const icon = 'h-3.5 w-3.5';

  if (card) {
    const next0 = d ? nextPrayer(d) : null;
    const tomorrow0 = d && !next0 && d.prayer_datetimes.fajr ? new Date(Date.parse(d.prayer_datetimes.fajr) + 86_400_000).toISOString() : null;
    const label = <span className="block text-[0.72cqw] font-semibold uppercase tracking-[0.12em] text-[#7FD8B5]">{ar ? 'الصلاة القادمة' : 'Next prayer'}</span>;
    const body = !place ? (
      <>
        {label}
        <span className="block text-[1.05cqw] font-bold text-white">{locating ? (ar ? 'جارٍ تحديد موقعك…' : 'Finding your location…') : error ? (ar ? 'اختر مدينتك' : 'Choose your city') : ar ? 'اعرض مواقيت مدينتك' : 'Show times near me'}</span>
      </>
    ) : !d ? (
      <>
        {label}
        <span className="block text-[1.05cqw] font-bold text-white">{prayer.error ? (ar ? 'تعذّر التحميل' : 'Not available now') : '…'}</span>
      </>
    ) : (
      <>
        {label}
        <span className="flex items-baseline gap-[0.5cqw] whitespace-nowrap">
          <strong className="text-[1.45cqw] font-bold leading-tight text-white">{name(next0?.key ?? 'fajr', next0?.label ?? 'Fajr')}</strong>
          <span className="text-[1.45cqw] font-bold leading-tight tabular-nums text-[#F5D27A]">{next0 ? fmt(d.prayer_datetimes[next0.key]) : tomorrow0 ? fmt(tomorrow0) : ''}</span>
        </span>
        <span className="block whitespace-nowrap text-[0.78cqw] text-[#C8D2DC]">
          {next0 ? inText(next0.inMin) : ar ? 'غدًا (تقريبًا)' : 'tomorrow (approx.)'}
          {` · ${placeName}`}
        </span>
      </>
    );
    const cls = 'group flex items-center gap-[0.8cqw] text-start';
    const ring = (
      <span className="relative flex h-[3.2cqw] w-[3.2cqw] shrink-0 items-center justify-center rounded-full border border-[#34D399]/60 bg-gradient-to-b from-[#0E5132] to-[#062A1B] text-[#6EE7B7] shadow-[0_0_1.2cqw_rgba(52,211,153,0.35)] transition group-hover:border-[#6EE7B7]">
        {place ? <Clock className="h-[1.5cqw] w-[1.5cqw]" aria-hidden="true" /> : <MapPin className="h-[1.5cqw] w-[1.5cqw]" aria-hidden="true" />}
      </span>
    );
    if (!place && !error)
      return (
        <button type="button" onClick={locate} disabled={locating} className={cls} data-no-translate>
          {ring}
          <span>{body}</span>
        </button>
      );
    return (
      <Link to="/ummah?t=prayer" className={cls} data-no-translate title={d ? `${d.calculation_method} · ${d.madhab}` : undefined}>
        {ring}
        <span>{body}</span>
      </Link>
    );
  }
  if (!place) {
    return error ? (
      <Link to="/ummah?t=prayer" className={`${chip} hover:border-[#34D399]`}>
        <MapPin className={icon} aria-hidden="true" /> {ar ? 'اختر مدينتك لمواقيت الصلاة' : 'Choose your city for prayer times'}
      </Link>
    ) : (
      <button type="button" onClick={locate} disabled={locating} className={`${chip} hover:border-[#34D399]`} data-no-translate>
        <MapPin className={icon} aria-hidden="true" /> {locating ? (ar ? 'جارٍ تحديد موقعك…' : 'Finding your location…') : ar ? 'مواقيت الصلاة حسب موقعك' : 'Show prayer times near me'}
      </button>
    );
  }
  if (!d)
    return prayer.error ? null : (
      <span className={chip}>
        <Clock className={icon} aria-hidden="true" /> …
      </span>
    );
  const next = nextPrayer(d);
  const tomorrowFajr = !next && d.prayer_datetimes.fajr ? new Date(Date.parse(d.prayer_datetimes.fajr) + 86_400_000).toISOString() : null;
  return (
    <Link to="/ummah?t=prayer" className={`${chip} hover:border-[#34D399]`} data-no-translate title={`${d.calculation_method} · ${d.madhab}`}>
      <Clock className={icon} aria-hidden="true" />
      <span>{ar ? 'الصلاة القادمة:' : 'Next prayer:'}</span>
      {next ? (
        <>
          <strong className="text-white">
            {name(next.key, next.label)} {fmt(d.prayer_datetimes[next.key])}
          </strong>
          <span className="text-[#7FD8B5]">· {inText(next.inMin)}</span>
        </>
      ) : tomorrowFajr ? (
        <strong className="text-white">
          {name('fajr', 'Fajr')} {ar ? 'غدًا ≈' : 'tomorrow ≈'} {fmt(tomorrowFajr)}
        </strong>
      ) : null}
      <span className="text-[#9FB0C2]">· {placeName}</span>
    </Link>
  );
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

/** Tablets: the same content, stacked. */
function CompactHero() {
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
          <div className="mt-2">
            <NextPrayerChip />
          </div>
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

/** Large screens follow the design pixel for pixel, so they get the banner. */
function useWide() {
  const q = '(min-width: 1024px)';
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return wide;
}

/** Design coordinates: the banner picture is 1752×700 (the design, rows 40–740). */
const BW = 1752;
const BY0 = 40;
const BH = 700;
/** A box in design pixels, placed from the reading start (the Arabic picture is mirrored). */
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({
  position: 'absolute',
  insetInlineStart: `${(x / BW) * 100}%`,
  top: `${((y - BY0) / BH) * 100}%`,
  width: `${(w / BW) * 100}%`,
  height: `${(h / BH) * 100}%`,
});

/** Arabic site: the phone's whole screen, drawn the right way round on the mirrored picture. */
function PhoneScreenAr({ words, active }: { words: string[]; active: number }) {
  // The mirrored screen leans; each row is centred where the glass is at that height.
  const row = (y: number, cx: number, w: number): CSSProperties => ({ position: 'absolute', top: `${(y / 315) * 100}%`, left: `${cx - w / 2}%`, width: `${w}%` });
  return (
    <Link
      to="/quran/112"
      aria-label="Listen to Surah Al-Ikhlas"
      className="text-white"
      style={{
        ...box(822, 313, 170, 315),
        clipPath: 'polygon(76.5% 0.6%, 5.9% 0.6%, 1.8% 3.2%, 8.8% 87%, 30% 92.4%, 34.1% 99.7%, 94.7% 99.7%, 98.8% 97.1%, 82.9% 3.2%)',
      }}
    >
      <span className="absolute h-[0.55cqw] w-[2.2cqw] rounded-full bg-black" style={row(2.5, 41, 25)} aria-hidden="true" />
      <span className="flex items-center justify-between font-['Tajawal'] text-[0.78cqw] font-bold" style={row(24, 43, 80)}>
        <ArrowRight className="h-[0.9cqw] w-[0.9cqw]" aria-hidden="true" />
        <span>الإخلاص (١١٢)</span>
        <Heart className="h-[0.9cqw] w-[0.9cqw] text-[#10B981]" aria-hidden="true" />
      </span>
      <span className="flex justify-center" style={row(58, 44, 30)}>
        <span className="flex h-[1.7cqw] w-[1.7cqw] rotate-45 items-center justify-center rounded-[0.3cqw] border-[0.1cqw] border-[#E9B949]">
          <span className="-rotate-45 font-quran text-[0.8cqw] font-bold text-[#F5C842]">١</span>
        </span>
      </span>
      <span lang="ar" dir="rtl" className="flex flex-wrap justify-center gap-x-[0.15cqw] font-quran text-[1.42cqw] font-bold leading-[1.6]" style={row(103, 46, 92)} data-no-translate>
        {words.map((w, i) => (
          <span key={i} className={`rounded-[0.4cqw] px-[0.2cqw] transition-all duration-300 ${i === active ? 'bg-[#0E7A3A] shadow-[0_0_0.9cqw_rgba(34,197,94,0.8)] ring-[0.1cqw] ring-[#4ADE80]' : ''}`}>
            {w}
          </span>
        ))}
      </span>
      <span className="text-center font-['Tajawal'] text-[0.72cqw] text-[#CBD5E1]" style={row(170, 49, 80)}>
        سورة الإخلاص · الآية ١
      </span>
      <span style={row(226, 52, 80)}>
        <span className="block h-[0.2cqw] overflow-hidden rounded-full bg-white/15">
          <span className="qs-progress block h-full rounded-full bg-[#10B981]" style={{ animationDuration: '9s', animationIterationCount: 'infinite' }} />
        </span>
        <span className="mt-[0.3cqw] flex justify-between text-[0.6cqw] text-[#CBD5E1]">
          <span>٠:٠٠</span>
          <span>٠:٢١</span>
        </span>
      </span>
      <span className="flex items-center justify-between text-[#E2E8F0]" style={row(262, 55, 78)} dir="ltr">
        <Repeat className="h-[0.8cqw] w-[0.8cqw]" aria-hidden="true" />
        <SkipForward className="h-[0.9cqw] w-[0.9cqw]" aria-hidden="true" />
        <span className="flex h-[1.9cqw] w-[1.9cqw] items-center justify-center rounded-full bg-[#10B981]">
          <Pause className="h-[0.9cqw] w-[0.9cqw] fill-current" aria-hidden="true" />
        </span>
        <SkipBack className="h-[0.9cqw] w-[0.9cqw]" aria-hidden="true" />
        <Timer className="h-[0.8cqw] w-[0.8cqw]" aria-hidden="true" />
      </span>
      <span className="absolute h-[0.2cqw] rounded-full bg-white/70" style={row(302, 54, 40)} aria-hidden="true" />
    </Link>
  );
}

/**
 * The "Experience the Holy Quran" banner as designed. The picture (scene, devices, the Quran on its
 * stand) carries no words of its own: every text, button and the Quran text on both screens are
 * written over it here, so they are real, translatable and verified. Positions are design pixels;
 * sizes use cqw (1% of the banner's width) so everything scales together. On the Arabic site the
 * picture is mirrored and the layout follows: text on the right, devices on the left.
 */
function BannerHero() {
  const { t, lang } = useLang();
  const hijri = useHijriToday(lang);
  const ayah = useIkhlas();
  const reduced = useReducedMotion();
  const words = ayah?.words ?? [];
  const [active, setActive] = useState(2);
  useEffect(() => {
    if (!words.length || reduced) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % words.length), 900);
    return () => window.clearInterval(id);
  }, [words.length, reduced]);
  const ar = lang === 'ar';
  const rtl = ar;
  const center = (x: number, y: number, w: number): CSSProperties => ({ ...box(x - w / 2, y, w, 0), height: 'auto', transform: 'translateY(-50%)' });

  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden border-b border-[#D4AF6A]/25 bg-[#06111C]" dir={rtl ? 'rtl' : 'ltr'}>
      <div className="relative mx-auto max-w-[1920px] [container-type:inline-size]">
        <img
          src={rtl ? heroBannerRtl : heroBanner}
          alt=""
          aria-hidden="true"
          fetchPriority="high"
          width={BW}
          height={BH}
          className="block aspect-[1752/700] w-full"
        />

        {/* Greeting, above the devices */}
        <div className="flex flex-col items-center justify-center text-center" style={box(1165, 52, 430, 150)}>
          <p lang="ar" dir="rtl" className="font-quran text-[2.3cqw] leading-[1.3] text-[#F5C842] [text-shadow:0_0.15cqw_1cqw_rgba(0,0,0,0.6)]" data-no-translate>
            السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ وَبَرَكَاتُهُ
          </p>
          <div className="mt-[0.35cqw] flex items-center gap-[0.6cqw] text-[#E9C46A]">
            <span className="h-px w-[4cqw] bg-gradient-to-r from-transparent to-[#E9C46A] rtl:bg-gradient-to-l" aria-hidden="true" />
            <span className="h-[0.5cqw] w-[0.5cqw] rotate-45 border border-[#E9C46A]" aria-hidden="true" />
            <span className={`whitespace-nowrap text-[1.55cqw] font-semibold text-[#F5F1E8] [text-shadow:0_0.15cqw_0.8cqw_rgba(0,0,0,0.6)] ${ar ? "font-['El_Messiri']" : 'font-display'}`}>{t('assalam')}</span>
            <span className="h-[0.5cqw] w-[0.5cqw] rotate-45 border border-[#E9C46A]" aria-hidden="true" />
            <span className="h-px w-[4cqw] bg-gradient-to-l from-transparent to-[#E9C46A] rtl:bg-gradient-to-r" aria-hidden="true" />
          </div>
        </div>

        {/* Heading, description and the two ways in */}
        <div className={`flex flex-col justify-center ${ar ? 'items-start' : 'items-center'}`} style={box(ar ? 110 : 95, 52, ar ? 660 : 690, 640)}>
          <div className={`flex items-stretch gap-[1.1cqw] rounded-[1.1cqw] border border-[#D4AF6A]/35 bg-gradient-to-b from-[#0B1A2A]/85 to-[#06111C]/80 px-[1.1cqw] py-[0.7cqw] shadow-[0_0.6cqw_2cqw_rgba(0,0,0,0.45)] backdrop-blur-md ${ar ? "font-['Tajawal']" : ''}`}>
            {hijri && (
              <div className="flex items-center gap-[0.7cqw]">
                <span className="flex h-[3.2cqw] w-[3.2cqw] shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/55 bg-gradient-to-b from-[#3A2A0C] to-[#1A1306] text-[#F5D27A] shadow-[0_0_1.2cqw_rgba(233,196,106,0.3)]">
                  <MoonStar className="h-[1.5cqw] w-[1.5cqw]" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-[0.72cqw] font-semibold uppercase tracking-[0.12em] text-[#D4AF6A]">{ar ? 'التاريخ الهجري' : 'Today'}</span>
                  <time dateTime={new Date().toISOString().slice(0, 10)} className="block whitespace-nowrap text-[1.1cqw] font-bold leading-tight text-[#F5F1E8]">
                    {hijri}
                  </time>
                </span>
              </div>
            )}
            {hijri && <span className="w-px self-stretch bg-gradient-to-b from-transparent via-[#D4AF6A]/50 to-transparent" aria-hidden="true" />}
            <NextPrayerChip card />
          </div>
          {ar ? (
            <>
              <h1 id="hero-title" className="mt-[1.2cqw] font-['El_Messiri'] font-bold leading-[1.25] [text-shadow:0_0.3cqw_1.6cqw_rgba(0,0,0,0.55)]">
                <span className="block text-[3.2cqw] text-[#F5F1E8]">{t('heroExp1')}</span>
                <span className="block bg-gradient-to-b from-[#FFF1B0] via-[#F5C842] to-[#C8901F] bg-clip-text py-[0.3cqw] text-[5.4cqw] text-transparent">{t('heroExp2')}</span>
              </h1>
              <p className="mt-[0.4cqw] flex items-center gap-[0.7cqw] font-['Tajawal'] text-[1.6cqw] font-bold text-[#F5F1E8]">
                <span className="h-[0.15cqw] w-[2.4cqw] rounded-full bg-gradient-to-l from-[#E9C46A] to-transparent" aria-hidden="true" />
                {t('heroPillars')}
              </p>
              <p className="mt-[1.3cqw] max-w-[35cqw] font-['Tajawal'] text-[1.28cqw] leading-[1.85] text-[#EEF2F7]">{t('heroDesc')}</p>
            </>
          ) : (
            <>
              <h1 id="hero-title" className="mt-[1cqw] text-center font-display font-bold leading-[1.02] [text-shadow:0_0.3cqw_1.6cqw_rgba(0,0,0,0.55)]">
                <span className="block text-[3.45cqw] italic text-[#F5F1E8]">{t('heroExp1')}</span>
                <span className="block bg-gradient-to-b from-[#FFF1B0] via-[#F5C842] to-[#C8901F] bg-clip-text px-[0.6cqw] pb-[0.4cqw] text-[5.75cqw] italic text-transparent">{t('heroExp2')}</span>
              </h1>
              <p className="mt-[0.3cqw] font-display text-[1.95cqw] italic text-[#F5F1E8]">{t('heroPillars')}</p>
              <p className="mt-[1.1cqw] max-w-[36cqw] self-start ps-[1.2cqw] text-[1.2cqw] leading-[1.45] text-[#EEF2F7]">{t('heroDesc')}</p>
            </>
          )}
          <div className={`mt-[1.8cqw] flex gap-[1.3cqw] ${ar ? '' : 'self-start'}`}>
            <Link
              to="/quran"
              className={`inline-flex items-center gap-[0.7cqw] whitespace-nowrap rounded-full border-[0.15cqw] border-[#3BE37F] bg-gradient-to-b from-[#15A34A] to-[#0A6B3B] px-[1.7cqw] py-[0.85cqw] text-[1.15cqw] font-bold text-white shadow-[0_0_1.6cqw_rgba(34,197,94,0.55)] transition hover:brightness-110 ${ar ? "font-['Tajawal']" : ''}`}
            >
              <BookOpen className="h-[1.6cqw] w-[1.6cqw]" aria-hidden="true" /> {t('heroReadNow')} <ArrowRight className="h-[1.2cqw] w-[1.2cqw] rtl:-scale-x-100" aria-hidden="true" />
            </Link>
            <Link
              to="/app/studio/new?method=quran"
              className={`inline-flex items-center gap-[0.7cqw] whitespace-nowrap rounded-full bg-gradient-to-b from-[#FFE16B] via-[#F7C531] to-[#D89A12] px-[1.7cqw] py-[0.85cqw] text-[1.15cqw] font-bold text-[#0B0F14] shadow-[0_0_1.6cqw_rgba(247,197,49,0.5)] transition hover:brightness-110 ${ar ? "font-['Tajawal']" : ''}`}
            >
              <Clapperboard className="h-[1.6cqw] w-[1.6cqw]" aria-hidden="true" /> {t('heroOpenStudio')} <ArrowRight className="h-[1.2cqw] w-[1.2cqw] rtl:-scale-x-100" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Phone */}
        {ar ? (
          <PhoneScreenAr words={words} active={active} />
        ) : (
          <>
            <Link to="/quran/112" aria-label="Listen to Surah Al-Ikhlas" style={box(830, 315, 160, 310)} />
            <span
              className="pointer-events-none flex items-center justify-center rounded-full bg-[#0A1922] font-quran text-[0.72cqw] font-bold text-[#F5C842]"
              style={{ ...box(913 - 9, 385 - 9, 18, 18) }}
              data-no-translate
            >
              1
            </span>
            <div className="pointer-events-none" style={center(914, 434, 150)}>
            <p lang="ar" dir="rtl" className="flex items-center justify-center gap-x-[0.15cqw] whitespace-nowrap font-quran text-[1.32cqw] font-bold leading-[1.5] text-white" data-no-translate>
              {words.map((w, i) => (
                <span key={i} className={`inline-block rounded-[0.45cqw] px-[0.3cqw] pb-[0.15cqw] pt-[0.35cqw] transition-colors duration-300 ${i === active ? 'bg-[#15803D] shadow-[0_0_0.9cqw_rgba(34,197,94,0.75)] ring-[0.1cqw] ring-[#4ADE80]' : ''}`}>
                  {w}
                </span>
              ))}
            </p>
            </div>
            {ayah?.translation && (
              <p className="pointer-events-none text-center text-[0.78cqw] leading-[1.35] text-[#E5E7EB]" style={center(911, 500, 116)} data-no-translate>
                {ayah.translation}
              </p>
            )}
          </>
        )}

        {/* Laptop screen: the Creator Studio editor, with our verified ayah on the canvas and timeline */}
        <Link to="/app/studio" aria-label="Open Creator Studio" className="overflow-hidden rounded-[0.3cqw]" style={box(1022, 236, 544, 337)}>
          <span className="relative block h-full w-full [container-type:inline-size]" dir="ltr">
          <img src={editorScreen} alt="The Quran Studio Creator Studio video editor" width={1519} height={941} className="block h-full w-full object-cover" />
          {words.length > 0 && (
            <>
              <span lang="ar" dir="rtl" className="absolute left-[65.1%] top-[35.8%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-quran text-[2.42cqw] font-bold leading-none text-white [text-shadow:0_0.2cqw_0.6cqw_rgba(0,0,0,0.8)]" data-no-translate>
                {words.map((w, i) => (
                  <span key={i} className={i === 2 ? 'text-[#FFD700] [text-shadow:0_0_1cqw_rgba(255,215,0,0.7)]' : ''}>
                    {w}
                    {i < words.length - 1 ? ' ' : ''}
                  </span>
                ))}
              </span>
              <span lang="ar" dir="rtl" className="absolute left-[51.8%] top-[85.2%] -translate-x-1/2 -translate-y-1/2 whitespace-nowrap font-quran text-[1.1cqw] font-bold leading-none text-white" data-no-translate>
                {words.join(' ')}
              </span>
            </>
          )}
          </span>
        </Link>
      </div>

      {/* What the site offers: one compact row */}
      <div className="relative mx-auto max-w-[1920px] bg-gradient-to-b from-[#0A1A1F] to-[#06111C] [container-type:inline-size]">
        <ul className="mx-[4%] grid grid-cols-6 py-[1cqw]">
          {FEATURES.map((f, i) => {
            const Icon = f.icon;
            return (
              <li key={f.title} className={`flex items-center justify-center gap-[0.7cqw] px-[0.4cqw] ${i ? 'border-s border-[#D4AF6A]/30' : ''}`}>
                <span className="flex h-[2.7cqw] w-[2.7cqw] shrink-0 items-center justify-center rounded-full border-[0.12cqw] border-[#E9B949] bg-[#0A2418] text-[#F5C842] shadow-[0_0_1cqw_rgba(245,200,66,0.28)]">
                  <Icon className="h-[1.4cqw] w-[1.4cqw]" aria-hidden="true" />
                </span>
                <span className={`min-w-0 leading-tight ${ar ? "font-['Tajawal']" : ''}`}>
                  <span className="block whitespace-nowrap text-[1.02cqw] font-bold text-white">{f.title}</span>
                  <span className="block text-[0.82cqw] text-[#C5CEDA]">{f.sub}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function HomeHero(_props: { ayah?: QuranAyah | null }) {
  return useWide() ? <BannerHero /> : <CompactHero />;
}
