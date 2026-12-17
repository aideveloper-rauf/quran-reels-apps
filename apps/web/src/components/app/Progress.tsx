/** Progress, statistics and memorization (app designs, pages 4 and 8). Every number is counted from what was really read and heard on this device. */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarChart3, BookOpen, BookOpenText, CalendarDays, Check, ClipboardCheck, Clock3, Flame, GraduationCap, Headphones, Layers, Play, RefreshCw, RotateCcw, Target, Trophy, type LucideIcon } from 'lucide-react';
import type { QuranAyah } from '@quran-reels/shared-types';
import { api } from '../../services/api.ts';
import { splitBasmala } from '../home/MushafView.tsx';
import { listenStorage } from '../listen/listenData.ts';
import night from '../../assets/app/night.webp';
import { addRange, dayKey, size, TOTAL_AYAHS, useActivity, useHifz, useStats, type Activity, type Hifz } from './activity.ts';
import { QUARTERS, useSurahs } from './Explorer.tsx';
import { PlacePicker } from './Mine.tsx';
import { spent, useNames } from './store.ts';
import { Bar, CARD, Empty, GOLD, GOLD_CARD, Header, Heading, Hero, ON, Pills, PlayDot, Radio, ROUND, Row, Screen, Sheet, useSay } from './ui.tsx';

