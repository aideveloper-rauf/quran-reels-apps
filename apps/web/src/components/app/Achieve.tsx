/**
 * Achievements, badges and certificates (app design 87), personal challenges (88), giving (89) and the organisation directory (91).
 * Everything is worked out from what this device keeps: no ranks, no other people, no invented numbers.
 */
import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Award, BookOpen, BookOpenCheck, Building2, CalendarCheck, CalendarDays, Check, ExternalLink, Flame, GraduationCap, HandHeart, Headphones, Landmark, Medal,
  Moon, Plus, ScrollText, Search, Sparkles, Star, Sun, Trophy, type LucideIcon,
} from 'lucide-react';
import { dayKey, size, useActivity, useHifz, useStats } from './activity.ts';
import { QUARTERS, useSurahs } from './Explorer.tsx';
import { prayedAll, useWorship } from './prayer.ts';
import { Bar, CARD, FIELD, GOLD, GOLD_CARD, Header, Heading, Hero, Row, Screen, SearchLink, Sheet, Tiles, useSay, type Two } from './ui.tsx';
import { useCourses } from '../learn/learn.ts';
import { useLocalState } from '../site/PageKit.tsx';
import { useSession } from '../../site/session.ts';
import { ORGS, RELIEF, type Org } from '../ummah/UmmahHome.tsx';
import type { Done } from '../quiz/quiz.ts';
import medal from '../../assets/app/medal-star.webp';
import cup from '../../assets/app/cup.webp';
import givePlant from '../../assets/app/give-plant.webp';
import globe from '../../assets/app/globe.webp';

const P = 'text-[16px] leading-relaxed text-[#E3ECE9]';
type AdhkarLog = Record<string, Record<string, number[]>>;

// ---------------------------------------------------------------- achievements

export interface Achievement {
  key: string;
  icon: LucideIcon;
  title: Two;
  sub: Two;
  now: number;
  goal: number;
  color: string;
}

/** Every achievement, with how far this listener is. */
export function useAchievements(): Achievement[] {
  const surahs = useSurahs();
  const counts = useMemo(() => surahs.map((s) => s.ayahCount), [surahs]);
  const stats = useStats(counts, QUARTERS);
  const [hifz] = useHifz();
  const [courses] = useCourses();
  const [adhkar] = useLocalState<AdhkarLog>('qs.adhkar.done', {});
  const [quiz] = useLocalState<Done[]>('qs.quiz.log', []);
  const [worship] = useWorship();
  const lessons = Object.values(courses).reduce((n, c) => n + c.done.length, 0);
  const finished = Object.values(courses).filter((c) => c.of > 0 && c.done.length >= c.of).length;
  const adhkarDays = Object.values(adhkar).filter((d) => (d.morning?.length ?? 0) > 0 && (d.evening?.length ?? 0) > 0).length;
  const byHeart = counts.filter((n, i) => n > 0 && size(hifz.known[i + 1]) >= n).length;
  const salahDays = Object.values(worship).filter(prayedAll).length;
  return [
    { key: 'reader', icon: BookOpen, title: ['Quran Reader', 'قارئ القرآن'], sub: ['Read 100 ayahs', 'اقرأ 100 آية'], now: stats.ayahsRead, goal: 100, color: '#1D4ED8' },
    { key: 'juz', icon: Star, title: ['First Juz', 'أول جزء'], sub: ['Read or hear a whole juz', 'اقرأ أو استمع إلى جزء كامل'], now: stats.juzDone, goal: 1, color: '#B45309' },
    { key: 'ten-juz', icon: BookOpenCheck, title: ['Ten Juz', 'عشرة أجزاء'], sub: ['Complete 10 juz', 'أتمّ 10 أجزاء'], now: stats.juzDone, goal: 10, color: '#0E7490' },
    { key: 'khatm', icon: Award, title: ['The Whole Quran', 'القرآن كاملًا'], sub: ['Every ayah read or heard', 'كل آية قراءةً أو استماعًا'], now: stats.ayahs, goal: 6236, color: '#A16207' },
    { key: 'listener', icon: Headphones, title: ['Listener', 'مستمع'], sub: ['10 hours of recitation', '10 ساعات من التلاوة'], now: Math.floor(stats.listenSeconds / 3600), goal: 10, color: '#6D28D9' },
    { key: 'streak', icon: Flame, title: ['Seven Days in a Row', 'سبعة أيام متتالية'], sub: ['With the Quran every day', 'مع القرآن كل يوم'], now: stats.streak, goal: 7, color: '#B91C1C' },
    { key: 'hifz', icon: GraduationCap, title: ['First Surah by Heart', 'أول سورة حفظًا'], sub: ['Memorize a whole surah', 'احفظ سورة كاملة'], now: byHeart, goal: 1, color: '#047857' },
    { key: 'hadith', icon: ScrollText, title: ['Hadith Learner', 'متعلّم الحديث'], sub: ['Finish 40 hadith lessons', 'أتمّ 40 درسًا من الحديث'], now: lessons, goal: 40, color: '#9D174D' },
    { key: 'course', icon: GraduationCap, title: ['Islamic Knowledge', 'العلم الشرعي'], sub: ['Finish 5 courses', 'أتمّ 5 دورات'], now: finished, goal: 5, color: '#4338CA' },
    { key: 'adhkar', icon: Sun, title: ['Daily Adhkar', 'الأذكار اليومية'], sub: ['Morning and evening on 30 days', 'الصباح والمساء في 30 يومًا'], now: adhkarDays, goal: 30, color: '#C2410C' },
    { key: 'salah', icon: CalendarCheck, title: ['Steady in Salah', 'محافظ على الصلاة'], sub: ['All five prayers marked on 30 days', 'الصلوات الخمس معلّمة في 30 يومًا'], now: salahDays, goal: 30, color: '#15803D' },
    { key: 'quiz', icon: Trophy, title: ['Quiz Master', 'بطل المسابقات'], sub: ['Finish 10 quizzes', 'أنهِ 10 اختبارات'], now: quiz.length, goal: 10, color: '#B45309' },
  ];
}

