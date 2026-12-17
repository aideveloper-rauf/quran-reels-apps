/** Salah and worship tracker, activity center and language list (app designs 19, 21, 24 and 25). Everything is counted from this device. */
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BookOpen, CalendarCheck, CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, CircleDot, CloudDownload, GraduationCap, HandHeart, Headphones, Languages as LangIcon, MessageCircle, MoonStar, Settings, Sparkles, Trophy, Users, Minus, Plus, type LucideIcon } from 'lucide-react';
import { LANGUAGES, setLang, useLang, type Lang } from '../../site/lang.ts';
import { localDay } from '../../site/hijri.ts';
import { useSession } from '../../site/session.ts';
import { useDoneLog, DAILY_SETS } from '../../pages/DuasPages.tsx';
import { useCommunity, type Note } from '../community/store.ts';
import { QUIZZES, type Done } from '../quiz/quiz.ts';
import { useLocalState } from '../site/PageKit.tsx';
import bellArt from '../../assets/app/bell.webp';
import praying from '../../assets/app/praying.webp';
import world from '../../assets/app/world.webp';
import { dayKey, useActivity, useHifz } from './activity.ts';
import { useSurahs } from './Explorer.tsx';
import { FIVE, NO_DAY, prayedAll, PRAYER_NAME, usePrayer, useWorship, clock12, type Prayer, type WorshipDay } from './prayer.ts';
import { Ring } from './Progress.tsx';
import { useNames } from './store.ts';
import { DHIKR_GOAL, Tasbih } from './Tasbih.tsx';
import { Bar, CARD, Empty, Free, GOLD, GOLD_CARD, Header, Heading, Hero, ON, PlayDot, Row, Screen, SearchLink, Tiles, Toggle, useSay } from './ui.tsx';
import { FastingDays, PRAYER_ICON, upcomingDays, useDates } from './Worship.tsx';

const SUNNAH_GOAL = 12;
type Tab = 'prayer' | 'dhikr' | 'fast' | 'charity' | 'quran';

