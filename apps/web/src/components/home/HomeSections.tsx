/**
 * Homepage sections below the Play Quran player (design 28, spec §1.3 D–F):
 * Today at a Glance, Explore Quran and Learn & Grow.
 *
 * Only real data is shown. Reading progress is the visitor's own (stored on this device), the
 * Hijri date is calculated in the browser (Umm al-Qura calendar), and sections that are not built
 * yet are clearly marked "Coming soon" — never filled with made-up numbers.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, CheckCircle2, Clock, GraduationCap, Hand, Feather, Sparkles, type LucideIcon } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { listenStorage } from '../listen/listenData.ts';
import { getLang, useLang } from '../../site/lang.ts';
import { useContent } from '../site/PageKit.tsx';
import { adhkarSetsDoneToday } from '../../pages/DuasPages.tsx';
import { nextPrayer, usePlace, type PrayerData } from '../../pages/UmmahPage.tsx';
import { FEATURES, isLive, type FeatureKey } from '../../features.ts';

/* ------------------------------------------------------------------------------------------- */

function SectionHeading({ icon: Icon, title, subtitle, id }: { icon: LucideIcon; title: string; subtitle: string; id: string }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <Icon className="h-9 w-9 shrink-0 text-[#E9C46A]" strokeWidth={1.6} aria-hidden="true" />
      <div>
        <h2 id={id} className="font-display text-2xl font-bold text-[#F5F1E8] sm:text-[28px]">{title}</h2>
        <p className="text-sm text-[#AAB5C3]">{subtitle}</p>
      </div>
    </div>
  );
}

const SoonBadge = ({ className = '' }: { className?: string }) => (
  <span className={`inline-flex items-center gap-1 rounded-full border border-[#E9C46A]/50 bg-[#1A1408]/85 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#F5D27A] ${className}`}>
    <Clock className="h-3 w-3" aria-hidden="true" /> Coming soon
  </span>
);

const ArrowDot = () => (
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#E9C46A]/70 text-[#F5D27A] transition group-hover:bg-[#E9C46A]/15" aria-hidden="true">
    <ArrowRight className="h-3.5 w-3.5" />
  </span>
);

/**
 * Every card goes somewhere real: a live section, or that section's honest "coming soon" page.
 * A card without a destination (information only) is not a link.
 */
function CardShell({ to, live, className, children, label }: { to?: string; live: boolean; className: string; children: ReactNode; label: string }) {
  if (!to) return <div className={className}>{children}</div>;
  return (
    <Link
      to={to}
      aria-label={live ? label : `${label} — coming soon`}
      className={`group ${className} transition hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]`}
    >
      {children}
    </Link>
  );
}

/* ---------------------------------- Today at a Glance ---------------------------------- */

const TONES = {
  green: 'border-[#10B981]/45 bg-gradient-to-br from-[#0E3B30] to-[#0A1F1E] shadow-[0_0_24px_rgba(16,185,129,0.12)]',
  purple: 'border-[#A855F7]/40 bg-gradient-to-br from-[#3A1640] to-[#1A0F24] shadow-[0_0_24px_rgba(168,85,247,0.12)]',
  blue: 'border-[#3B82F6]/40 bg-gradient-to-br from-[#10284A] to-[#0B1628] shadow-[0_0_24px_rgba(59,130,246,0.12)]',
  gold: 'border-[#E9C46A]/50 bg-gradient-to-br from-[#3A2A0E] to-[#1C150A] shadow-[0_0_24px_rgba(233,196,106,0.12)]',
} as const;

function GlanceCard({
  tone,
  icon: Icon,
  title,
  text,
  to,
  live,
  footer,
}: {
  tone: keyof typeof TONES;
  icon: LucideIcon;
  title: string;
  text: ReactNode;
  to?: string;
  live: boolean;
  footer?: ReactNode;
}) {
  return (
    <CardShell to={to} live={live} label={title} className={`flex min-h-[128px] flex-col rounded-2xl border p-4 ${TONES[tone]}`}>
      <div className="flex items-start gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-[#F5D27A]">
          <Icon className="h-6 w-6" strokeWidth={1.7} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-bold text-[#F5F1E8]">{title}</h3>
          <div className="mt-0.5 text-sm leading-snug text-[#D5DCE6]">{text}</div>
        </div>
      </div>
      <div className="mt-auto flex items-center justify-end gap-2 pt-3">
        {footer}
        {!to ? null : live ? <ArrowDot /> : <SoonBadge />}
      </div>
    </CardShell>
  );
}

function useSurahNames() {
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
  }, []);
  return surahs;
}

