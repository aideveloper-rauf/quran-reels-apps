/**
 * My Profile & Preferences on a computer (design "Quran Studio Profile Dashboard"): the account, what was learnt,
 * the Quran progress, achievements, recent activity, the library and the settings, side by side.
 * Every number is counted from what this device keeps (activity.ts and the sections' own records): nothing is invented.
 */
import { useMemo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Award, Bell, BookMarked, BookOpen, Bookmark, ChartNoAxesColumn, ChevronRight, CircleCheck, CircleHelp, Download, Flame, Globe, GraduationCap, Headphones,
  Heart, History, KeyRound, LibraryBig, ListMusic, LogOut, Moon, MonitorSmartphone, NotebookPen, PencilLine, Play, Settings, ShieldCheck, SlidersHorizontal, Sparkles,
  Star, Trophy, Type, UserRound, Zap, type LucideIcon,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo.tsx';
import { PageShell, useLocalState } from '../site/PageKit.tsx';
import { SectionBanner } from '../site/SectionBanner.tsx';
import { TOTAL_AYAHS, useActivity, useNotes, usePhoto, useStats, type Session } from './activity.ts';
import { useAchievements } from './Achieve.tsx';
import { QUARTERS, useSurahs } from './Explorer.tsx';
import { useSaved } from './offline.ts';
import { useBookmarks, usePlaylists, usePrefs } from './store.ts';
import { useSay, type Two } from './ui.tsx';
import { COURSES, useCourses } from '../learn/learn.ts';
import { LESSONS as QIRAAT_LESSONS } from '../qiraat/qiraat.ts';
import { LESSONS as KIDS_LESSONS, NEW as NEW_CHILD, type Child } from '../kids/kids.ts';
import type { Done } from '../quiz/quiz.ts';
import { LANGUAGES, useLang } from '../../site/lang.ts';
import { useSession } from '../../site/session.ts';
import banner from '../../assets/profile-banner.webp';
import bannerRtl from '../../assets/profile-banner-rtl.webp';

const PANEL = 'rounded-2xl border border-[#D4AF6A]/25 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_30px_rgba(0,0,0,0.35)]';
const pct = (n: number, of: number) => (of > 0 ? Math.min(100, Math.round((n / of) * 100)) : 0);

function Title({ icon: Icon, children, more }: { icon: LucideIcon; children: ReactNode; more?: { to: string; label: string } }) {
  return (
    <div className="mb-3 flex items-center gap-2.5">
      <Icon className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
      <h2 className="min-w-0 flex-1 truncate text-[18px] font-bold text-white">{children}</h2>
      {more && (
        <Link to={more.to} className="flex shrink-0 items-center gap-1 text-[14px] text-[#E3E8EE] hover:text-[#F5D27A]">
          {more.label} <ArrowRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

function SettingRow({ icon: Icon, label, sub, value, to }: { icon: LucideIcon; label: string; sub?: string; value?: string; to: string }) {
  return (
    <Link to={to} className="flex min-h-[46px] items-center gap-3 border-b border-white/8 py-1.5 text-[15px] text-[#E9EEF3] last:border-0 hover:text-white">
      <Icon className="h-5 w-5 shrink-0 text-[#E3E8EE]" aria-hidden="true" />
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block">{label}</span>
        {sub && <span className="block text-xs text-[#9FB0C2]">{sub}</span>}
      </span>
      {value && <span className="shrink-0 text-[13.5px] text-[#C8D2DC]">{value}</span>}
      <ChevronRight className="h-4 w-4 shrink-0 text-[#9FB0C2] rtl:-scale-x-100" aria-hidden="true" />
    </Link>
  );
}

const when = (ms: number, ar: boolean) => {
  const d = new Date(ms);
  const today = new Date();
  const y = new Date(Date.now() - 864e5);
  const time = d.toLocaleTimeString(ar ? 'ar' : 'en', { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === today.toDateString()) return `${ar ? 'اليوم' : 'Today'}, ${time}`;
  if (d.toDateString() === y.toDateString()) return `${ar ? 'أمس' : 'Yesterday'}, ${time}`;
  return d.toLocaleDateString(ar ? 'ar' : 'en', { day: 'numeric', month: 'short' });
};

export function ProfileDesktop({ isAuthenticated, onPhoto, onAccount }: { isAuthenticated: boolean; onPhoto: () => void; onAccount: () => void }) {
  const { say, ar } = useSay();
  const { lang } = useLang();
  const { user, ready, logout } = useSession();
  const surahs = useSurahs();
  const counts = useMemo(() => surahs.map((s) => s.ayahCount), [surahs]);
  const stats = useStats(counts, QUARTERS);
  const [activity] = useActivity();
  const [photo] = usePhoto();
  const [notes] = useNotes();
  const [marks] = useBookmarks();
  const [lists] = usePlaylists();
  const [prefs] = usePrefs();
  const saved = useSaved();
  const achievements = useAchievements();
  const [courses] = useCourses();
  const [qiraat] = useLocalState<{ done: number[] }>('qs.qiraat.progress', { done: [] });
  const [child] = useLocalState<Child>('qs.kids.child', NEW_CHILD);
  const [quiz] = useLocalState<Done[]>('qs.quiz.log', []);
  const [hadithFavs] = useLocalState<unknown[]>('qs.hadith.favorites', []);
  const [duaFavs] = useLocalState<unknown[]>('qs.duas.favourites', []);
  const [reciterFavs] = useLocalState<string[]>('qs.reciters.fav', []);

  const name = (s: number) => surahs.find((x) => x.surahNumber === s)?.[ar ? 'nameArabic' : 'nameTransliteration'] ?? `${say(['Surah', 'سورة'])} ${s}`;
  const lessonsDone = Object.values(courses).reduce((n, c) => n + c.done.length, 0);
  const lessonsAll = COURSES.reduce((n, c) => n + c.count, 0);
  const quizRight = quiz.reduce((n, d) => n + d.right, 0);
  const quizOf = quiz.reduce((n, d) => n + d.of, 0);
  const earned = achievements.filter((a) => a.now >= a.goal);
  // Points: one for each ayah read or heard, 20 for each lesson, 10 for each right quiz answer.
  const points = stats.ayahs + lessonsDone * 20 + quizRight * 10;
  const level = Math.floor(points / 300) + 1;
  const LEVELS: Two[] = [['Beginner', 'مبتدئ'], ['Steady Learner', 'متعلّم مثابر'], ['Keen Learner', 'متعلّم مجتهد'], ['Dedicated Learner', 'متعلّم متفانٍ'], ['Devoted Student', 'طالب مخلص']];
  const levelName = say(LEVELS[Math.min(LEVELS.length - 1, Math.floor((level - 1) / 2))]);

  const sessions = [...activity.sessions].sort((a, b) => b.end - a.end);
  const lastOf = (k: Session['k']) => sessions.find((s) => s.k === k);
  const lastRead = lastOf('r');
  const lastHeard = lastOf('l');
  const range = (s: Session) => `${name(s.s)} (${s.s}:${s.from}${s.to > s.from ? `–${s.to}` : ''})`;
  const recent: { icon: LucideIcon; color: string; title: string; at: number; to: string; done?: boolean }[] = [
    ...sessions.slice(0, 4).map((s) => ({
      icon: s.k === 'r' ? BookOpen : Headphones,
      color: s.k === 'r' ? 'from-[#15803D] to-[#065F46]' : 'from-[#7C3AED] to-[#4C1D95]',
      title: `${s.k === 'r' ? say(['Read', 'قرأت']) : say(['Listened to', 'استمعت إلى'])} ${range(s)}`,
      at: s.end,
      to: s.k === 'r' ? `/quran/${s.s}?ayah=${s.from}` : `/listen/${s.s}`,
      done: s.k === 'r',
    })),
    ...quiz.slice(-2).map((d) => ({ icon: Trophy, color: 'from-[#EA580C] to-[#9A3412]', title: `${say(['Quiz', 'مسابقة'])} • ${d.right} / ${d.of}`, at: Date.parse(d.at), to: '/competitions' })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, 4);

  const overview: [LucideIcon, Two, number, string, string, string][] = [
    [BookOpen, ['Quran Reading', 'قراءة القرآن'], pct(stats.ayahsRead, TOTAL_AYAHS), 'from-[#15803D]/80 to-[#064E3B]/80 border-[#4ADE80]/60', 'bg-[#22C55E]', '/my/progress'],
    [Headphones, ['Quran Listening', 'الاستماع'], pct(stats.ayahsHeard, TOTAL_AYAHS), 'from-[#7C3AED]/80 to-[#3B0764]/80 border-[#C084FC]/60', 'bg-[#C084FC]', '/listen'],
    [GraduationCap, ["Qira'at Learning", 'تعلّم القراءات'], pct(qiraat.done.length, QIRAAT_LESSONS.length), 'from-[#0369A1]/80 to-[#0C4A6E]/80 border-[#38BDF8]/60', 'bg-[#38BDF8]', '/qiraat'],
    [LibraryBig, ['Courses', 'الدورات'], pct(lessonsDone, lessonsAll), 'from-[#A16207]/80 to-[#713F12]/80 border-[#FACC15]/60', 'bg-[#FACC15]', '/learn/courses'],
    [Sparkles, ['Kids Learning', 'تعلّم الأطفال'], pct(child.lessons.length, KIDS_LESSONS), 'from-[#BE185D]/80 to-[#831843]/80 border-[#F472B6]/60', 'bg-[#F472B6]', '/kids/quran'],
    [Trophy, ['Quizzes', 'المسابقات'], pct(quizRight, quizOf), 'from-[#B45309]/80 to-[#78350F]/80 border-[#FBBF24]/60', 'bg-[#FBBF24]', '/competitions'],
  ];

  const nav: [LucideIcon, Two, string][] = [
    [UserRound, ['My Profile', 'ملفي الشخصي'], '/profile'],
    [ChartNoAxesColumn, ['My Progress', 'تقدّمي'], '/my/progress'],
    [BookMarked, ['My Library', 'مكتبتي'], '/my/library'],
    [Bookmark, ['Bookmarks', 'العلامات'], '/my/bookmarks'],
    [ListMusic, ['Playlists', 'قوائم التشغيل'], '/my/playlists'],
    [History, ['History', 'السجل'], '/my/history'],
    [NotebookPen, ['My Notes', 'ملاحظاتي'], '/my/notes'],
    [Download, ['My Downloads', 'تنزيلاتي'], '/my/downloads'],
    [Award, ['Achievements', 'الإنجازات'], '/my/achievements'],
  ];
  const nav2: [LucideIcon, Two, string][] = [
    [Settings, ['Preferences', 'التفضيلات'], '/my/settings'],
    [Bell, ['Notifications', 'الإشعارات'], '/my/notifications'],
    [ShieldCheck, ['Privacy & Security', 'الخصوصية والأمان'], '/my/privacy'],
    [CircleHelp, ['Help & Support', 'المساعدة والدعم'], '/my/help'],
  ];
  const navLink = ([Icon, label, to]: [LucideIcon, Two, string]) => (
    <Link key={to} to={to} aria-current={to === '/profile' ? 'page' : undefined} className={`flex h-11 items-center gap-3 rounded-xl px-3 text-[15.5px] ${to === '/profile' ? 'border border-[#4ADE80]/80 bg-gradient-to-b from-[#16A34A] to-[#065F46] font-semibold text-white shadow-[0_0_18px_rgba(34,197,94,0.35)]' : 'text-[#E3E8EE] hover:bg-white/5'}`}>
      <Icon className="h-5 w-5 shrink-0" aria-hidden="true" /> {say(label)}
    </Link>
  );

  const theme = { dark: ['Dark', 'داكن'], light: ['Light', 'فاتح'], system: ['Automatic', 'تلقائي'] } as Record<string, Two>;
  const ring = 2 * Math.PI * 52;

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner crumb={say(['My Profile', 'ملفي الشخصي'])} en={['My Profile &', 'Preferences']} ar={['الملف الشخصي', 'والتفضيلات']} subtitle={say(['Manage your account, track your learning, customize your experience and keep everything in one place.', 'أدر حسابك وتابع تعلّمك وخصّص تجربتك في مكان واحد.'])} art={[banner, bannerRtl]} />
      <div className="mx-auto grid max-w-[1680px] gap-4 px-4 py-5 lg:grid-cols-[230px_1fr] 2xl:grid-cols-[240px_1fr_330px] xl:px-6">
        {/* the account's own pages */}
        <aside className={`${PANEL} h-fit space-y-1 p-3 max-lg:hidden`} aria-label={say(['My pages', 'صفحاتي'])}>
          {nav.map(navLink)}
          <hr className="my-2 border-white/10" />
          {nav2.map(navLink)}
          <hr className="my-2 border-white/10" />
          {user ? (
            <button type="button" onClick={() => void logout()} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/20 text-[15px] text-white hover:border-[#D4AF6A]/60">
              <LogOut className="h-5 w-5 rtl:-scale-x-100" aria-hidden="true" /> {say(['Sign Out', 'تسجيل الخروج'])}
            </button>
          ) : (
            <Link to="/login" state={{ from: '/profile' }} className="flex h-11 w-full items-center justify-center rounded-xl bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] text-[15px] font-bold text-[#1A1405]">
              {say(['Sign In', 'تسجيل الدخول'])}
            </Link>
          )}
        </aside>

        <main className="min-w-0 space-y-4">
          {/* who */}
          <section className={`${PANEL} flex flex-wrap items-center gap-5`}>
            <button type="button" onClick={onPhoto} aria-label={say(['Change the photo', 'غيّر الصورة'])} className="relative h-[112px] w-[112px] shrink-0">
              <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-[#EAB93C] bg-[#06261F]">{photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <BrandLogo variant="mark" className="h-[88px] w-[88px]" />}</span>
              <span className="absolute bottom-0 end-0 flex h-9 w-9 items-center justify-center rounded-full bg-[#16A34A] text-white ring-2 ring-[#0C1C28]">
                <PencilLine className="h-4 w-4" aria-hidden="true" />
              </span>
            </button>
            <div className="min-w-0 flex-1 basis-[220px]">
              <p className="flex items-center gap-2 text-[28px] font-bold leading-tight text-white">
                <bdi className="truncate">{user ? user.displayName : ready ? say(['Welcome', 'مرحبًا بك']) : '…'}</bdi>
                {user?.emailVerified && <CircleCheck className="h-6 w-6 shrink-0 fill-[#22C55E] text-[#0C1C28]" aria-label={say(['Email confirmed', 'البريد مؤكَّد'])} />}
              </p>
              <p className="text-[16px] text-[#D5DCE6]">{say(['Quran Learner', 'متعلّم القرآن'])}</p>
              <span className="mt-2 inline-flex items-center gap-2 rounded-full border border-[#C084FC]/70 bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] px-4 py-1 text-[15px] font-semibold text-white" title={say(['Points: one per ayah read or heard, 20 per lesson, 10 per right quiz answer', 'النقاط: واحدة لكل آية، و20 لكل درس، و10 لكل إجابة صحيحة'])}>
                <Star className="h-4 w-4 fill-[#FACC15] text-[#FACC15]" aria-hidden="true" /> {say([`Level ${level} – ${levelName}`, `المستوى ${level} – ${levelName}`])}
              </span>
            </div>
            <dl className="flex divide-x divide-white/10 rtl:divide-x-reverse">
              {(
                [
                  [Trophy, earned.length, ['Badges', 'الأوسمة']],
                  [Star, points.toLocaleString(ar ? 'ar-EG' : 'en'), ['Points', 'النقاط']],
                  [Flame, stats.streak, ['Day Streak', 'أيام متتالية']],
                ] as [LucideIcon, number | string, Two][]
              ).map(([Icon, n, l]) => (
                <div key={l[0]} className="flex min-w-[96px] flex-col items-center px-3 text-center">
                  <Icon className="h-7 w-7 text-[#FACC15]" aria-hidden="true" />
                  <dd className="mt-1 text-[22px] font-bold tabular-nums text-white">{n}</dd>
                  <dt className="text-[14px] text-[#D5DCE6]">{say(l)}</dt>
                </div>
              ))}
            </dl>
            {user ? (
              <button type="button" onClick={onAccount} className="flex h-11 items-center gap-2 rounded-full border border-white/40 px-5 text-[15px] font-semibold text-white hover:border-[#F5D27A]">
                <PencilLine className="h-4 w-4" aria-hidden="true" /> {say(['Edit Profile', 'تعديل الملف'])}
              </button>
            ) : (
              <Link to="/register" state={{ from: '/profile' }} className="flex h-11 items-center rounded-full border border-[#FACC15]/70 px-5 text-[15px] font-bold text-[#FFE27A]">
                {say(['Create account', 'إنشاء حساب'])}
              </Link>
            )}
          </section>

          {/* learning overview */}
          <section className={PANEL}>
            <Title icon={ChartNoAxesColumn} more={{ to: '/my/progress', label: say(['View Detailed Progress', 'التقدّم بالتفصيل']) }}>
              {say(['My Learning Overview', 'نظرة على تعلّمي'])}
            </Title>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
              {overview.map(([Icon, label, p, look, bar, to]) => (
                <Link key={label[0]} to={to} className={`flex flex-col items-center rounded-2xl border bg-gradient-to-b px-3 pb-3 pt-3 text-center text-white transition hover:brightness-110 ${look}`}>
                  <Icon className="h-7 w-7" aria-hidden="true" />
                  <span className="mt-1 text-[15px] leading-tight">{say(label)}</span>
                  <span className="text-[20px] font-bold tabular-nums">{p}%</span>
                  <span className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-black/35">
                    <span className={`block h-full rounded-full ${bar}`} style={{ width: `${p}%` }} />
                  </span>
                </Link>
              ))}
            </div>
          </section>

          <div className="grid gap-4 xl:grid-cols-2">
            {/* the Quran */}
            <section className={PANEL}>
              <Title icon={BookOpen} more={{ to: '/my/progress', label: say(['View Details', 'التفاصيل']) }}>
                {say(['My Quran Progress', 'تقدّمي في القرآن'])}
              </Title>
              <div className="flex flex-wrap items-center gap-5">
                <div className="relative h-[128px] w-[128px] shrink-0">
                  <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden="true">
                    <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="10" />
                    <circle cx="60" cy="60" r="52" fill="none" stroke="#22C55E" strokeWidth="10" strokeLinecap="round" strokeDasharray={ring} strokeDashoffset={ring * (1 - stats.percent / 100)} />
                  </svg>
                  <span className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-[26px] font-bold text-white">{stats.percent < 10 ? stats.percent.toFixed(1) : Math.round(stats.percent)}%</span>
                    <span className="text-[13px] text-[#C8D2DC]">{say(['Completed', 'مكتمل'])}</span>
                  </span>
                </div>
                <dl className="min-w-0 flex-1 space-y-2 text-[15px]">
                  {(
                    [
                      [BookOpen, ['Surahs Completed', 'السور المكتملة'], `${Math.max(stats.surahsRead, stats.surahsHeard)} / 114`],
                      [BookOpen, ['Ayahs Read', 'الآيات المقروءة'], `${stats.ayahsRead.toLocaleString(ar ? 'ar-EG' : 'en')} / ${TOTAL_AYAHS.toLocaleString(ar ? 'ar-EG' : 'en')}`],
                      [Bookmark, ['Last Read', 'آخر قراءة'], lastRead ? range(lastRead) : '—'],
                      [Play, ['Last Listened', 'آخر استماع'], lastHeard ? name(lastHeard.s) : '—'],
                    ] as [LucideIcon, Two, string][]
                  ).map(([Icon, l, v]) => (
                    <div key={l[0]} className="flex items-center gap-2.5 border-b border-white/8 pb-1.5 last:border-0">
                      <Icon className="h-4.5 w-4.5 shrink-0 text-[#C8D2DC]" aria-hidden="true" />
                      <dt className="flex-1 text-[#C8D2DC]">{say(l)}</dt>
                      <dd className="truncate text-end text-white" dir="auto">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>

            {/* achievements */}
            <section className={PANEL}>
              <Title icon={Award} more={{ to: '/my/achievements', label: say(['View All', 'عرض الكل']) }}>
                {say(['My Achievements', 'إنجازاتي'])}
              </Title>
              <ul className="grid grid-cols-5 gap-2">
                {[...earned, ...achievements.filter((a) => a.now < a.goal)].slice(0, 5).map((a) => {
                  const got = a.now >= a.goal;
                  return (
                    <li key={a.key} className="flex flex-col items-center text-center" title={say(a.sub)}>
                      <span className={`flex h-[62px] w-[62px] items-center justify-center [clip-path:polygon(50%_0,95%_25%,95%_75%,50%_100%,5%_75%,5%_25%)] ${got ? '' : 'opacity-40 grayscale'}`} style={{ background: `linear-gradient(180deg, #FDE68A, ${a.color})` }}>
                        <a.icon className="h-7 w-7 text-white drop-shadow" aria-hidden="true" />
                      </span>
                      <span className="mt-1.5 text-[13px] leading-tight text-[#E3E8EE]">{say(a.title)}</span>
                      {!got && <span className="text-[12px] tabular-nums text-[#9FB0C2]">{Math.min(a.now, a.goal)} / {a.goal}</span>}
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* recent */}
            <section className={PANEL}>
              <Title icon={History} more={{ to: '/my/history', label: say(['View History', 'السجل']) }}>
                {say(['My Recent Activity', 'نشاطي الأخير'])}
              </Title>
              {recent.length ? (
                <ul className="space-y-2">
                  {recent.map((r, i) => (
                    <li key={i}>
                      <Link to={r.to} className="flex items-center gap-3 rounded-xl px-1 py-1 hover:bg-white/5">
                        <span className={`flex h-10 w-12 shrink-0 items-center justify-center rounded-lg bg-gradient-to-b text-white ${r.color}`}>
                          <r.icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-white" dir="auto">{r.title}</span>
                          <span className="block text-[13px] text-[#9FB0C2]">{when(r.at, ar)}</span>
                        </span>
                        {r.done ? <CircleCheck className="h-6 w-6 shrink-0 fill-[#22C55E] text-[#0C1C28]" aria-hidden="true" /> : <ChevronRight className="h-5 w-5 shrink-0 text-[#C8D2DC] rtl:-scale-x-100" aria-hidden="true" />}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[15px] text-[#C8D2DC]">{say(['What you read, hear and practise will be listed here.', 'ما تقرؤه وتسمعه وتتدرّب عليه سيظهر هنا.'])}</p>
              )}
            </section>

            <div className="space-y-4">
              {/* library */}
              <section className={PANEL}>
                <Title icon={BookMarked} more={{ to: '/my/library', label: say(['View All', 'عرض الكل']) }}>
                  {say(['My Library', 'مكتبتي'])}
                </Title>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(
                    [
                      [Bookmark, ['Bookmarks', 'العلامات'], marks.length, 'from-[#15803D] to-[#065F46] border-[#4ADE80]/60', '/my/bookmarks'],
                      [Heart, ['Favorites', 'المفضلة'], hadithFavs.length + duaFavs.length + reciterFavs.length, 'from-[#BE185D] to-[#831843] border-[#F472B6]/60', '/my/library'],
                      [ListMusic, ['Playlists', 'القوائم'], lists.length, 'from-[#1D4ED8] to-[#1E3A8A] border-[#60A5FA]/60', '/my/playlists'],
                      [Download, ['Downloads', 'التنزيلات'], saved.length, 'from-[#0369A1] to-[#0C4A6E] border-[#38BDF8]/60', '/my/downloads'],
                    ] as [LucideIcon, Two, number, string, string][]
                  ).map(([Icon, l, n, look, to]) => (
                    <Link key={l[0]} to={to} className={`flex flex-col items-center rounded-xl border bg-gradient-to-b px-2 py-2.5 text-center text-white hover:brightness-110 ${look}`}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                      <span className="mt-1 text-[15px] font-semibold">{say(l)}</span>
                      <span className="text-[13px] text-white/85">{say([`${n} items`, `${n} عنصر`])}</span>
                    </Link>
                  ))}
                </div>
              </section>
              {/* quick actions */}
              <section className={PANEL}>
                <Title icon={Zap}>{say(['Quick Actions', 'إجراءات سريعة'])}</Title>
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      [PencilLine, ['Continue Reading', 'تابع القراءة'], lastRead ? name(lastRead.s) : say(['Al-Fatihah', 'الفاتحة']), lastRead ? `/quran/${lastRead.s}?ayah=${lastRead.to}` : '/quran/1', 'from-[#16A34A] to-[#065F46] border-[#4ADE80]/70'],
                      [Headphones, ['Resume Listening', 'تابع الاستماع'], lastHeard ? name(lastHeard.s) : say(['Choose a reciter', 'اختر قارئًا']), lastHeard ? `/listen/${lastHeard.s}` : '/listen', 'from-[#6D28D9] to-[#3B0764] border-[#C084FC]/70'],
                      [NotebookPen, ['My Notes', 'ملاحظاتي'], say([`${notes.length} notes`, `${notes.length} ملاحظة`]), '/my/notes', 'from-[#7C3AED] to-[#4C1D95] border-[#A78BFA]/70'],
                    ] as [LucideIcon, Two, string, string, string][]
                  ).map(([Icon, l, sub, to, look]) => (
                    <Link key={l[0]} to={to} className={`flex items-center gap-2.5 rounded-xl border bg-gradient-to-b px-3 py-2 text-white hover:brightness-110 ${look}`}>
                      <Icon className="h-6 w-6 shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 leading-tight">
                        <span className="block text-[14.5px] font-semibold">{say(l)}</span>
                        <span className="block truncate text-[13px] text-white/85" dir="auto">{sub}</span>
                      </span>
                    </Link>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </main>

        {/* settings */}
        <aside className="grid gap-4 md:grid-cols-2 lg:col-start-2 2xl:col-start-auto 2xl:block 2xl:space-y-4" aria-label={say(['Settings', 'الإعدادات'])}>
          <section className={PANEL}>
            <Title icon={Settings}>{say(['Account & Preferences', 'الحساب والتفضيلات'])}</Title>
            <SettingRow icon={Globe} label={say(['Language', 'اللغة'])} value={LANGUAGES.find((l) => l.code === lang)?.name} to="/my/languages" />
            <SettingRow icon={Moon} label={say(['Theme', 'المظهر'])} value={say(theme[user?.preferences.theme ?? 'dark'] ?? theme.dark)} to="/my/appearance" />
            <SettingRow icon={Bell} label={say(['Notifications', 'الإشعارات'])} to="/my/notifications" />
            <SettingRow icon={SlidersHorizontal} label={say(['Content Preferences', 'تفضيلات المحتوى'])} sub={say(['Translation, tafsir and reciter', 'الترجمة والتفسير والقارئ'])} to="/my/quran" />
            <SettingRow icon={Type} label={say(['Font & Arabic Text', 'الخط والنص العربي'])} value={`${say(['Size', 'الحجم'])} ${Math.round(prefs.fontScale * 100)}%`} to="/my/appearance" />
          </section>
          <section className={PANEL}>
            <Title icon={ShieldCheck}>{say(['Account Security', 'أمان الحساب'])}</Title>
            {user ? (
              <>
                <button type="button" onClick={onAccount} className="flex min-h-[46px] w-full items-center gap-3 border-b border-white/8 py-1.5 text-start text-[15px] text-[#E9EEF3] hover:text-white">
                  <KeyRound className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span className="flex-1">{say(['Account, Email & Password', 'الحساب والبريد وكلمة المرور'])}</span>
                  <ChevronRight className="h-4 w-4 text-[#9FB0C2] rtl:-scale-x-100" aria-hidden="true" />
                </button>
                <SettingRow icon={ShieldCheck} label={say(['Privacy & Data', 'الخصوصية والبيانات'])} sub={say(['Export or delete what this device keeps', 'صدّر أو احذف ما يحفظه هذا الجهاز'])} to="/my/privacy" />
              </>
            ) : (
              <p className="text-[15px] text-[#C8D2DC]">{say(['Sign in to manage your account.', 'سجّل الدخول لإدارة حسابك.'])}</p>
            )}
          </section>
          <section className="rounded-2xl border border-[#60A5FA]/50 md:col-span-2 2xl:col-span-1 bg-gradient-to-b from-[#1E3A8A]/70 to-[#0B1B3A]/90 p-4 text-white">
            <p className="flex items-center gap-2.5 text-[18px] font-bold">
              <MonitorSmartphone className="h-6 w-6 text-[#93C5FD]" aria-hidden="true" /> {say(['Your Data on Other Devices', 'بياناتك على أجهزة أخرى'])}
            </p>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-[#DBEAFE]">
              {say(['Progress, bookmarks and playlists are kept on this device. Save a backup file and open it on your phone or another computer.', 'يُحفظ التقدّم والعلامات والقوائم على هذا الجهاز. احفظ نسخة احتياطية وافتحها على هاتفك أو حاسوب آخر.'])}
            </p>
            <Link to="/my/settings" className="mt-3 inline-flex h-10 items-center gap-2 rounded-full border border-[#93C5FD]/70 px-4 text-[14.5px] font-semibold hover:bg-white/10">
              <Download className="h-4 w-4" aria-hidden="true" /> {say(['Backup & Restore', 'النسخ الاحتياطي والاستعادة'])}
            </Link>
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