const done = (a: Achievement) => a.now >= a.goal;

function Hex({ a, small }: { a: Achievement; small?: boolean }) {
  const { say } = useSay();
  const on = done(a);
  const Icon = a.icon;
  return (
    <span className={`flex flex-col items-center gap-1 text-center ${small ? 'text-[13px]' : 'text-[14px]'} leading-tight ${on ? 'text-white' : 'text-[#9FB3AD]'}`}>
      <span className={`relative flex items-center justify-center ${small ? 'h-[60px] w-[54px]' : 'h-[72px] w-[64px]'}`}>
        <svg viewBox="0 0 64 72" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <path d="M32 2 61 19v34L32 70 3 53V19Z" fill={on ? a.color : '#1E2B29'} stroke={on ? '#FACC15' : '#53625F'} strokeWidth="3" />
        </svg>
        <Icon className={`relative ${small ? 'h-6 w-6' : 'h-7 w-7'} ${on ? 'text-white' : 'text-[#7D8E89]'}`} aria-hidden="true" />
      </span>
      {say(a.title)}
    </span>
  );
}

/** A certificate drawn on the device and saved as a picture. */
function drawCertificate(name: string, a: Achievement, ar: boolean, say: (t: Two) => string): string {
  const c = document.createElement('canvas');
  c.width = 1600;
  c.height = 1130;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, c.height);
  bg.addColorStop(0, '#0B3B2E');
  bg.addColorStop(1, '#04140F');
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = '#E9C46A';
  g.lineWidth = 10;
  g.strokeRect(40, 40, c.width - 80, c.height - 80);
  g.lineWidth = 3;
  g.strokeRect(70, 70, c.width - 140, c.height - 140);
  g.textAlign = 'center';
  g.direction = ar ? 'rtl' : 'ltr';
  const font = (px: number, bold = false) => `${bold ? 'bold ' : ''}${px}px "Segoe UI", Tahoma, Arial, sans-serif`;
  g.fillStyle = '#E9C46A';
  g.font = font(44, true);
  g.fillText('Quran Studio', c.width / 2, 190);
  g.fillStyle = '#FFFFFF';
  g.font = font(76, true);
  g.fillText(say(['Certificate of Achievement', 'شهادة إنجاز']), c.width / 2, 330);
  g.fillStyle = '#CFE3DC';
  g.font = font(38);
  g.fillText(say(['This is to recognise', 'تُمنح هذه الشهادة إلى']), c.width / 2, 450);
  g.fillStyle = '#FACC15';
  g.font = font(84, true);
  g.fillText(name || say(['A seeker of knowledge', 'طالب علم']), c.width / 2, 580);
  g.fillStyle = '#CFE3DC';
  g.font = font(38);
  g.fillText(say(['for reaching', 'لبلوغ']), c.width / 2, 680);
  g.fillStyle = '#FFFFFF';
  g.font = font(62, true);
  g.fillText(say(a.title), c.width / 2, 780);
  g.fillStyle = '#CFE3DC';
  g.font = font(36);
  g.fillText(say(a.sub), c.width / 2, 845);
  g.font = font(32);
  g.fillText(new Date().toLocaleDateString(ar ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), c.width / 2, 960);
  g.fillStyle = '#9FB3AD';
  g.font = font(26);
  g.fillText(say(['Recorded on the learner’s own device • quranstudio.org', 'سُجّل على جهاز المتعلّم • quranstudio.org']), c.width / 2, 1015);
  return c.toDataURL('image/png');
}