/** Today's date in the Umm al-Qura Hijri calendar, worked out by the browser. */
function useHijriToday() {
  return useMemo(() => {
    try {
      const now = new Date();
      const hijri = new Intl.DateTimeFormat(`${getLang() === 'ar' ? 'ar' : 'en'}-u-ca-islamic-umalqura-nu-latn`, { day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      const greg = new Intl.DateTimeFormat(getLang() === 'ar' ? 'ar-u-nu-latn' : 'en', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now);
      return { hijri: hijri.replace(/\s*AH$/, '') + ' AH', greg };
    } catch {
      return null;
    }
  }, []);
}

export function TodayAtAGlance() {
  const { t } = useLang();
  const surahs = useSurahNames();
  const last = useMemo(() => listenStorage.progress().last, []);
  const hijri = useHijriToday();
  const sets = useMemo(() => adhkarSetsDoneToday(), []);
  const dua = useContent<{ dua: { arabic: string; title: string } }>('/dua-of-the-day');
  const place = usePlace();
  const prayer = useContent<PrayerData>(place.place ? `/prayer-times?lat=${place.place.lat}&lng=${place.place.lng}` : null);
  const next = nextPrayer(prayer.data?.prayer);
  const lastName = last ? surahs.find((s) => s.surahNumber === last.surah)?.nameTransliteration : null;
  const readTo = last ? `/quran/${last.surah}${last.ayah > 1 ? `?ayah=${last.ayah}` : ''}` : '/quran/1';

  return (
    <section aria-labelledby="today-title" className="mx-auto max-w-[1680px] px-3 pt-4 sm:px-5">
      <SectionHeading id="today-title" icon={CalendarDays} title={t('today')} subtitle={t('todaySub')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <GlanceCard
          tone="green"
          icon={Feather}
          title="Daily Dhikr"
          text="Keep your heart in the remembrance of Allah."
          to={FEATURES.adhkar.path}
          live={isLive('adhkar')}
          footer={<ProgressRing done={sets.done} total={sets.total} />}
        />
        <GlanceCard
          tone="purple"
          icon={Hand}
          title="Dua of the Day"
          text={
            dua.data ? (
              <>
                <span lang="ar" dir="rtl" className="block truncate font-quran text-lg text-[#F5F1E8]">
                  {dua.data.dua.arabic}
                </span>
                <span className="block truncate">{dua.data.dua.title}</span>
              </>
            ) : (
              'A selected dua, with its source, for today’s reflection.'
            )
          }
          to={FEATURES.duas.path}
          live={isLive('duas')}
        />
        <GlanceCard
          tone="blue"
          icon={BookOpen}
          title={last ? 'Continue Reading' : 'Today’s Quran Reading'}
          text={last ? <>Pick up where you left off.</> : 'Start a meaningful portion of the Quran today.'}
          to={readTo}
          live
          footer={
            <span className="mr-auto truncate rounded-full border border-[#60A5FA]/50 bg-[#1D3A66]/60 px-2.5 py-0.5 text-xs font-semibold text-[#BFDBFE]">
              {last ? `${lastName ? `${lastName} · ` : 'Surah '}${last.surah}:${last.ayah}` : 'Begin with Al-Fatihah'}
            </span>
          }
        />
        <GlanceCard
          tone="gold"
          icon={CalendarDays}
          title="Prayer & Islamic Calendar"
          to="/ummah"
          text={
            hijri ? (
              <>
                <span className="block font-semibold text-[#FDE68A]">{hijri.hijri}</span>
                <span className="block text-xs text-[#CBD5E1]">{hijri.greg}</span>
              </>
            ) : (
              'Hijri date and important Islamic events.'
            )
          }
          live
          footer={
            <span className="mr-auto truncate rounded-full bg-[#E9C46A] px-2.5 py-0.5 text-xs font-semibold text-[#2A1E05]">
              {next ? `${next.label} ${next.time}` : place.place ? 'Today’s prayers done' : 'Set your city for prayer times'}
            </span>
          }
        />
      </div>
      {hijri && <p className="mt-2 text-right text-[11px] text-[#7E8DA0]">The Hijri date is calculated; local moon sighting may differ by a day.</p>}
    </section>
  );
}

function ProgressRing({ done, total }: { done: number; total: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  return (
    <span className="mr-auto flex items-center gap-2 text-xs text-[#A7F3D0]">
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90" aria-hidden="true">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
        <circle cx="22" cy="22" r={r} fill="none" stroke="#34D399" strokeWidth="4" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - done / total)} />
      </svg>
      <span>
        <b className="text-sm text-white">
          {done} / {total}
        </b>{' '}
        sets today
      </span>
    </span>
  );
}

/* --------------------------------- Picture cards --------------------------------- */

interface PictureCardSpec {
  key: string;
  title: string;
  text: string;
  image: string;
  to: string;
  live: boolean;
  icon: LucideIcon;
  tags?: string;
}

function PictureCard({ c }: { c: PictureCardSpec }) {
  const Icon = c.icon;
  return (
    <CardShell to={c.to} live={c.live} label={c.title} className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[#D4AF6A]/30 bg-[#0A1822] shadow-[0_14px_40px_rgba(0,0,0,0.35)] hover:border-[#D4AF6A]/70">
      <div className="relative h-24 overflow-hidden sm:h-28">
        <img src={c.image} alt="" aria-hidden="true" loading="lazy" decoding="async" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A1822] via-[#0A1822]/20 to-transparent" />
        {!c.live && <SoonBadge className="absolute right-2 top-2" />}
      </div>
      <div className="flex flex-1 items-start gap-3 p-3.5 pt-2">
        <Icon className="mt-0.5 h-7 w-7 shrink-0 text-[#E9C46A]" strokeWidth={1.6} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] font-bold leading-tight text-[#F5F1E8]">{c.title}</h3>
          <p className="mt-1 text-[13px] leading-snug text-[#C2CCD8]">{c.text}</p>
          {c.tags && (
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#10B981]/45 bg-[#0D806A]/20 px-2.5 py-0.5 text-[11px] font-semibold text-[#A7F3D0]">
              <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> {c.tags}
            </span>
          )}
        </div>
        {c.live && <ArrowDot />}
      </div>
    </CardShell>
  );
}

export function ExploreQuran() {
  const { t } = useLang();
  const last = useMemo(() => listenStorage.progress().last, []);
  const cards: PictureCardSpec[] = [
    {
      key: 'continue',
      title: 'Continue Reading',
      text: last ? `Resume from Surah ${last.surah}, ayah ${last.ayah}.` : 'Resume from where you left off.',
      image: '/images/home/quran.webp',
      to: last ? `/quran/${last.surah}${last.ayah > 1 ? `?ayah=${last.ayah}` : ''}` : '/quran/1',
      live: true,
      icon: BookOpen,
    },
    { key: 'browse', title: 'Browse 114 Surahs', text: 'Explore every surah with meaning and details.', image: '/images/home/arches.webp', to: '/quran', live: true, icon: FEATURES.quran.icon },
    { key: 'listen', title: 'Listen to Recitation', text: 'Beautiful recitations from renowned reciters.', image: '/images/home/night.webp', to: FEATURES.listen.path, live: isLive('listen'), icon: FEATURES.listen.icon },
    { key: 'qiraat', title: "Qira'at Learning", text: "Learn the authentic Qira'at (readings) of the Quran.", image: '/images/home/colonnade.webp', to: FEATURES.qiraat.path, live: isLive('qiraat'), icon: FEATURES.qiraat.icon },
  ];
  return (
    <section aria-labelledby="explore-title" className="mx-auto max-w-[1680px] px-3 pt-8 sm:px-5">
      <SectionHeading id="explore-title" icon={BookOpen} title={t('explore')} subtitle={t('exploreSub')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <PictureCard key={c.key} c={c} />
        ))}
      </div>
    </section>
  );
}

const LEARN_CARDS: Array<{ key: FeatureKey; title: string; text: string; image: string; tags: string }> = [
  { key: 'news', title: 'Islamic World News', text: 'Daily Islamic updates from around the world, checked by editors.', image: '/images/home/mosque.webp', tags: 'Editor reviewed' },
  { key: 'hadith', title: 'Hadith of the Day', text: 'A selected authentic hadith with its source reference.', image: '/images/home/quran.webp', tags: 'Source included' },
  { key: 'duas', title: 'Daily Duas & Manzil', text: 'Essential duas, morning & evening adhkar, and the complete Manzil.', image: '/images/home/sunrise.webp', tags: 'Duas • Adhkar • Manzil' },
  { key: 'talks', title: 'Islamic Talks & Bayans', text: 'Inspiring lectures and bayans by trusted scholars.', image: '/images/home/night.webp', tags: 'Lectures • Bayans' },
  { key: 'kids', title: "Children's Quran Lessons", text: 'Quran reading, tajweed and Islamic learning for children.', image: '/images/home/blossom.webp', tags: 'Kids • Quran • Tajweed' },
  { key: 'quiz', title: 'Islamic Quiz & Competitions', text: 'Test your Islamic knowledge and join friendly challenges.', image: '/images/home/desert.webp', tags: 'Quiz • Contests • Learning' },
  { key: 'nasheeds', title: 'Qasidah & Nasheeds', text: 'Beautiful qasidahs and nasheeds, shared with permission.', image: '/images/home/arches2.webp', tags: 'Qasidah • Nasheeds • Halal' },
  { key: 'ummah', title: 'Islamic Ummah', text: 'Stories, initiatives and positive news from the global Ummah.', image: '/images/home/waterfall.webp', tags: 'Ummah • Community • Service' },
];

export function LearnAndGrow() {
  const { t } = useLang();
  return (
    <section aria-labelledby="learn-title" className="mx-auto max-w-[1680px] px-3 pt-8 sm:px-5">
      <SectionHeading id="learn-title" icon={GraduationCap} title={t('grow')} subtitle={t('growSub')} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {LEARN_CARDS.map((c) => (
          <PictureCard key={c.key} c={{ ...c, to: FEATURES[c.key].path, live: isLive(c.key), icon: FEATURES[c.key].icon }} />
        ))}
      </div>
      <p className="mt-4 flex items-center gap-2 text-xs text-[#8FA0B5]">
        <Sparkles className="h-3.5 w-3.5 text-[#E9C46A]" aria-hidden="true" />
        Sections marked “Coming soon” are being prepared with reviewed, sourced content.{' '}
        <Link to="/content-sources" className="text-[#E9C46A] hover:underline">
          How we source content
        </Link>
      </p>
    </section>
  );
}