export function Ring({ percent, children }: { percent: number; children: ReactNode }) {
  const r = 88;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative mx-auto h-[196px] w-[196px] rounded-full bg-[var(--ap-bg)]/85">
      <svg viewBox="0 0 196 196" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="98" cy="98" r={r} fill="none" stroke="rgba(234,185,60,0.45)" strokeWidth="3" />
        {percent > 0 && <circle cx="98" cy="98" r={r} fill="none" stroke="var(--ap-on)" strokeWidth="11" strokeLinecap="round" strokeDasharray={`${Math.max(2, (c * percent) / 100)} ${c}`} />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

type Span = 'week' | 'month' | 'year' | 'all';
/** Minutes read and heard per day, week or month. */
function bars(a: Activity, span: Span, lang: string) {
  const sum = (from: Date, to: Date) => {
    let n = 0;
    for (const d = new Date(from); d < to; d.setDate(d.getDate() + 1)) {
      const v = a.days[dayKey(d)];
      if (v) n += v.r + v.l;
    }
    return n / 60;
  };
  const day0 = new Date();
  day0.setHours(0, 0, 0, 0);
  const add = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  if (span === 'week') return Array.from({ length: 7 }, (_, i) => add(day0, i - 6)).map((d) => ({ label: d.toLocaleDateString(lang, { weekday: 'short' }), value: sum(d, add(d, 1)) }));
  if (span === 'month') return Array.from({ length: 5 }, (_, i) => add(day0, -6 - 7 * (4 - i))).map((d) => ({ label: d.toLocaleDateString(lang, { day: 'numeric', month: 'numeric' }), value: sum(d, add(d, 7)) }));
  const first = Object.keys(a.days).sort()[0];
  const since = first ? (day0.getFullYear() - Number(first.slice(0, 4))) * 12 + day0.getMonth() - Number(first.slice(5, 7)) + 2 : 1;
  const count = span === 'year' ? 12 : Math.min(36, Math.max(6, since));
  return Array.from({ length: count }, (_, i) => new Date(day0.getFullYear(), day0.getMonth() - count + 1 + i, 1)).map((d) => ({ label: d.toLocaleDateString(lang, { month: 'narrow' }), value: sum(d, new Date(d.getFullYear(), d.getMonth() + 1, 1)) }));
}
function Chart({ span }: { span: Span }) {
  const { say, ar, lang } = useSay();
  const [a] = useActivity();
  const list = useMemo(() => bars(a, span, ar ? 'ar-u-nu-latn' : lang), [a, span, ar, lang]);
  const top = Math.max(1, ...list.map((b) => b.value));
  const all = list.reduce((n, b) => n + b.value, 0);
  return (
    <>
      <div role="img" aria-label={list.map((b) => `${b.label}: ${Math.round(b.value)} ${say(['minutes', 'دقيقة'])}`).join(', ')} className="flex h-[150px] items-end gap-1.5 border-b border-white/25 px-1">
        {list.map((b, i) => (
          <div key={i} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end">
            {b.value >= 1 && list.length <= 12 && <span className="mb-1 text-[12px] tabular-nums text-[#D5E2DE]">{Math.round(b.value)}</span>}
            <span className="w-full max-w-[34px] rounded-t-[4px] bg-gradient-to-b from-[var(--ap-on)] to-[var(--ap-on2)]" style={{ height: b.value > 0 ? `${Math.max(3, (b.value / top) * 84)}%` : 0 }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-1.5 px-1 pt-1.5">
        {list.map((b, i) => (
          <span key={i} className="min-w-0 flex-1 truncate text-center text-[12.5px] text-[#C3D4CE]">
            {b.label}
          </span>
        ))}
      </div>
      <p className="mt-2 text-[14px] text-[#C3D4CE]">{all >= 1 ? say([`Minutes of reading and listening: ${Math.round(all)} in all`, `دقائق القراءة والاستماع: ${Math.round(all)} إجمالًا`]) : say(['Nothing here yet: your minutes of reading and listening will be counted from now on.', 'لا شيء بعد: ستُحسب دقائق القراءة والاستماع من الآن.'])}</p>
    </>
  );
}

const Tile = ({ icon: Icon, value, label }: { icon: LucideIcon; value: ReactNode; label: string }) => (
  <div className={`${GOLD_CARD} flex flex-col items-center px-1 py-3 text-center`}>
    <Icon className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
    <strong className="mt-1 whitespace-nowrap text-[18px] text-white">{value}</strong>
    <span className="text-[13px] leading-tight text-[#D5E2DE]">{label}</span>
  </div>
);
const pct = (n: number) => (n > 0 && n < 10 ? n.toFixed(1) : String(Math.round(n)));

/** `full`: My Progress & Statistics; otherwise the shorter Reading Progress. */
export function ProgressPage({ full = false }: { full?: boolean }) {
  const { say, ar } = useSay();
  const navigate = useNavigate();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const counts = useMemo(() => surahs.map((s) => s.ayahCount), [surahs]);
  const s = useStats(counts, QUARTERS);
  const [span, setSpan] = useState<Span>('week');
  const last = useState(() => listenStorage.progress().last)[0];
  const days = say([s.streak === 1 ? 'Day' : 'Days', 'يوم']);
  return (
    <Screen
      tab={full ? 'profile' : 'quran'}
      header={
        <Header
          back={full ? '/profile' : '/quran'}
          title={full ? say(['My Progress & Statistics', 'تقدمي وإحصاءاتي']) : say(['Reading Progress', 'تقدم القراءة'])}
          sub={say(['Your Quran Journey', 'رحلتك مع القرآن'])}
          right={
            <button type="button" aria-label={say(['History', 'السجل'])} onClick={() => navigate('/my/history')} className={ROUND}>
              <BarChart3 className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={night} className="h-[214px]">
        <div className="relative pt-2">
          <Ring percent={s.percent}>
            <BookOpen className="h-9 w-9 text-[#FACC15]" aria-hidden="true" />
            <strong className="text-[34px] leading-tight text-white">{pct(s.percent)}%</strong>
            <span className="text-[14.5px] text-[#E3ECE9]">{say(['Quran Completed', 'من القرآن'])}</span>
            {full && <span className="text-[13.5px] text-[#C3D4CE]">{say([`${s.ayahs} ayahs`, `${s.ayahs} آية`])}</span>}
          </Ring>
        </div>
      </Hero>
      <div className={`mb-3 grid gap-2.5 ${full ? 'grid-cols-4' : 'grid-cols-3'}`}>
        <Tile icon={BookOpen} value={s.surahsRead} label={say(['Surahs Read', 'سور مقروءة'])} />
        <Tile icon={Layers} value={s.juzDone} label={say(['Juz Completed', 'أجزاء مكتملة'])} />
        <Tile icon={full ? Headphones : Clock3} value={spent(s.listenSeconds, ar)} label={say(['Listening Time', 'وقت الاستماع'])} />
        {full && <Tile icon={Flame} value={s.streak} label={say(['Days Streak', 'أيام متتالية'])} />}
      </div>
      {full && (
        <>
          {(
            [
              [BookOpen, ['Reading Progress', 'تقدم القراءة'], s.ayahsRead, TOTAL_AYAHS, ['Ayahs', 'آية'], 'var(--ap-on)'],
              [Headphones, ['Listening Progress', 'تقدم الاستماع'], s.ayahsHeard, TOTAL_AYAHS, ['Ayahs', 'آية'], '#A78BFA'],
            ] as const
          ).map(([Icon, title, n, of, unit, color]) => (
            <button key={title[0]} type="button" onClick={() => navigate(Icon === BookOpen ? '/my/progress' : '/my/history')} className={`${GOLD_CARD} mb-2.5 flex w-full items-center gap-3.5 px-4 py-3 text-start`}>
              <Icon className="h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="mb-1.5 block text-[16.5px] font-semibold text-white">{say([title[0], title[1]])}</span>
                <Bar share={n / of} color={color} label={say([title[0], title[1]])} />
                <span className="mt-1.5 flex justify-between text-[14px] text-[#D5E2DE]">
                  <span>
                    <bdi dir="ltr">
                      {n.toLocaleString('en')} / {of.toLocaleString('en')}
                    </bdi>{' '}
                    {say([unit[0], unit[1]])}
                  </span>
                  <span>{pct((n / of) * 100)}%</span>
                </span>
              </span>
            </button>
          ))}
          <section className={`${GOLD_CARD} px-4 py-3.5`}>
            <h2 className="mb-2 text-[18px] font-bold text-white">{say(['This Week Activity', 'نشاط هذا الأسبوع'])}</h2>
            <Chart span="week" />
          </section>
        </>
      )}
      {!full && (
        <>
          <section className={`${CARD} px-4 pb-3.5 pt-3`}>
            <h2 className="mb-2.5 text-[18px] font-bold text-white">{say(['Progress Overview', 'نظرة عامة'])}</h2>
            <Pills label={say(['Period', 'المدة'])} value={span} onChange={setSpan} items={[['week', say(['Week', 'أسبوع'])], ['month', say(['Month', 'شهر'])], ['year', say(['Year', 'سنة'])], ['all', say(['All', 'الكل'])]]} />
            <Chart span={span} />
          </section>
          <Heading>{say(['Reading Activity', 'نشاط القراءة'])}</Heading>
          <Row icon={BookOpenText} title={say(['Last Read', 'آخر قراءة'])} sub={last ? `${names.surah(last.surah)} • ${say(['Ayah', 'الآية'])} ${last.ayah}` : say(['Not started yet', 'لم تبدأ بعد'])} to={last ? `/quran/${last.surah}?ayah=${last.ayah}` : '/quran/1'} />
          <Row icon={BookOpen} title={say(['Total Ayahs Read', 'مجموع الآيات المقروءة'])} sub={<bdi dir="ltr">{s.ayahsRead.toLocaleString('en')} / 6,236</bdi>} to="/my/stats" />
          <Row icon={Trophy} title={say(['Daily Streak', 'الأيام المتتالية'])} right={<span className="flex items-center gap-1.5 text-[16px] font-semibold text-[#FDE68A]">{s.streak} {days} {s.streak > 0 && <Flame className="h-5 w-5 text-[#F97316]" aria-hidden="true" />}</span>} />
        </>
      )}
      <p className="mt-3 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['Counted on this device only. An ayah counts when you stayed long enough to read it, or heard it to its end.', 'يُحسب على هذا الجهاز فقط. تُحسب الآية إذا مكثت ما يكفي لقراءتها أو سمعتها إلى آخرها.'])}</p>
    </Screen>
  );
}

/* ------------------------------------------------ memorization ---- */

/** The juz of which something is known by heart: number, ayahs known, ayahs in it. */
function juzKnown(known: Hifz['known'], counts: number[]): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let j = 0; j < 30; j += 1) {
    const [s1, a1] = QUARTERS[j * 8];
    const [s2, a2] = j < 29 ? QUARTERS[(j + 1) * 8] : [115, 1];
    let have = 0;
    let of = 0;
    for (let s = s1; s <= Math.min(114, s2); s += 1) {
      const from = s === s1 ? a1 : 1;
      const to = s === s2 ? a2 - 1 : counts[s - 1];
      if (to < from) continue;
      of += to - from + 1;
      for (const [x, y] of known[s] ?? []) have += Math.max(0, Math.min(y, to) - Math.max(x, from) + 1);
    }
    if (have) out.push([j + 1, have, of]);
  }
  return out;
}

export function HifzPage() {
  const { say } = useSay();
  const navigate = useNavigate();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const [h, setH] = useHifz();
  const [tab, setTab] = useState<'plan' | 'revise' | 'test' | 'target'>(() => (new URLSearchParams(window.location.search).get('t') === 'test' ? 'test' : 'plan'));
  const [sheet, setSheet] = useState<'surah' | 'plan' | 'known' | null>(null);
  const counts = surahs.map((s) => s.ayahCount);
  const known = Object.values(h.known).reduce((n, l) => n + size(l), 0);
  const count = surahs[h.surah - 1]?.ayahCount ?? 0;
  const here = h.known[h.surah] ?? [];
  let from = 1;
  for (const [a, b] of here) if (a <= from) from = Math.max(from, b + 1);
  const whole = count > 0 && from > count;
  const to = Math.min(count, from + h.perDay - 1);
  const range = whole ? say([`Complete (${count} Ayahs)`, `مكتملة (${count} آية)`]) : say([`Ayah ${from} – ${to}`, `الآيات ${from} – ${to}`]);
  const revise = Object.keys(h.known)
    .map(Number)
    .filter((s) => size(h.known[s]) > 0)
    .sort((a, b) => (h.revised[a] ?? 0) - (h.revised[b] ?? 0));
  const today = h.today.day === dayKey() ? h.today.count : 0;
  const going = (h.known[h.surah] && !whole ? 1 : 0) + Object.keys(h.known).filter((s) => Number(s) !== h.surah && size(h.known[s]) > 0 && size(h.known[s]) < (surahs[Number(s) - 1]?.ayahCount ?? 0)).length;
  const years = (TOTAL_AYAHS - known) / Math.max(1, h.perDay) / 354;
  const plan = (n: number) => setH({ ...h, years: n, perDay: Math.max(1, Math.ceil((TOTAL_AYAHS - known) / (n * 354))) });
  const learned = () => {
    if (whole) return;
    setH({ ...h, known: { ...h.known, [h.surah]: addRange(here, from, to) }, revised: { ...h.revised, [h.surah]: Date.now() }, today: { day: dayKey(), count: today + (to - from + 1) } });
  };
  const open = (s: number, a: number) => navigate(`/quran/${s}?ayah=${a}&learn=1`);
  const ago = (s: number) => {
    if (!h.revised[s]) return say(['Not revised yet', 'لم تُراجع بعد']);
    const d = Math.floor((Date.now() - (h.revised[s] ?? 0)) / 864e5);
    return d <= 0 ? say(['Revised today', 'رُوجعت اليوم']) : say([`Revised ${d} day${d > 1 ? 's' : ''} ago`, `رُوجعت قبل ${d} يوم`]);
  };
  const tabs: [typeof tab, LucideIcon, string][] = [
    ['plan', CalendarDays, say(['Hifz Plan', 'خطة الحفظ'])],
    ['revise', RefreshCw, say(['Revision', 'المراجعة'])],
    ['test', ClipboardCheck, say(['Test', 'اختبار'])],
    ['target', Target, say(['Targets', 'الأهداف'])],
  ];
  return (
    <Screen
      tab="quran"
      header={
        <Header
          back="/quran"
          title={say(['Memorization (Hifz)', 'حفظ القرآن'])}
          sub={say(['Quran Hifz & Revision', 'الحفظ والمراجعة'])}
          right={
            <button type="button" aria-label={say(['What I already know', 'ما أحفظه'])} onClick={() => setSheet('known')} className={ROUND}>
              <GraduationCap className="h-6 w-6 text-[#FACC15]" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src="/images/quran-rehal.jpg" at="50% 34%" className="h-[160px]">
        <p className="absolute bottom-7 end-4 text-end text-[19px] font-semibold leading-snug text-white [text-shadow:0_2px_10px_#000,0_0_4px_#000]">
          {say(['Memorize the Quran', 'احفظ القرآن'])}
          <br />
          <span className="text-[#FDE047]">{say(['Step by Step', 'خطوة بخطوة'])}</span>
        </p>
      </Hero>
      <div role="tablist" aria-label={say(['Memorization', 'الحفظ'])} className="mb-4 grid grid-cols-4 gap-2.5">
        {tabs.map(([k, Icon, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`flex h-[78px] flex-col items-center justify-center gap-1.5 rounded-2xl border text-[14px] font-medium text-white ${tab === k ? ON : 'border-[color:var(--ap-line)] bg-gradient-to-b from-[var(--ap-c1)] to-[var(--ap-c2)]'}`}>
            <Icon className="h-7 w-7 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>
      {tab === 'plan' && (
        <>
          <section className={`${CARD} mb-2.5 px-4 pb-4 pt-3`}>
            <h2 className="text-[17px] font-bold text-white">{say(['My Hifz Progress', 'تقدمي في الحفظ'])}</h2>
            <div className="flex items-center gap-1">
              <div className="-m-6 shrink-0 scale-[0.68]">
                <Ring percent={(known / TOTAL_AYAHS) * 100}>
                  <strong className="text-[42px] leading-none text-white">{pct((known / TOTAL_AYAHS) * 100)}%</strong>
                  <span className="mt-1 text-[19px] text-[#D5E2DE]">{say(['Memorized', 'المحفوظ'])}</span>
                </Ring>
              </div>
              <ul className="min-w-0 flex-1 space-y-2 text-[15px] text-white">
                {(
                  [
                    ['#4ADE80', say(['Memorized', 'محفوظ']), say([`${known} ayahs`, `${known} آية`])],
                    ['#FACC15', say(['In progress', 'قيد الحفظ']), say([`${going} ${going === 1 ? 'surah' : 'surahs'}`, `${going} سورة`])],
                    ['#94A3B8', say(['Remaining', 'المتبقي']), String(TOTAL_AYAHS - known)],
                    ['#38BDF8', say(['Target', 'الهدف']), say([`${h.perDay} a day`, `${h.perDay} يوميًا`])],
                  ] as const
                ).map(([c, l, v]) => (
                  <li key={c} className="flex items-center gap-2">
                    <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-full" style={{ background: c }} />
                    <span className="flex-1">{l}</span>
                    <span className="whitespace-nowrap text-[#D5E2DE]">{v}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
          <Row
            icon={BookOpenText}
            title={<span className="text-[#FDE68A]">{say(['Current Memorization', 'الحفظ الحالي'])}</span>}
            sub={`${names.surah(h.surah)} • ${range}`}
            right={<PlayDot />}
            onClick={() => open(h.surah, whole ? 1 : from)}
          />
          {revise.length > 0 && <Row icon={RefreshCw} title={say(['Next Revision', 'المراجعة التالية'])} sub={`${names.surah(revise[0])} • ${ago(revise[0])}`} right={<PlayDot />} onClick={() => open(revise[0], 1)} />}
          <Row icon={BookOpen} title={say(['Choose the surah', 'اختر السورة'])} sub={names.surah(h.surah)} onClick={() => setSheet('surah')} />
          <Row icon={CalendarDays} title={say(['Hifz Plan', 'خطة الحفظ'])} sub={say([`Full Quran – ${h.years} Year${h.years > 1 ? 's' : ''} Plan`, `القرآن كاملًا – خطة ${h.years} سنوات`])} onClick={() => setSheet('plan')} />
          <Row icon={Target} title={say(['Daily Target', 'الهدف اليومي'])} sub={say([`${h.perDay} Ayahs per day • today ${today}`, `${h.perDay} آية يوميًا • اليوم ${today}`])} onClick={() => setTab('target')} />
          {known > 0 && counts.length === 114 && (
            <>
              <Heading>{say(['Progress by Juz', 'التقدم حسب الأجزاء'])}</Heading>
              {juzKnown(h.known, counts).map(([juz, have, of]) => (
                <div key={juz} className={`${CARD} mb-2 px-4 py-3`}>
                  <p className="mb-1.5 flex justify-between text-[15.5px] text-white">
                    {say(['Juz', 'الجزء'])} {juz}
                    <bdi dir="ltr">
                      {have} / {of}
                    </bdi>
                  </p>
                  <Bar share={have / of} label={`${say(['Juz', 'الجزء'])} ${juz}`} />
                </div>
              ))}
            </>
          )}
          <button type="button" onClick={() => open(h.surah, whole ? 1 : from)} className={`${GOLD} mt-4`}>
            <Play className="h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" /> {say(['Start Memorization', 'ابدأ الحفظ'])}
          </button>
          {!whole && count > 0 && (
            <button type="button" onClick={learned} className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-[color:var(--ap-on)] px-4 text-[16px] font-semibold text-white">
              <Check className="h-5 w-5" aria-hidden="true" /> {say([`I know ${range.toLowerCase()} by heart`, `حفظت ${range}`])}
            </button>
          )}
        </>
      )}
      {tab === 'revise' && revise.length > 0 && (
        <>
          <button type="button" onClick={() => open(revise[0], 1)} className={GOLD}>
            <RefreshCw className="h-5 w-5" aria-hidden="true" /> {say(['Start Revision Now', 'ابدأ المراجعة الآن'])}
          </button>
          <Heading>{say(['Revision Schedule', 'جدول المراجعة'])}</Heading>
        </>
      )}
      {tab === 'revise' &&
        (revise.length ? (
          revise.map((s) => (
            <div key={s} className={`${CARD} mb-2 flex items-center gap-2 pe-2`}>
              <button type="button" onClick={() => open(s, 1)} className="flex min-h-[66px] min-w-0 flex-1 items-center gap-3 ps-3 text-start">
                <PlayDot />
                <span className="min-w-0">
                  <span className="block truncate text-[16.5px] font-semibold text-white">{names.surah(s)}</span>
                  <span className="block truncate text-[14px] text-[#C3D4CE]">
                    <bdi dir="ltr">
                      {size(h.known[s])} / {surahs[s - 1]?.ayahCount}
                    </bdi>{' '}
                    • {ago(s)}
                  </span>
                </span>
              </button>
              <button type="button" onClick={() => setH({ ...h, revised: { ...h.revised, [s]: Date.now() } })} className="flex h-11 items-center gap-1.5 rounded-full border border-[color:var(--ap-on)]/70 px-3.5 text-[14.5px] text-white">
                <Check className="h-4 w-4" aria-hidden="true" /> {say(['Revised', 'راجعتها'])}
              </button>
            </div>
          ))
        ) : (
          <Empty icon={RefreshCw}>{say(['What you memorize will come back here for revision, the longest unrevised first. Use the cap at the top to add what you already know.', 'سيظهر هنا ما تحفظه للمراجعة، والأقدم أولًا. استخدم زر القبعة في الأعلى لإضافة ما تحفظه من قبل.'])}</Empty>
        ))}
      {tab === 'test' && <HifzTest key={h.surah} pool={revise.length ? h.known : { [h.surah]: count ? [[1, count]] : [] }} score={h.test} onScore={(right) => setH({ ...h, test: { right: h.test.right + (right ? 1 : 0), asked: h.test.asked + 1 } })} />}
      {tab === 'target' && (
        <>
          <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
            <p className="mb-2 flex items-baseline justify-between text-[17px] font-bold text-white">
              {say(['Today', 'اليوم'])}{' '}
              <bdi dir="ltr">
                {today} / {h.perDay}
              </bdi>
            </p>
            <Bar share={today / h.perDay} label={say(['Today', 'اليوم'])} />
          </section>
          <section className={`${GOLD_CARD} px-4 py-4`}>
            <p className="mb-3 text-[17px] font-bold text-white">{say(['Ayahs per day', 'عدد الآيات يوميًا'])}</p>
            <div className="flex items-center gap-3">
              <input type="range" min={1} max={40} value={Math.min(40, h.perDay)} onChange={(e) => setH({ ...h, perDay: Number(e.target.value) })} aria-label={say(['Ayahs per day', 'عدد الآيات يوميًا'])} className="h-8 min-w-0 flex-1 accent-[var(--ap-on1)]" />
              <strong className="w-10 text-center text-[22px] text-white">{h.perDay}</strong>
            </div>
            <p className="mt-3 text-[15px] leading-relaxed text-[#D5E2DE]">{say([`At this pace the whole Quran takes about ${years < 1 ? `${Math.max(1, Math.round(years * 12))} months` : `${years.toFixed(1)} years`}. A little every day, kept up, is best.`, `بهذا المقدار يكتمل القرآن في نحو ${years < 1 ? `${Math.max(1, Math.round(years * 12))} شهرًا` : `${years.toFixed(1)} سنة`}. والقليل الدائم خير.`])}</p>
          </section>
        </>
      )}
      {sheet === 'surah' && (
        <Sheet title={say(['Choose the surah', 'اختر السورة'])} onClose={() => setSheet(null)}>
          <PlacePicker surah={h.surah} onSurah={(n) => setH({ ...h, surah: n })} />
          <button type="button" onClick={() => setSheet(null)} className={`${GOLD} mt-4`}>
            {say(['Done', 'تم'])}
          </button>
        </Sheet>
      )}
      {sheet === 'plan' && (
        <Sheet title={say(['Finish the whole Quran in', 'أتمّ القرآن خلال'])} onClose={() => setSheet(null)}>
          <div role="radiogroup" aria-label={say(['Plan', 'الخطة'])}>
            {[1, 2, 3, 5, 7, 10].map((n) => (
              <Radio
                key={n}
                on={h.years === n}
                onClick={() => {
                  plan(n);
                  setSheet(null);
                }}
              >
                {say([`${n} year${n > 1 ? 's' : ''} – about ${Math.ceil((TOTAL_AYAHS - known) / (n * 354))} ayahs a day`, `${n} سنوات – نحو ${Math.ceil((TOTAL_AYAHS - known) / (n * 354))} آية يوميًا`])}
              </Radio>
            ))}
          </div>
        </Sheet>
      )}
      {sheet === 'known' && (
        <Sheet title={say(['What I know by heart', 'ما أحفظه'])} onClose={() => setSheet(null)}>
          <ul>
            {[...surahs].reverse().map((s) => {
              const on = size(h.known[s.surahNumber]) >= s.ayahCount;
              return (
                <li key={s.surahNumber}>
                  <button
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      const next = { ...h.known };
                      if (on) delete next[s.surahNumber];
                      else next[s.surahNumber] = [[1, s.ayahCount]];
                      setH({ ...h, known: next, revised: { ...h.revised, [s.surahNumber]: h.revised[s.surahNumber] ?? Date.now() } });
                    }}
                    className="flex min-h-12 w-full items-center gap-3 border-b border-white/8 text-start text-[16px] text-white"
                  >
                    <span className={`flex h-6 w-6 items-center justify-center rounded-md border ${on ? ON : 'border-white/50'}`}>{on && <Check className="h-4 w-4" aria-hidden="true" />}</span>
                    <span className="flex-1">
                      {s.surahNumber}. {names.surah(s.surahNumber)}
                    </span>
                    {!on && size(h.known[s.surahNumber]) > 0 && (
                      <bdi dir="ltr" className="text-[14px] text-[#C3D4CE]">
                        {size(h.known[s.surahNumber])} / {s.ayahCount}
                      </bdi>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </Sheet>
      )}
    </Screen>
  );
}

/** The beginning of an ayah is shown; the listener recites the rest from memory, then looks. */
function HifzTest({ pool, score, onScore }: { pool: Record<string, Array<[number, number]>>; score: { right: number; asked: number }; onScore: (right: boolean) => void }) {
  const { say } = useSay();
  const surahs = useSurahs();
  const names = useNames(surahs);
  const [ask, setAsk] = useState<QuranAyah | null>(null);
  const [surah, setSurah] = useState(0);
  const [open, setOpen] = useState(false);
  const [turn, setTurn] = useState(0);
  const [failed, setFailed] = useState(false);
  const [start] = useState(pool);
  useEffect(() => {
    const all = Object.entries(start).flatMap(([s, l]) => l.map(([a, b]) => ({ s: Number(s), a, b })));
    const n = all.reduce((x, r) => x + r.b - r.a + 1, 0);
    if (!n) return;
    let k = Math.floor(Math.random() * n);
    const r = all.find((x) => (k -= x.b - x.a + 1) < 0)!;
    const ayah = r.b + k + 1;
    let alive = true;
    setOpen(false);
    api
      .getSurahAyahs(r.s)
      .then((d) => {
        if (!alive) return;
        setSurah(r.s);
        setAsk(d.ayahs.find((x) => x.ayahNumber === ayah) ?? d.ayahs[0]);
        setFailed(false);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [turn, start]);
  if (failed) return <Empty icon={RotateCcw}>{say(['The ayah could not be loaded. Please check your connection.', 'تعذّر تحميل الآية. تحقق من الاتصال.'])}</Empty>;
  if (!ask) return <Empty icon={ClipboardCheck}>{say(['Choose a surah in the plan first.', 'اختر سورة في الخطة أولًا.'])}</Empty>;
  const words = splitBasmala(ask).rest.map((w) => w.tokenCanonical);
  const head = Math.min(3, Math.max(1, Math.ceil(words.length / 3)));
  const answer = (right: boolean) => {
    onScore(right);
    setTurn((t) => t + 1);
  };
  return (
    <section className={`${GOLD_CARD} px-4 py-4 text-center`}>
      <p className="text-[15px] text-[#C3D4CE]">{say(['Complete the ayah from memory', 'أكمل الآية من حفظك'])}</p>
      <p lang="ar" dir="rtl" className="font-quran my-3 text-[27px] leading-[2.1] text-white">
        {words.slice(0, head).join(' ')} {open ? <span className="text-[#FDE68A]">{words.slice(head).join(' ')}</span> : words.length > head && '…'}
      </p>
      {open ? (
        <>
          <p className="mb-3 text-[15px] text-[#D5E2DE]">
            {names.surah(surah)} {surah}:{ask.ayahNumber}
          </p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" onClick={() => answer(true)} className={`h-12 rounded-full border text-[16px] font-semibold ${ON}`}>
              {say(['I knew it', 'أصبت'])}
            </button>
            <button type="button" onClick={() => answer(false)} className="h-12 rounded-full border border-white/30 text-[16px] font-semibold text-white">
              {say(['Not yet', 'ليس بعد'])}
            </button>
          </div>
        </>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className={GOLD}>
          {say(['Show the ayah', 'أظهر الآية'])}
        </button>
      )}
      {score.asked > 0 && (
        <p className="mt-4 text-[15px] text-[#D5E2DE]">
          {say(['Known so far:', 'الإجابات الصحيحة:'])}{' '}
          <bdi dir="ltr">
            {score.right} / {score.asked}
          </bdi>
        </p>
      )}
    </section>
  );
}