export function WorshipPage() {
  const { say, ar } = useSay();
  const dates = useDates();
  const [log, setLog] = useWorship();
  const [activity] = useActivity();
  const [goals] = useLocalState<{ read?: number }>('qs.goals.v1', {});
  const { doneToday } = useDoneLog();
  const [totals] = useLocalState<Record<string, number>>('qs.adhkar.totals', {});
  const [tab, setTab] = useState<Tab>('prayer');
  const [back, setBack] = useState(0);
  const prayer = usePrayer();
  const at = localDay(-back);
  const key = dayKey(new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate()));
  const day = log[key] ?? NO_DAY;
  const put = (p: Partial<WorshipDay>) => setLog((l) => ({ ...l, [key]: { ...(l[key] ?? NO_DAY), ...p } }));
  const tick = (k: Prayer) => {
    const p = { ...day.p };
    if (p[k] !== undefined) delete p[k];
    else p[k] = back === 0 ? new Date().toTimeString().slice(0, 5) : '';
    put({ p });
  };
  const keyOf = (n: number) => {
    const d = localDay(-n);
    return d.toISOString().slice(0, 10);
  };

  // The month so far, from the first day that was marked; days set aside are not counted.
  const month = useMemo(() => {
    const now = new Date();
    const first = Object.keys(log).filter((k) => FIVE.some((p) => log[k].p[p] !== undefined)).sort()[0];
    let full = 0, days = 0, prayed = 0, due = 0;
    for (let d = new Date(now.getFullYear(), now.getMonth(), 1); d <= now; d.setDate(d.getDate() + 1)) {
      const k = dayKey(d);
      const today = k === dayKey(now);
      if (!first || k < first || log[k]?.off) continue;
      const n = FIVE.filter((p) => log[k]?.p[p] !== undefined).length;
      prayed += n;
      due += today ? n : 5;
      if (today && n < 5) continue;
      days += 1;
      if (n === 5) full += 1;
    }
    return { full, days, percent: due ? Math.round((prayed / due) * 100) : 0 };
  }, [log]);
  const week = Array.from({ length: 7 }, (_, i) => 6 - i);
  const weekDone = week.filter((n) => prayedAll(log[keyOf(n)])).length;
  const read = Math.floor((activity.days[key]?.r ?? 0) / 60);
  const heard = Math.floor((activity.days[key]?.l ?? 0) / 60);
  const readGoal = goals.read ?? 15;
  const thisMonth = (what: 'fast' | 'gave') => Object.entries(log).filter(([k, d]) => k.startsWith(dayKey().slice(0, 7)) && d[what]).length;
  const setsDone = DAILY_SETS.filter((c) => totals[c] && (doneToday[c]?.length ?? 0) >= totals[c]).length;

  const goal = (Icon: LucideIcon, title: string, have: number, of: number, unit: string, tools?: ReactNode) => (
    <div className="flex min-h-[58px] items-center gap-3.5 border-b border-white/8 py-2 last:border-0">
      <Icon className="h-7 w-7 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 flex justify-between text-[15.5px] text-white">
          {title}
          <span className="text-[14.5px] text-[#D5E2DE]">
            <bdi dir="ltr">
              {have} / {of}
            </bdi>{' '}
            {unit}
          </span>
        </p>
        <Bar share={have / of} label={title} />
      </div>
      {tools}
    </div>
  );
  const step = 'flex h-10 w-10 items-center justify-center rounded-full border border-white/25 text-white active:scale-95';
  const yes = (on: boolean, change: (v: boolean) => void, Icon: LucideIcon, title: string, sub: string) => (
    <div className={`${GOLD_CARD} mb-3 flex min-h-[72px] items-center gap-3.5 px-4 py-3`}>
      <Icon className="h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-semibold text-white">{title}</span>
        <span className="block text-[14px] text-[#C3D4CE]">{sub}</span>
      </span>
      <Toggle on={on} onChange={change} label={title} />
    </div>
  );
  return (
    <Screen tab="library" header={<Header logo back="/my/library" title={say(['Salah & Ibadah Tracker', 'متابعة الصلاة والعبادة'])} sub={say(['Build a better worship routine', 'حافظ على عبادتك كل يوم'])} right={<SearchLink />} />}>
      <Hero src={praying} className="h-[136px]" />
      <Tiles<Tab>
        cols={5}
        label={say(['Worship', 'العبادات'])}
        value={tab}
        onChange={setTab}
        items={[
          ['prayer', say(['Salah', 'الصلاة']), CalendarCheck],
          ['dhikr', say(['Dhikr', 'الذكر']), Sparkles],
          ['fast', say(['Fasting', 'الصيام']), MoonStar],
          ['charity', say(['Charity', 'الصدقة']), HandHeart],
          ['quran', say(['Quran', 'القرآن']), BookOpen],
        ]}
      />
      {tab !== 'dhikr' && (
        <div className={`${GOLD_CARD} mb-3 flex items-center justify-between`}>
          <button type="button" onClick={() => setBack((b) => b + 1)} aria-label={say(['The day before', 'اليوم السابق'])} className="flex h-[54px] w-14 items-center justify-center text-[#FACC15]">
            <ChevronLeft className="h-6 w-6" aria-hidden="true" />
          </button>
          <div aria-live="polite" className="text-center leading-tight">
            <p className="text-[16.5px] font-semibold text-white">{back === 0 ? say(['Today', 'اليوم']) : back === 1 ? say(['Yesterday', 'أمس']) : dates.short(at)}</p>
            <p className="text-[13.5px] text-[#D5E2DE]">{back < 2 ? `${dates.short(at)} • ` : ''}{dates.hijri(at)}</p>
          </div>
          <button type="button" disabled={back === 0} onClick={() => setBack((b) => Math.max(0, b - 1))} aria-label={say(['The next day', 'اليوم التالي'])} className="flex h-[54px] w-14 items-center justify-center text-[#FACC15] disabled:opacity-25">
            <ChevronRight className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      )}
      {tab === 'prayer' && (
        <>
          <Heading>{say(['Daily Salah Tracker', 'صلوات اليوم'])}</Heading>
          <ul className={`${GOLD_CARD} mb-3 overflow-hidden`}>
            {FIVE.map((k) => {
              const t = day.p[k];
              const on = t !== undefined;
              const early = back === 0 && Boolean(prayer.p) && prayer.at(k) > prayer.now;
              const Icon = PRAYER_ICON[k];
              return (
                <li key={k} className="border-b border-white/8 last:border-0">
                  <button type="button" role="checkbox" aria-checked={on} disabled={early && !on} onClick={() => tick(k)} className="flex min-h-[54px] w-full items-center gap-3.5 px-4 text-start active:bg-white/5">
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-[#4ADE80] bg-[#15803D] text-white' : early ? 'border-white/25' : 'border-[#EAB93C]'}`}>{on && <Check className="h-5 w-5" strokeWidth={3} aria-hidden="true" />}</span>
                    <span className="flex-1 text-[17px] font-semibold text-white">{say(PRAYER_NAME[k])}</span>
                    <span className={`text-[15px] ${on ? 'text-[#86EFAC]' : 'text-[#C3D4CE]'}`}>
                      {on ? (
                        <>
                          {say(['Prayed', 'أُدّيت'])} {t && <bdi>{clock12(t, ar)}</bdi>}
                        </>
                      ) : early ? (
                        <bdi>{clock12(prayer.p!.prayer_times[k], ar)}</bdi>
                      ) : (
                        say(['Not marked', 'لم تُعلَّم'])
                      )}
                    </span>
                    <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className={`${CARD} mb-3 flex min-h-[56px] items-center gap-3 px-4 py-2`}>
            <span className="min-w-0 flex-1 text-[15px] leading-snug text-[#E3ECE9]">{say(['Do not count this day (days without prayer, or when you could not keep track)', 'لا تحسب هذا اليوم (أيام ترك الصلاة لعذر أو إن لم تتمكن من التسجيل)'])}</span>
            <Toggle on={Boolean(day.off)} onChange={(off) => put({ off })} label={say(['Do not count this day', 'لا تحسب هذا اليوم'])} />
          </div>
          <Heading>{say(['Ibadah Goals', 'أهداف العبادة'])}</Heading>
          <section className={`${GOLD_CARD} mb-3 px-4 py-1`}>
            {goal(BookOpen, say(['Quran Reading', 'قراءة القرآن']), read, readGoal, say(['min', 'د']))}
            {goal(Sparkles, say(['Daily Dhikr', 'الذكر اليومي']), day.dhikr ?? 0, DHIKR_GOAL, '')}
            {goal(
              CircleDot,
              say(['Sunnah Rak‘ahs', 'ركعات السنن']),
              day.sunnah ?? 0,
              SUNNAH_GOAL,
              '',
              <span className="flex gap-1.5">
                <button type="button" aria-label={say(['Two rak‘ahs less', 'أنقص ركعتين'])} onClick={() => put({ sunnah: Math.max(0, (day.sunnah ?? 0) - 2) })} className={step}>
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <button type="button" aria-label={say(['Two rak‘ahs more', 'زد ركعتين'])} onClick={() => put({ sunnah: (day.sunnah ?? 0) + 2 })} className={step}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </span>,
            )}
          </section>
          <a href="https://sunnah.com/muslim:728a" target="_blank" rel="noopener noreferrer" className="mb-1 block text-[13.5px] text-[#E9C46A] underline underline-offset-4">
            {say(['Twelve rak‘ahs a day: Sahih Muslim 728', 'اثنتا عشرة ركعة في اليوم: صحيح مسلم 728'])}
          </a>
          <Heading
            right={
              <span className="text-[15px] text-[#FDE68A]">
                <bdi dir="ltr">{weekDone} / 7</bdi> {say(['days', 'أيام'])}
              </span>
            }
          >
            {say(['This Week', 'هذا الأسبوع'])}
          </Heading>
          <div className="mb-3 grid grid-cols-7 gap-1.5">
            {week.map((n) => {
              const d = log[keyOf(n)];
              const count = FIVE.filter((p) => d?.p[p] !== undefined).length;
              return (
                <button key={n} type="button" aria-pressed={back === n} onClick={() => setBack(n)} className={`flex h-[70px] flex-col items-center justify-center gap-1.5 rounded-xl border text-[12.5px] text-white ${back === n ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
                  {dates.weekday(localDay(-n))}
                  {count === 5 ? <CircleCheck className="h-6 w-6 fill-[#15803D] text-[#86EFAC]" aria-label={say(['All five', 'الخمس'])} /> : <span className="flex h-6 min-w-6 items-center justify-center rounded-full border border-[#EAB93C]/70 text-[12.5px]">{d?.off ? '–' : count}</span>}
                </button>
              );
            })}
          </div>
          <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
            <h2 className="mb-3 text-[18px] font-bold text-white">{say(['Monthly Progress', 'تقدم الشهر'])}</h2>
            <div className="flex items-center gap-2">
              <div className="-m-5 scale-[0.72]">
                <Ring percent={month.percent}>
                  <strong className="text-[42px] leading-none text-white">{month.percent}%</strong>
                  <span className="mt-1 text-[18px] text-[#D5E2DE]">{say(['This month', 'هذا الشهر'])}</span>
                </Ring>
              </div>
              <ul className="min-w-0 flex-1 space-y-2.5 text-[15.5px] text-white">
                <li className="flex items-center gap-2.5">
                  <CircleCheck className="h-6 w-6 shrink-0 fill-[#15803D] text-[#86EFAC]" aria-hidden="true" /> {say([`${month.full} full days`, `${month.full} يومًا كاملًا`])}
                </li>
                <li className="flex items-center gap-2.5">
                  <CircleDot className="h-6 w-6 shrink-0 text-[#EAB93C]" aria-hidden="true" /> {say([`${month.days - month.full} days not full`, `${month.days - month.full} يومًا غير مكتمل`])}
                </li>
                <li className="flex items-center gap-2.5">
                  <CalendarDays className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" /> {say([`${month.days} days counted`, `${month.days} يومًا محسوبًا`])}
                </li>
              </ul>
            </div>
          </section>
          <Row icon={Bell} title={say(['Prayer Times & Bells', 'المواقيت والتنبيه'])} to="/ummah?t=prayer" />
        </>
      )}
      {tab === 'dhikr' && (
        <>
          <Tasbih />
          <Row icon={CircleCheck} title={say(['Today’s Adhkar', 'أذكار اليوم'])} sub={say([`${setsDone} of ${DAILY_SETS.length} sets completed`, `اكتمل ${setsDone} من ${DAILY_SETS.length}`])} to="/daily-adhkar" />
        </>
      )}
      {tab === 'fast' && (
        <>
          {yes(Boolean(day.fast), (fast) => put({ fast }), MoonStar, say(['I fasted this day', 'صمت هذا اليوم']), say([`${thisMonth('fast')} days this month`, `${thisMonth('fast')} أيام هذا الشهر`]))}
          <Heading>{say(['Recommended Fasting Days', 'أيام يُستحب صيامها'])}</Heading>
          <FastingDays count={6} />
        </>
      )}
      {tab === 'charity' && (
        <>
          {yes(Boolean(day.gave), (gave) => put({ gave }), HandHeart, say(['I gave charity this day', 'تصدّقت هذا اليوم']), say([`${thisMonth('gave')} days this month`, `${thisMonth('gave')} أيام هذا الشهر`]))}
          <p className={`${CARD} mb-3 px-4 py-3.5 text-[16px] leading-relaxed text-[#E3ECE9]`}>
            {say(['A good word is charity, and so is removing harm from the road, helping someone, or a smile.', 'الكلمة الطيبة صدقة، وإماطة الأذى عن الطريق صدقة، وإعانة الرجل صدقة، وتبسمك في وجه أخيك صدقة.'])}{' '}
            <a href="https://sunnah.com/bukhari:2989" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] underline underline-offset-4">
              {say(['Al-Bukhari 2989', 'البخاري 2989'])}
            </a>
            {' • '}
            <a href="https://sunnah.com/tirmidhi:1956" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] underline underline-offset-4">
              {say(['at-Tirmidhi 1956', 'الترمذي 1956'])}
            </a>
          </p>
          <Row icon={HandHeart} title={say(['Relief organisations', 'هيئات الإغاثة'])} sub={say(['Give on their own sites', 'تبرّع عبر مواقعها الرسمية'])} to="/ummah?t=relief" />
        </>
      )}
      {tab === 'quran' && (
        <>
          <section className={`${GOLD_CARD} mb-3 px-4 py-1`}>
            {goal(BookOpen, say(['Quran Reading', 'قراءة القرآن']), read, readGoal, say(['min', 'د']))}
            {goal(Headphones, say(['Listening', 'الاستماع']), heard, 30, say(['min', 'د']))}
          </section>
          <Row icon={BookOpen} title={say(['Read now', 'اقرأ الآن'])} right={<PlayDot />} to="/quran" />
          <Row icon={CalendarCheck} title={say(['My Quran Goals', 'أهدافي مع القرآن'])} to="/my/goals" />
          <Row icon={GraduationCap} title={say(['Memorization', 'الحفظ'])} to="/my/hifz" />
        </>
      )}
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['Only for you: what you mark stays on this device and is not sent to us.', 'لك وحدك: ما تسجّله يبقى على هذا الجهاز ولا يُرسل إلينا.'])}</p>
    </Screen>
  );
}

/* ------------------------------------------------ activity center ---- */

type Kind = 'learn' | 'events' | 'community' | 'system';
interface Item {
  key: string;
  kind: Kind;
  icon: LucideIcon;
  title: string;
  text: string;
  /** Milliseconds; for coming events the day they fall on. */
  at: number;
  when?: string;
  to: string;
  fresh?: boolean;
}
export function ActivityPage() {
  const { say, ar } = useSay();
  const dates = useDates();
  const { user } = useSession();
  const names = useNames(useSurahs());
  const [a] = useActivity();
  const [hifz] = useHifz();
  const [quiz] = useLocalState<Done[]>('qs.quiz.log', []);
  const [reminders] = useLocalState<Record<string, { on: boolean }>>('qs.reminders.v1', {});
  const [worship] = useWorship();
  const notes = useCommunity<{ notes: Note[] }>(user ? '/notifications' : null);
  const [tab, setTab] = useState<'all' | Kind>('all');
  const [count, setCount] = useState(12);
  const rel = new Intl.RelativeTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { numeric: 'auto' });
  const ago = (ms: number) => {
    const m = Math.round((Date.now() - ms) / 60_000);
    return m < 60 ? rel.format(-Math.max(0, m), 'minute') : m < 1440 ? rel.format(-Math.round(m / 60), 'hour') : rel.format(-Math.round(m / 1440), 'day');
  };
  const items = useMemo(() => {
    const out: Item[] = a.sessions.slice(0, 80).map((s) => ({
      key: `s${s.at}`,
      kind: 'learn',
      icon: s.k === 'r' ? BookOpen : Headphones,
      title: s.k === 'r' ? say(['Quran reading', 'قراءة القرآن']) : say(['Recitation heard', 'استماع إلى التلاوة']),
      text: say([`${names.surah(s.s)}, ayah ${s.from}${s.to > s.from ? `–${s.to}` : ''}`, `${names.surah(s.s)}، الآية ${s.from}${s.to > s.from ? `–${s.to}` : ''}`]),
      at: s.end,
      to: s.k === 'r' ? `/quran/${s.s}?ayah=${s.to}` : `/listen/${s.s}`,
    }));
    quiz.slice(0, 40).forEach((q, i) => {
      const x = QUIZZES.find((y) => y.key === q.k);
      out.push({ key: `q${i}`, kind: 'learn', icon: Trophy, title: x ? say(x.label) : say(['Challenge', 'تحدٍّ']), text: say([`${q.right} of ${q.of} right`, `${q.right} من ${q.of} صحيحة`]), at: Date.parse(q.at), to: '/competitions?t=results' });
    });
    for (const [s, at] of Object.entries(hifz.revised)) out.push({ key: `h${s}`, kind: 'learn', icon: GraduationCap, title: say(['Memorization and revision', 'حفظ ومراجعة']), text: names.surah(Number(s)), at, to: '/my/hifz' });
    for (const n of notes.data?.notes ?? []) out.push({ key: `n${n.id}`, kind: 'community', icon: MessageCircle, title: say([`${n.who} answered you`, `ردّ عليك ${n.who}`]), text: n.text, at: Date.parse(n.at), to: `/ummah?t=discussions&post=${n.postId}`, fresh: Boolean(n.fresh) });
    for (const e of upcomingDays().filter((x) => x.inDays <= 60)) out.push({ key: `e${e.key}`, kind: 'events', icon: CalendarDays, title: say(e.name), text: dates.short(e.date), at: Date.now() - e.inDays, when: dates.inDays(e.inDays), to: '/ummah?t=events', fresh: e.inDays <= 7 });
    if (prayedAll(worship[dayKey()])) out.push({ key: 'five', kind: 'system', icon: CircleCheck, title: say(['All five prayers marked today', 'سُجّلت الصلوات الخمس اليوم']), text: say(['May Allah accept them', 'تقبّل الله']), at: Date.now() - 1000, when: say(['today', 'اليوم']), to: '/my/worship' });
    return out.filter((i) => i.at).sort((x, y) => y.at - x.at);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [a, quiz, hifz, notes.data, worship, ar, names.surah(1)]);
  const on = Object.values(reminders).filter((r) => r.on).length;
  const list = tab === 'all' ? items : items.filter((i) => i.kind === tab);
  const coming = list.filter((i) => i.kind === 'events').slice(0, tab === 'all' ? 2 : 20);
  const today = list.filter((i) => i.kind !== 'events' && i.at >= new Date().setHours(0, 0, 0, 0));
  const older = list.filter((i) => i.kind !== 'events' && !today.includes(i));
  const row = (i: Item) => (
    <Link key={i.key} to={i.to} className={`${CARD} relative mb-2.5 flex min-h-[78px] items-center gap-3.5 px-3.5 py-2.5 active:brightness-125`}>
      <span className="flex h-[54px] w-[54px] shrink-0 items-center justify-center rounded-full border border-[color:var(--ap-on)]/60 bg-black/25">
        <i.icon className="h-7 w-7 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-start text-[16.5px] font-semibold text-white">{i.title}</span>
        <span dir="auto" className="line-clamp-2 text-start text-[14.5px] leading-snug text-[#C3D4CE]">{i.text}</span>
        <span className="block text-[13.5px] text-[#9FB5AE]">{i.when ?? ago(i.at)}</span>
      </span>
      {i.fresh && <span className="absolute end-3.5 top-3.5 h-2.5 w-2.5 rounded-full bg-[#4ADE80]" aria-label={say(['New', 'جديد'])} />}
    </Link>
  );
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['Activity Center', 'مركز النشاط'])} sub={say(['Your updates, reminders and activity', 'تحديثاتك وتذكيراتك ونشاطك'])} right={<SearchLink />} />}>
      <Hero src={bellArt} className="h-[130px]" />
      <Tiles<'all' | Kind>
        cols={5}
        label={say(['Show', 'اعرض'])}
        value={tab}
        onChange={(k) => (setTab(k), setCount(12))}
        items={[
          ['all', say(['All', 'الكل']), Bell],
          ['learn', say(['Learning', 'التعلّم']), BookOpen],
          ['events', say(['Events', 'المناسبات']), CalendarDays],
          ['community', say(['Community', 'المجتمع']), Users],
          ['system', say(['System', 'النظام']), Settings],
        ]}
      />
      {(tab === 'system' || tab === 'all') && (
        <Row icon={Bell} title={say(['Daily reminders', 'التذكيرات اليومية'])} sub={on ? say([`${on} on`, `${on} مفعّلة`]) : say(['None chosen yet', 'لم تُختر بعد'])} to="/my/notifications" />
      )}
      {tab === 'system' && <Row icon={CloudDownload} title={say(['Backup your data', 'انسخ بياناتك احتياطيًا'])} sub={say(['In a file, for another device', 'في ملف لجهاز آخر'])} to="/my/settings" />}
      {tab === 'community' && !user && <Row icon={MessageCircle} title={say(['Sign in to see answers to your posts', 'سجّل الدخول لترى الردود عليك'])} to="/login" />}
      {today.length > 0 && <Heading>{say(['Today', 'اليوم'])}</Heading>}
      {today.slice(0, count).map(row)}
      {coming.length > 0 && <Heading>{say(['Coming up', 'قريبًا'])}</Heading>}
      {coming.map(row)}
      {older.length > 0 && count > today.length && <Heading>{say(['Earlier', 'سابقًا'])}</Heading>}
      {older.slice(0, Math.max(0, count - today.length)).map(row)}
      {!list.length && tab !== 'system' && <Empty icon={Bell}>{say(['Nothing here yet. What you read, hear and learn will appear here.', 'لا شيء هنا بعد. سيظهر هنا ما تقرؤه وتسمعه وتتعلّمه.'])}</Empty>}
      {today.length + older.length > count ? (
        <button type="button" onClick={() => setCount((c) => c + 20)} className={`${GOLD} mt-2`}>
          {say(['Show more', 'عرض المزيد'])}
        </button>
      ) : (
        <Link to="/my/history" className={`${GOLD} mt-2`}>
          <Check className="h-5 w-5" aria-hidden="true" /> {say(['View My Full Activity', 'عرض نشاطي كاملًا'])}
        </Link>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ language ---- */

const SAMPLE: Record<string, string> = { en: 'A', ar: 'ع', ur: 'ا', id: 'I', tr: 'Ç', fr: 'É', ta: 'அ', si: 'අ', bn: 'অ' };
const EXTRA = [
  ['ta', 'தமிழ்', 'Tamil'],
  ['si', 'සිංහල', 'Sinhala'],
  ['bn', 'বাংলা', 'Bengali'],
];
export function LanguagePage() {
  const { say } = useSay();
  const { lang } = useLang();
  const badge = (code: string) => (
    <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#EAB93C] bg-black/30 text-[19px] font-bold text-[#FDE68A]">
      {SAMPLE[code] ?? code}
    </span>
  );
  return (
    <Screen tab="profile" header={<Header logo back="/my/settings" title={say(['Language', 'اللغة'])} sub={say(['One app for the whole Ummah', 'تطبيق واحد للأمة كلها'])} right={<SearchLink />} />}>
      <Hero src={world} className="h-[130px]" />
      <Free>{say(['All languages are free', 'كل اللغات مجانية'])}</Free>
      <Heading>{say(['Select App Language', 'اختر لغة التطبيق'])}</Heading>
      <div role="radiogroup" aria-label={say(['Language', 'اللغة'])} className="space-y-2">
        {LANGUAGES.map((l) => (
          <button key={l.code} type="button" role="radio" aria-checked={l.code === lang} onClick={() => setLang(l.code as Lang)} className={`flex min-h-[58px] w-full items-center gap-3.5 rounded-2xl border px-3.5 text-start ${l.code === lang ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c1)]'}`}>
            {badge(l.code)}
            <span className="flex min-w-0 flex-1 items-baseline gap-3 text-white">
              <span lang={l.code} className="shrink-0 whitespace-nowrap text-[17px] font-semibold">{l.name}</span>
              {l.name !== l.english && <span className="truncate text-[15px] text-[#D5E2DE]">{l.english}</span>}
            </span>
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${l.code === lang ? 'border-white bg-[#15803D] text-white' : 'border-white/60'}`}>{l.code === lang && <Check className="h-4 w-4" strokeWidth={3.5} aria-hidden="true" />}</span>
          </button>
        ))}
      </div>
      <Heading>{say(['Quran, hadith and courses also in', 'القرآن والحديث والدورات أيضًا بـ'])}</Heading>
      <div className="grid grid-cols-3 gap-2.5">
        {EXTRA.map(([code, name, english]) => (
          <div key={code} className={`${CARD} flex flex-col items-center gap-1 px-2 py-3 text-center`}>
            {badge(code)}
            <span lang={code} className="text-[15.5px] font-semibold text-white">{name}</span>
            <span className="text-[13.5px] text-[#C3D4CE]">{english}</span>
          </div>
        ))}
      </div>
      <div className="mt-3">
        <Row icon={LangIcon} title={say(['Choose the Quran translation', 'اختر ترجمة القرآن'])} sub={say(['In many more languages', 'بلغات كثيرة أخرى'])} to="/my/quran" />
      </div>
      <p className="text-[13.5px] leading-relaxed text-[#9FB5AE]">
        {say(['Menus and buttons of some screens are still in English or Arabic while they are being translated.', 'قوائم بعض الشاشات ما زالت بالعربية أو الإنجليزية ريثما تُترجم.'])}
      </p>
    </Screen>
  );
}