export function AchievementsPage() {
  const { say, ar } = useSay();
  const { user } = useSession();
  const list = useAchievements();
  const [tab, setTab] = useState<'achievements' | 'badges' | 'certificates'>('achievements');
  const [cert, setCert] = useState<Achievement | null>(null);
  const [name, setName] = useLocalState<string>('qs.certificate.name', '');
  const earned = list.filter(done);
  const shown = name || user?.displayName || '';
  const save = () => {
    if (!cert) return;
    const a = document.createElement('a');
    a.href = drawCertificate(shown, cert, ar, say);
    a.download = `quran-studio-${cert.key}.png`;
    a.click();
  };
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['Achievements & Badges', 'الإنجازات والأوسمة'])} sub={say(['Your learning journey', 'رحلتك في التعلّم'])} right={<SearchLink />} />}>
      <Hero src={medal} />
      <Tiles
        cols={3}
        value={tab}
        onChange={setTab}
        label={say(['Sections', 'الأقسام'])}
        items={[
          ['achievements', say(['Achievements', 'الإنجازات']), Trophy],
          ['badges', say(['Badges', 'الأوسمة']), Medal],
          ['certificates', say(['Certificates', 'الشهادات']), ScrollText],
        ]}
      />
      {tab === 'achievements' && (
        <>
          <Heading right={<span className="text-[15px] text-[#E9C46A]">{say([`${earned.length} of ${list.length}`, `${earned.length} من ${list.length}`])}</span>}>{say(['My Achievements', 'إنجازاتي'])}</Heading>
          {[...list].sort((a, b) => Number(done(b)) - Number(done(a)) || b.now / b.goal - a.now / a.goal).map((a) => (
            <div key={a.key} className={`${CARD} mb-2 flex min-h-[66px] items-center gap-3.5 px-3.5 py-2.5`}>
              <a.icon className="h-8 w-8 shrink-0 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16.5px] font-semibold text-white">{say(a.title)}</span>
                <span className="block truncate text-[14px] text-[#C3D4CE]">{say(a.sub)}</span>
                {!done(a) && (
                  <span className="mt-1.5 flex items-center gap-2">
                    <span className="flex-1"><Bar share={a.now / a.goal} label={say(a.title)} /></span>
                    <bdi dir="ltr" className="text-[13px] text-[#C3D4CE]">{`${Math.min(a.now, a.goal).toLocaleString()} / ${a.goal.toLocaleString()}`}</bdi>
                  </span>
                )}
              </span>
              {done(a) && (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#16A34A]">
                  <Check className="h-5 w-5 text-white" strokeWidth={3} aria-label={say(['Earned', 'حصلت عليه'])} />
                </span>
              )}
            </div>
          ))}
        </>
      )}
      {tab === 'badges' && (
        <>
          <Heading>{say([`My Badges (${earned.length})`, `أوسمتي (${earned.length})`])}</Heading>
          <div className={`${GOLD_CARD} grid grid-cols-3 gap-x-2 gap-y-4 px-3 py-4`}>
            {list.map((a) => (
              <Hex key={a.key} a={a} />
            ))}
          </div>
          <p className="mt-3 text-[14.5px] text-[#C3D4CE]">{say(['Grey badges are still ahead of you. They are kept on this device.', 'الأوسمة الرمادية ما زالت أمامك، وتُحفظ على هذا الجهاز.'])}</p>
        </>
      )}
      {tab === 'certificates' && (
        <>
          <Heading>{say(['My Certificates', 'شهاداتي'])}</Heading>
          {earned.length === 0 ? (
            <p className={`${CARD} px-4 py-6 text-center ${P}`}>{say(['Each achievement you earn gives a certificate you can save as a picture.', 'كل إنجاز تحققه يمنحك شهادة تحفظها صورة.'])}</p>
          ) : (
            earned.map((a) => <Row key={a.key} icon={ScrollText} title={say(a.title)} sub={say(['Certificate of Achievement', 'شهادة إنجاز'])} onClick={() => setCert(a)} />)
          )}
        </>
      )}
      <Link to="/my/challenges" className={`${GOLD} mt-4`}>
        <Trophy className="h-5 w-5" aria-hidden="true" /> {say(['My Challenges', 'تحدياتي'])}
      </Link>
      {cert && (
        <Sheet title={say(cert.title)} onClose={() => setCert(null)}>
          <div className="mb-3 rounded-2xl border-4 border-double border-[#E9C46A] bg-gradient-to-b from-[#0B3B2E] to-[#04140F] px-4 py-6 text-center">
            <p className="text-[15px] font-bold text-[#E9C46A]">Quran Studio</p>
            <p className="mt-2 text-[22px] font-bold text-white">{say(['Certificate of Achievement', 'شهادة إنجاز'])}</p>
            <p className="mt-3 text-[15px] text-[#CFE3DC]">{say(['This is to recognise', 'تُمنح هذه الشهادة إلى'])}</p>
            <p className="text-[24px] font-bold text-[#FACC15]">{shown || say(['A seeker of knowledge', 'طالب علم'])}</p>
            <p className="mt-2 text-[15px] text-[#CFE3DC]">{say(['for reaching', 'لبلوغ'])}</p>
            <p className="text-[19px] font-bold text-white">{say(cert.title)}</p>
            <p className="text-[14px] text-[#CFE3DC]">{say(cert.sub)}</p>
          </div>
          <label className="mb-1 block text-[15px] text-[#C3D4CE]" htmlFor="cert-name">{say(['Name on the certificate', 'الاسم على الشهادة'])}</label>
          <input id="cert-name" value={shown} onChange={(e) => setName(e.target.value)} maxLength={40} className={FIELD} />
          <button type="button" onClick={save} className={`${GOLD} mt-3`}>
            <ScrollText className="h-5 w-5" aria-hidden="true" /> {say(['Save as picture', 'احفظها صورة'])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- challenges

interface Challenge {
  key: string;
  icon: LucideIcon;
  title: Two;
  sub: Two;
  days: number;
  goal: number;
  /** Whether this day counts. */
  counts: (day: string) => boolean;
}
type Joined = Record<string, { from: string }>;

const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return dayKey(d);
};

function useChallenges(): Challenge[] {
  const [a] = useActivity();
  const [adhkar] = useLocalState<AdhkarLog>('qs.adhkar.done', {});
  const [worship] = useWorship();
  const kahf = useMemo(() => new Set(a.sessions.filter((s) => s.s === 18 && new Date(s.at).getDay() === 5).map((s) => dayKey(new Date(s.at)))), [a.sessions]);
  return [
    { key: 'read', icon: BookOpen, title: ['Quran Reading Challenge', 'تحدي قراءة القرآن'], sub: ['Read at least 5 minutes every day', 'اقرأ 5 دقائق على الأقل كل يوم'], days: 30, goal: 30, counts: (d) => (a.days[d]?.r ?? 0) >= 300 },
    { key: 'listen', icon: Headphones, title: ['Listening Challenge', 'تحدي الاستماع'], sub: ['Listen to 15 minutes of recitation a day', 'استمع إلى 15 دقيقة من التلاوة يوميًا'], days: 30, goal: 30, counts: (d) => (a.days[d]?.l ?? 0) >= 900 },
    { key: 'adhkar', icon: Sun, title: ['Daily Adhkar Challenge', 'تحدي الأذكار اليومية'], sub: ['Morning and evening adhkar every day', 'أذكار الصباح والمساء كل يوم'], days: 30, goal: 30, counts: (d) => (adhkar[d]?.morning?.length ?? 0) > 0 && (adhkar[d]?.evening?.length ?? 0) > 0 },
    { key: 'salah', icon: CalendarCheck, title: ['Salah Challenge', 'تحدي الصلاة'], sub: ['Mark all five prayers each day', 'علّم الصلوات الخمس كل يوم'], days: 40, goal: 40, counts: (d) => prayedAll(worship[d]) },
    { key: 'kahf', icon: Moon, title: ['Al-Kahf on Friday', 'الكهف يوم الجمعة'], sub: ['Read or hear Surah Al-Kahf on 4 Fridays', 'اقرأ أو استمع إلى سورة الكهف في 4 جمعات'], days: 28, goal: 4, counts: (d) => kahf.has(d) },
    { key: 'charity', icon: HandHeart, title: ['Charity & Good Deeds', 'الصدقة وعمل الخير'], sub: ['Give charity or do a kindness on 10 days', 'تصدّق أو اعمل معروفًا في 10 أيام'], days: 30, goal: 10, counts: (d) => Boolean(worship[d]?.gave) },
  ];
}

function progressOf(c: Challenge, from: string) {
  const today = dayKey();
  let n = 0;
  for (let i = 0; i < c.days; i += 1) {
    const d = addDays(from, i);
    if (d > today) break;
    if (c.counts(d)) n += 1;
  }
  const last = addDays(from, c.days - 1);
  return { n, last, won: n >= c.goal, over: today > last };
}

export function ChallengesPage() {
  const { say, ar } = useSay();
  const list = useChallenges();
  const [joined, setJoined] = useLocalState<Joined>('qs.challenges.v1', {});
  const [tab, setTab] = useState<'all' | 'mine' | 'past'>('all');
  const [pick, setPick] = useState<Challenge | null>(null);
  const date = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString(ar ? 'ar' : 'en-GB', { day: 'numeric', month: 'short' });
  const join = (c: Challenge) => {
    setJoined((j) => ({ ...j, [c.key]: { from: dayKey() } }));
    setPick(null);
    setTab('mine');
  };
  const state = (c: Challenge) => (joined[c.key] ? progressOf(c, joined[c.key].from) : null);
  const shown = list.filter((c) => {
    const s = state(c);
    if (tab === 'all') return !s || s.won || s.over;
    if (tab === 'mine') return s && !s.won && !s.over;
    return s && (s.won || s.over);
  });
  const card = (c: Challenge) => {
    const s = state(c);
    const live = s && !s.won && !s.over;
    return (
      <button key={c.key} type="button" onClick={() => setPick(c)} className={`${CARD} mb-2 flex min-h-[78px] w-full items-center gap-3.5 px-3.5 py-3 text-start active:brightness-125`}>
        <c.icon className="h-9 w-9 shrink-0 text-[#FACC15]" strokeWidth={1.6} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-[16.5px] font-semibold leading-snug text-white">{say(c.title)}</span>
          <span className="block text-[14px] text-[#C3D4CE]">{say(c.sub)}</span>
          {s ? (
            <span className="mt-1.5 flex items-center gap-2">
              <span className="flex-1"><Bar share={s.n / c.goal} label={say(c.title)} color={s.won ? '#22C55E' : undefined} /></span>
              <bdi dir="ltr" className="text-[13px] text-[#E3ECE9]">{`${s.n} / ${c.goal}`}</bdi>
            </span>
          ) : (
            <span className="mt-1 flex items-center gap-1.5 text-[13.5px] text-[#E9C46A]">
              <CalendarDays className="h-4 w-4" aria-hidden="true" /> {say([`${c.days} days`, `${c.days} يومًا`])}
            </span>
          )}
          {s && <span className="mt-1 block text-[13px] text-[#C3D4CE]">{s.won ? say(['Completed, well done!', 'أتممته، أحسنت!']) : s.over ? say(['Time is over', 'انتهى الوقت']) : say([`Until ${date(s.last)}`, `حتى ${date(s.last)}`])}</span>}
        </span>
        {live ? null : s?.won ? <Check className="h-6 w-6 shrink-0 text-[#22C55E]" strokeWidth={3} aria-hidden="true" /> : null}
      </button>
    );
  };
  return (
    <Screen tab="profile" header={<Header logo back="/profile" title={say(['My Challenges', 'تحدياتي'])} sub={say(['Small daily steps that add up', 'خطوات يومية صغيرة تتراكم'])} right={<SearchLink />} />}>
      <Hero src={cup} />
      <Tiles
        cols={3}
        value={tab}
        onChange={setTab}
        label={say(['Challenges', 'التحديات'])}
        items={[
          ['all', say(['Challenges', 'التحديات']), Trophy],
          ['mine', say(['My Participation', 'مشاركاتي']), Sparkles],
          ['past', say(['Past Challenges', 'تحديات سابقة']), CalendarDays],
        ]}
      />
      <Heading>{tab === 'all' ? say(['Choose a Challenge', 'اختر تحديًا']) : tab === 'mine' ? say(['Under way', 'جارية']) : say(['Finished', 'منتهية'])}</Heading>
      {shown.map(card)}
      {shown.length === 0 && (
        <p className={`${CARD} px-4 py-6 text-center ${P}`}>
          {tab === 'mine' ? say(['You have not joined a challenge yet.', 'لم تنضم إلى تحدٍّ بعد.']) : say(['Nothing here yet.', 'لا شيء هنا بعد.'])}
        </p>
      )}
      <p className="mt-2 text-[14px] leading-relaxed text-[#C3D4CE]">{say(['Challenges are personal: they count what you read, hear and mark in the app, on this device.', 'التحديات شخصية: تحسب ما تقرؤه وتسمعه وتعلّمه في التطبيق على هذا الجهاز.'])}</p>
      {tab !== 'all' || shown.length > 0 ? (
        <button type="button" onClick={() => setTab('all')} className={`${GOLD} mt-3`}>
          <Plus className="h-5 w-5" aria-hidden="true" /> {say(['Join a Challenge', 'انضم إلى تحدٍّ'])}
        </button>
      ) : null}
      {pick && (
        <Sheet title={say(pick.title)} onClose={() => setPick(null)}>
          <p className={`${P} mb-2`}>{say(pick.sub)}.</p>
          <p className={`${P} mb-4`}>
            {pick.goal === pick.days
              ? say([`Keep it up on all ${pick.days} days, starting today.`, `داوم عليه ${pick.days} يومًا بدءًا من اليوم.`])
              : say([`Reach ${pick.goal} within ${pick.days} days, starting today.`, `بلغ ${pick.goal} خلال ${pick.days} يومًا بدءًا من اليوم.`])}
          </p>
          {state(pick) && !state(pick)!.won && !state(pick)!.over ? (
            <button type="button" onClick={() => { setJoined((j) => Object.fromEntries(Object.entries(j).filter(([k]) => k !== pick.key))); setPick(null); }} className="h-12 w-full rounded-full border border-white/25 text-[16px] font-semibold text-white">
              {say(['Leave this challenge', 'غادر هذا التحدي'])}
            </button>
          ) : (
            <button type="button" onClick={() => join(pick)} className={GOLD}>
              <Plus className="h-5 w-5" aria-hidden="true" /> {state(pick) ? say(['Start again', 'ابدأ من جديد']) : say(['Join this challenge', 'انضم إلى هذا التحدي'])}
            </button>
          )}
        </Sheet>
      )}
    </Screen>
  );
}

// ---------------------------------------------------------------- giving and organisations

const out = { target: '_blank', rel: 'noopener noreferrer' } as const;

function OrgCard({ o, action, tags }: { o: Org; action: Two; tags?: Two[] }) {
  const { say } = useSay();
  return (
    <a data-no-translate href={o.url} {...out} className={`${CARD} mb-2 flex min-h-[78px] items-center gap-3.5 px-3.5 py-3 active:brightness-125`}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[var(--ap-on2)] text-[18px] font-bold text-[#FACC15]">{say(o.name).slice(0, 1)}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[16.5px] font-semibold leading-snug text-white">{say(o.name)}</span>
        <span className="block text-[14px] leading-snug text-[#C3D4CE]">{say(o.about)}</span>
        {tags && (
          <span className="mt-1.5 flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <span key={t[0]} className="rounded-full border border-[#E9C46A]/60 px-2 py-0.5 text-[12.5px] text-[#F3E3B5]">{say(t)}</span>
            ))}
          </span>
        )}
      </span>
      <span className="flex shrink-0 flex-col items-center gap-0.5 text-[12px] text-[#E9C46A]">
        <ExternalLink className="h-5 w-5" aria-hidden="true" />
        {say(action)}
      </span>
    </a>
  );
}

export function GivePage() {
  const { say } = useSay();
  const [worship] = useWorship();
  const [tab, setTab] = useState<'give' | 'mine' | 'why'>('give');
  const month = dayKey().slice(0, 7);
  const thisMonth = Object.entries(worship).filter(([d, w]) => d.startsWith(month) && w.gave).length;
  const all = Object.values(worship).filter((w) => w.gave).length;
  const cite = (href: string, t: Two) => (
    <a href={href} {...out} className="text-[#E9C46A] underline underline-offset-4">
      {say(t)}
    </a>
  );
  return (
    <Screen tab="profile" header={<Header logo back="/ummah" title={say(['Charity & Donations', 'الصدقة والتبرع'])} sub={say(['Support trusted relief work', 'ادعم العمل الإغاثي الموثوق'])} right={<SearchLink />} />}>
      <Hero src={givePlant} />
      <Tiles
        cols={3}
        value={tab}
        onChange={setTab}
        label={say(['Sections', 'الأقسام'])}
        items={[
          ['give', say(['Donate', 'تبرّع']), HandHeart],
          ['mine', say(['My Giving', 'صدقاتي']), CalendarCheck],
          ['why', say(['Why Give', 'فضل الصدقة']), BookOpen],
        ]}
      />
      {tab === 'give' && (
        <>
          <Heading>{say(['Relief Organisations', 'هيئات الإغاثة'])}</Heading>
          {RELIEF.map((o) => (
            <OrgCard key={o.url} o={o} action={['Give', 'تبرّع']} />
          ))}
          <p className={`${GOLD_CARD} mt-3 flex items-center gap-3 px-4 py-3.5 text-[15px] leading-snug text-white`}>
            <HandHeart className="h-8 w-8 shrink-0 text-[#FACC15]" aria-hidden="true" />
            {say(['Quran Studio takes no money for these organisations. You give on each one’s own site, straight to them.', 'لا يأخذ Quran Studio أي مال نيابةً عن هذه الهيئات، وتتبرع في موقع كل هيئة مباشرة إليها.'])}
          </p>
        </>
      )}
      {tab === 'mine' && (
        <>
          <div className="mb-3 grid grid-cols-2 gap-2">
            {([[thisMonth, ['Days this month', 'أيام هذا الشهر']], [all, ['Days in all', 'كل الأيام']]] as [number, Two][]).map(([n, t]) => (
              <div key={t[0]} className={`${GOLD_CARD} py-4 text-center`}>
                <p className="text-[30px] font-bold text-[#FACC15]">{n}</p>
                <p className="text-[14px] text-[#C3D4CE]">{say(t)}</p>
              </div>
            ))}
          </div>
          <Row icon={CalendarCheck} title={say(['Mark today’s charity', 'علّم صدقة اليوم'])} sub={say(['In the Salah & Ibadah Tracker', 'في متابعة الصلاة والعبادة'])} to="/my/worship" />
          <Row icon={Trophy} title={say(['Charity & Good Deeds Challenge', 'تحدي الصدقة وعمل الخير'])} sub={say(['10 days of giving in a month', '10 أيام من العطاء في شهر'])} to="/my/challenges" />
          <p className="mt-2 text-[14px] text-[#C3D4CE]">{say(['Only for you: it stays on this device.', 'لك وحدك: يبقى على هذا الجهاز.'])}</p>
        </>
      )}
      {tab === 'why' && (
        <section className={`${CARD} px-4 py-4`}>
          <p className={P}>
            {say(['A good word is charity, and so is removing harm from the road, helping someone, or a smile.', 'الكلمة الطيبة صدقة، وإماطة الأذى عن الطريق صدقة، وإعانة الرجل صدقة، وتبسمك في وجه أخيك صدقة.'])}{' '}
            {cite('https://sunnah.com/bukhari:2989', ['Al-Bukhari 2989', 'البخاري 2989'])}
            {' • '}
            {cite('https://sunnah.com/tirmidhi:1956', ['at-Tirmidhi 1956', 'الترمذي 1956'])}
          </p>
        </section>
      )}
    </Screen>
  );
}

const KIND: Record<string, Two> = { relief: ['Relief', 'إغاثة'], education: ['Education', 'تعليم'], international: ['International', 'دولية'], knowledge: ['Scholarship', 'علم شرعي'], development: ['Development', 'تنمية'], zakat: ['Zakat', 'زكاة'] };
const TAGS: Record<string, string[]> = {
  'https://donate.unrwa.org/': ['relief', 'education'],
  'https://zakat.unhcr.org/': ['zakat', 'relief'],
  'https://www.qcharity.org/': ['relief', 'development'],
  'https://islamic-relief.org/': ['relief', 'development'],
  'https://www.ksrelief.org/': ['relief'],
  'https://muslimhands.org.uk/': ['relief', 'education'],
  'https://humanappeal.org.uk/': ['relief', 'development'],
  'https://www.zakat.org/': ['zakat', 'relief'],
  'https://www.oic-oci.org/': ['international'],
  'https://iifa-aifi.org/': ['knowledge', 'international'],
  'https://icesco.org/': ['education', 'international'],
  'https://themwl.org/': ['international', 'knowledge'],
  'https://www.isdb.org/': ['development', 'international'],
  'https://yaqeeninstitute.org/': ['education', 'knowledge'],
};

export function DirectoryPage() {
  const { say } = useSay();
  const [kind, setKind] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const all = [...ORGS, ...RELIEF];
  const words = q.trim().toLowerCase();
  const list = all.filter((o) => (!kind || TAGS[o.url]?.includes(kind)) && (!words || `${o.name.join(' ')} ${o.about.join(' ')}`.toLowerCase().includes(words)));
  const icons: Record<string, LucideIcon> = { relief: HandHeart, education: GraduationCap, international: Landmark, knowledge: ScrollText, development: Building2, zakat: Star };
  return (
    <Screen tab="library" header={<Header logo back="/ummah" title={say(['Islamic Organisations', 'المنظمات الإسلامية'])} sub={say(['Directory of known bodies and institutes', 'دليل الهيئات والمؤسسات المعروفة'])} right={<SearchLink />} />}>
      <Hero src={globe} />
      <label className="relative mb-3 block">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#E9C46A]" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={say(['Search organisations or services…', 'ابحث عن هيئة أو خدمة…'])} aria-label={say(['Search organisations', 'ابحث عن الهيئات'])} className={`${FIELD} rounded-full border-[color:var(--ap-on)] ps-11`} />
      </label>
      <Tiles cols={3} value={kind} onChange={(k) => setKind(kind === k ? null : k)} label={say(['Kinds', 'الأنواع'])} items={Object.entries(KIND).map(([k, t]) => [k, say(t), icons[k]] as [string, string, LucideIcon])} />
      <Heading right={<span className="text-[15px] text-[#E9C46A]">{list.length}</span>}>{kind ? say(KIND[kind]) : say(['All Organisations', 'كل الهيئات'])}</Heading>
      {list.map((o) => (
        <OrgCard key={o.url} o={o} action={['Visit', 'زيارة']} tags={(TAGS[o.url] ?? []).map((t) => KIND[t])} />
      ))}
      <Footnote>{say(['Each card opens the organisation’s own website. Quran Studio is not connected to any of them.', 'كل بطاقة تفتح موقع الهيئة نفسها، ولا ارتباط لـ Quran Studio بأي منها.'])}</Footnote>
    </Screen>
  );
}

const Footnote = ({ children }: { children: ReactNode }) => <p className="mt-2 text-[14px] leading-relaxed text-[#C3D4CE]">{children}</p>;
