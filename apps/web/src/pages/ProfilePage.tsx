/** User profile (app design, page 8): photo, account, what was achieved, the goal, settings and every section of the site. */
import { useMemo, useRef, useState, useEffect, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, Info, LifeBuoy, Mail, CalendarCheck, Bookmark, BookOpen, Camera, ChartNoAxesColumn, ChevronRight, Clapperboard, Download, FileText, Flame, HandHeart, GraduationCap, Headphones, ListMusic, LogOut, MessageCircle, Search, Settings, ShieldCheck, Star, Target, Trash2, Trophy, UserRound, type LucideIcon } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { AuthPanel } from '../components/AuthPanel.tsx';
import { size, useGoal, useHifz, usePhoto, useStats } from '../components/app/activity.ts';
import { QUARTERS, useSurahs } from '../components/app/Explorer.tsx';
import { useBookmarks, usePlaylists } from '../components/app/store.ts';
import { Bar, CARD, GOLD_CARD, Header, Hero, Radio, ROUND, Row, Screen, Sheet, useSay, type Two } from '../components/app/ui.tsx';
import { COURSES, useCourses } from '../components/learn/learn.ts';
import { useLocalState } from '../components/site/PageKit.tsx';
import { DAILY_SETS, useDoneLog } from './DuasPages.tsx';
import { useUnread } from '../components/community/store.ts';
import { IosInstallSheet, useInstallApp } from '../components/InstallApp.tsx';
import night from '../assets/app/night.webp';
import { FEATURES, type FeatureKey } from '../features.ts';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import { useSession } from '../site/session.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { ProfileDesktop } from '../components/app/ProfileDesktop.tsx';

const SECTIONS: FeatureKey[] = ['quran', 'listen', 'adhkar', 'duas', 'hadith', 'manzil', 'qiraat', 'talks', 'nasheeds', 'news', 'kids', 'quiz', 'ummah'];

/** The chosen picture, cut to a small square. It is not sent anywhere. */
async function smallPicture(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    canvas.getContext('2d')!.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfilePage(_: { isAuthenticated: boolean }) {
  const { say, ar } = useSay();
  const { t } = useLang();
  const { user, token, ready, logout } = useSession();
  const mobile = useIsMobile();
  const unread = useUnread();
  const app = useInstallApp();
  const surahs = useSurahs();
  const counts = useMemo(() => surahs.map((s) => s.ayahCount), [surahs]);
  const stats = useStats(counts, QUARTERS);
  const [hifz] = useHifz();
  const [goal, setGoal] = useGoal();
  const [photo, setPhoto] = usePhoto();
  const [marks] = useBookmarks();
  const [lists] = usePlaylists();
  const [sheet, setSheet] = useState<'photo' | 'account' | 'goal' | null>(null);
  const [bad, setBad] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  useEffect(() => setPageSeo({ title: 'Your profile | Quran Studio', description: 'Your account, progress, bookmarks, settings and the Quran Studio app.', path: '/profile' }), []);

  const badges: [LucideIcon, Two, boolean, string][] = [
    [BookOpen, ['Reader: 100 ayahs', 'قارئ: 100 آية'], stats.ayahsRead >= 100, '#1D4ED8'],
    [Headphones, ['Listener: 10 hours', 'مستمع: 10 ساعات'], stats.listenSeconds >= 36_000, '#6D28D9'],
    [Flame, ['7 days in a row', '7 أيام متتالية'], stats.streak >= 7, '#B91C1C'],
    [Star, ['First juz', 'أول جزء'], stats.juzDone >= 1, '#B45309'],
    [GraduationCap, ['First surah by heart', 'أول سورة حفظًا'], counts.some((n, i) => size(hifz.known[i + 1]) >= n), '#047857'],
    [Award, ['The whole Quran', 'القرآن كاملًا'], stats.ayahs >= 6236, '#A16207'],
  ];
  const [courses] = useCourses();
  const lessons = Object.values(courses).reduce((n, c) => n + c.done.length, 0);
  const finished = Object.values(courses).filter((c) => c.of > 0 && c.done.length >= c.of).length;
  const { doneToday } = useDoneLog();
  const [totals] = useLocalState<Record<string, number>>('qs.adhkar.totals', {});
  const adhkarOf = DAILY_SETS.reduce((n, c) => n + (totals[c] ?? 0), 0);
  const earned = badges.filter((b) => b[2]).length;
  const head = 'mb-2 mt-5 text-[18px] font-bold text-white';
  const num = (n: number): ReactNode => (
    <span className="flex items-center gap-2 text-[15px] tabular-nums text-[#C3D4CE]">
      {n || ''} <ChevronRight className="h-5 w-5 text-[#E3ECE9]" aria-hidden="true" />
    </span>
  );

  const sheets = (
    <>
      {sheet === 'photo' && (
        <Sheet title={say(['Profile photo', 'صورة الملف'])} onClose={() => setSheet(null)}>
          <p className="mb-3 text-[15px] leading-relaxed text-[#D5E2DE]">{say(['The photo stays on this device and is not sent to us. Without one, our logo is shown.', 'تبقى الصورة على هذا الجهاز ولا تُرسل إلينا. ومن دونها يظهر شعارنا.'])}</p>
          <Row icon={Camera} title={say(['Choose a photo', 'اختر صورة'])} right={null} onClick={() => file.current?.click()} />
          {photo && (
            <Row
              icon={Trash2}
              title={say(['Remove the photo', 'أزل الصورة'])}
              right={null}
              onClick={() => {
                setPhoto(null);
                setSheet(null);
              }}
            />
          )}
          {bad && <p role="alert" className="text-[15px] text-rose-200">{say(['This picture could not be opened.', 'تعذّر فتح هذه الصورة.'])}</p>}
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f)
                smallPicture(f)
                  .then((p) => {
                    setPhoto(p);
                    setBad(false);
                    setSheet(null);
                  })
                  .catch(() => setBad(true));
            }}
          />
        </Sheet>
      )}
      {sheet === 'account' && user && (
        <Sheet title={say(['My Account', 'حسابي'])} onClose={() => setSheet(null)}>
          <div dir={ar ? 'ltr' : undefined}>
            <AuthPanel user={user} accessToken={token} onAuthenticated={() => undefined} onLogout={() => void logout()} />
          </div>
        </Sheet>
      )}
      {sheet === 'goal' && (
        <Sheet title={say(['Complete the Quran in', 'إتمام القرآن في'])} onClose={() => setSheet(null)}>
          <div role="radiogroup" aria-label={say(['My goal', 'هدفي'])}>
            {[1, 2, 3, 6, 12].map((m) => (
              <Radio
                key={m}
                on={goal?.months === m}
                onClick={() => {
                  setGoal({ months: m, from: new Date().toISOString() });
                  setSheet(null);
                }}
              >
                {say([`${m} month${m > 1 ? 's' : ''} – about ${Math.ceil(6236 / (m * 30))} ayahs a day`, `${m} أشهر – نحو ${Math.ceil(6236 / (m * 30))} آية يوميًا`])}
              </Radio>
            ))}
            <Radio
              on={!goal}
              onClick={() => {
                setGoal(null);
                setSheet(null);
              }}
            >
              {say(['No goal', 'بلا هدف'])}
            </Radio>
          </div>
        </Sheet>
      )}
    </>
  );
  if (!mobile)
    return (
      <>
        <ProfileDesktop isAuthenticated={Boolean(user)} onPhoto={() => setSheet('photo')} onAccount={() => setSheet('account')} />
        {sheets}
      </>
    );

  return (
    <Screen
      tab="profile"
      header={
        <Header
          back="/"
          title={say(['My Profile', 'ملفي الشخصي'])}
          right={
            <Link to="/my/settings" aria-label={say(['Settings', 'الإعدادات'])} className={ROUND}>
              <Settings className="h-5 w-5" aria-hidden="true" />
            </Link>
          }
        />
      }
    >
      <Hero src={night} className="h-[168px]">
        <div className="absolute inset-0 flex items-center gap-4 bg-gradient-to-r from-black/65 to-black/10 px-4 rtl:bg-gradient-to-l">
          <button type="button" onClick={() => setSheet('photo')} aria-label={say(['Change the photo', 'غيّر الصورة'])} className="relative h-[116px] w-[116px] shrink-0">
            <span className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-[3px] border-[#EAB93C] bg-[#06261F]">{photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : <BrandLogo variant="mark" className="h-[92px] w-[92px]" />}</span>
            <span className="absolute bottom-0 end-0 flex h-9 w-9 items-center justify-center rounded-full border border-white/50 bg-[#0B1F1A] text-white">
              <Camera className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
          </button>
          <div className="min-w-0">
            <p dir="auto" className="line-clamp-2 text-start text-[21px] font-bold leading-tight text-white [text-shadow:0_1px_8px_#000]">
              {user ? user.displayName : ready ? say(['Welcome', 'مرحبًا بك']) : '…'}
            </p>
            <p className="mt-1 text-[15px] text-[#E3ECE9] [text-shadow:0_1px_6px_#000]">{user ? say(['Quran Studio Member', 'عضو في Quran Studio']) : say(['Reading and listening need no account.', 'القراءة والاستماع لا يحتاجان إلى حساب.'])}</p>
          </div>
        </div>
      </Hero>
      {ready && !user && (
        <div className="mb-3 grid grid-cols-2 gap-3">
          <Link to="/login" state={{ from: '/profile' }} className="flex h-12 items-center justify-center rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] text-[16px] font-bold text-[#1A1405]">
            {say(['Sign In', 'تسجيل الدخول'])}
          </Link>
          <Link to="/register" state={{ from: '/profile' }} className="flex h-12 items-center justify-center rounded-full border border-[#FACC15]/70 text-[16px] font-bold text-[#FFE27A]">
            {say(['Create account', 'إنشاء حساب'])}
          </Link>
        </div>
      )}
      <div className={`${GOLD_CARD} mb-2 grid grid-cols-4 divide-x divide-white/10 py-3 text-center rtl:divide-x-reverse`}>
        {(
          [
            [lessons, ['Lessons', 'دروس']],
            [finished, ['Courses', 'دورات']],
            [earned, ['Badges', 'أوسمة']],
            [`${stats.percent < 10 ? stats.percent.toFixed(1) : Math.round(stats.percent)}%`, ['Quran', 'القرآن']],
          ] as [number | string, Two][]
        ).map(([n, l]) => (
          <div key={l[0]}>
            <p className="text-[21px] font-bold text-[#FACC15]">{n}</p>
            <p className="text-[13.5px] text-[#D5E2DE]">{say(l)}</p>
          </div>
        ))}
      </div>
      <Row icon={Bell} title={say(['Activity Center', 'مركز النشاط'])} sub={say(['Updates, reminders and activity', 'التحديثات والتذكيرات والنشاط'])} right={unread > 0 ? <span className="rounded-full bg-[#EF4444] px-2 text-[14px] font-bold text-white">{unread}</span> : undefined} to="/my/activity" />
      <Row icon={CalendarCheck} title={say(['Salah & Ibadah Tracker', 'متابعة الصلاة والعبادة'])} to="/my/worship" />
      {user && <Row icon={UserRound} title={say(['My Account', 'حسابي'])} sub={<bdi>{user.email}</bdi>} onClick={() => setSheet('account')} />}
      <Row icon={ChartNoAxesColumn} title={say(['My Progress & Statistics', 'تقدمي وإحصاءاتي'])} sub={say([`${stats.ayahs} ayahs • ${stats.streak} days in a row`, `${stats.ayahs} آية • ${stats.streak} أيام متتالية`])} to="/my/stats" />

      <section className={`${GOLD_CARD} mb-2 px-4 pb-4 pt-3`}>
        <h2 className="mb-3 flex items-center gap-3.5 text-[16.5px] font-semibold text-white">
          <Trophy className="h-7 w-7 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <Link to="/my/achievements" className="flex-1 underline-offset-4 active:underline">{say(['My Achievements', 'إنجازاتي'])} <ChevronRight className="inline h-4 w-4 rtl:-scale-x-100" aria-hidden="true" /></Link>
          <span className="text-[14px] font-normal text-[#C3D4CE]">{say([`${earned} of ${badges.length} earned`, `${earned} من ${badges.length}`])}</span>
        </h2>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4">
          {badges.map(([Icon, label, on, color]) => (
            <li key={label[0]} className={`flex flex-col items-center text-center text-[13.5px] leading-tight ${on ? 'text-white' : 'text-[#9FB5AE]'}`}>
              <span className="mb-1.5 flex h-[62px] w-[56px] items-center justify-center bg-[#D4AF6A] p-[3px] [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)]" style={on ? undefined : { background: '#41564F' }}>
                <span className="flex h-full w-full items-center justify-center [clip-path:inherit]" style={{ background: on ? color : '#13241F' }}>
                  <Icon className={`h-6 w-6 ${on ? 'text-[#FDE68A]' : 'text-[#6F877F]'}`} aria-hidden="true" />
                </span>
              </span>
              {say(label)}
              <span className="sr-only">{on ? say(['earned', 'تحقق']) : say(['not yet', 'لم يتحقق بعد'])}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={`${GOLD_CARD} mb-2 space-y-3 px-4 pb-4 pt-3`}>
        <h2 className="flex items-center gap-3.5 text-[16.5px] font-semibold text-white">
          <ChartNoAxesColumn className="h-7 w-7 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" /> {say(['My Learning Progress', 'تقدّمي في التعلّم'])}
        </h2>
        {(
          [
            [['Quran Reading', 'قراءة القرآن'], stats.percent / 100],
            [['Quran by heart', 'حفظ القرآن'], Object.values(hifz.known).reduce((n, l) => n + size(l), 0) / 6236],
            [['Hadith & course lessons', 'دروس الحديث والدورات'], lessons / COURSES.reduce((n, c) => n + (courses[c.id]?.of || c.count), 0)],
            [['Today’s adhkar', 'أذكار اليوم'], adhkarOf ? Math.min(1, DAILY_SETS.reduce((n, c) => n + (doneToday[c]?.length ?? 0), 0) / adhkarOf) : 0],
          ] as [Two, number][]
        ).map(([l, share]) => (
          <div key={l[0]}>
            <p className="mb-1 flex justify-between text-[15px] text-[#E3ECE9]">
              {say(l)} <span>{share > 0 && share < 0.1 ? (share * 100).toFixed(1) : Math.round(share * 100)}%</span>
            </p>
            <Bar share={share} label={say(l)} />
          </div>
        ))}
      </section>

      <button type="button" onClick={() => setSheet('goal')} className={`${GOLD_CARD} mb-2 w-full px-4 py-3 text-start`}>
        <span className="flex items-center gap-3.5 text-[16.5px] font-semibold text-white">
          <Target className="h-7 w-7 text-[#FACC15]" strokeWidth={1.7} aria-hidden="true" />
          <span className="flex-1">{say(['My Goal', 'هدفي'])}</span>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </span>
        {goal ? (
          <span className="mt-2 block">
            <span className="mb-1.5 flex justify-between text-[15px] text-[#E3ECE9]">
              <span>{say([`Complete the Quran in ${goal.months} month${goal.months > 1 ? 's' : ''}`, `إتمام القرآن في ${goal.months} أشهر`])}</span>
              <span>{stats.percent < 10 ? stats.percent.toFixed(1) : Math.round(stats.percent)}%</span>
            </span>
            <Bar share={stats.percent / 100} label={say(['My goal', 'هدفي'])} />
          </span>
        ) : (
          <span className="mt-1 block text-[14.5px] text-[#C3D4CE]">{say(['Choose in how many months you would like to complete the Quran.', 'اختر المدة التي تود إتمام القرآن فيها.'])}</span>
        )}
      </button>

      <h2 className={head}>{say(['My things', 'ما يخصني'])}</h2>
      <Row icon={Bookmark} title={say(['Bookmarks', 'الإشارات المرجعية'])} right={num(marks.length)} to="/my/bookmarks" />
      <Row icon={ListMusic} title={say(['Playlists', 'قوائم التشغيل'])} right={num(lists.length)} to="/my/playlists" />
      <Row icon={GraduationCap} title={say(['Learning & courses', 'التعلّم والدورات'])} to="/learn" />
      <Row icon={Target} title={say(['My Quran goals', 'أهدافي مع القرآن'])} to="/my/goals" />
      <Row icon={Trophy} title={say(['My Challenges', 'تحدياتي'])} to="/my/challenges" />
      <Row icon={MessageCircle} title={say(['My questions & posts', 'أسئلتي ومشاركاتي'])} right={unread > 0 ? <span className="rounded-full bg-[#EF4444] px-2 text-[14px] font-bold text-white">{unread}</span> : undefined} to="/ummah?t=discussions&mine=1" />
      <Row icon={Clapperboard} title={say(['Creator Studio', 'استوديو المبدعين'])} to="/app/studio" />
      <Row icon={Settings} title={say(['App Settings', 'إعدادات التطبيق'])} sub={say(['Language, audio, colours, backup', 'اللغة والصوت والألوان والنسخ الاحتياطي'])} to="/my/settings" />
      {app.available && <Row icon={Download} title={say(['Install the Quran Studio app', 'ثبّت تطبيق Quran Studio'])} right={null} onClick={() => void app.install()} />}

      <h2 className={head}>{say(['All sections', 'كل الأقسام'])}</h2>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        <Link to="/search" className={`${CARD} flex min-h-[52px] items-center gap-3 px-3.5 text-[15px] text-white`}>
          <Search className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> {t('search')}
        </Link>
        {SECTIONS.map((k) => {
          const Icon = FEATURES[k].icon;
          return (
            <Link key={k} to={FEATURES[k].path} className={`${CARD} flex min-h-[52px] items-center gap-3 px-3.5 text-[15px] text-white`}>
              <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" /> <span className="truncate">{t(k)}</span>
            </Link>
          );
        })}
      </div>
      <h2 className={head}>{say(['About', 'حول'])}</h2>
      <Row icon={HandHeart} title={say(['Sadaka Now', 'تصدّق الآن'])} sub={say(['Support Quran Studio', 'ادعم Quran Studio'])} to="/sadaqah" />
      <Row icon={Info} title={say(['About Quran Studio', 'حول Quran Studio'])} to="/my/about" />
      <Row icon={LifeBuoy} title={say(['Help Centre & Support', 'مركز المساعدة والدعم'])} to="/my/help" />
      <Row icon={Mail} title={say(['Contact Us', 'تواصل معنا'])} to="/my/contact" />
      <Row icon={BookOpen} title={say(['Content sources', 'مصادر المحتوى'])} to="/content-sources" />
      <Row icon={ShieldCheck} title={say(['Privacy & Security', 'الخصوصية والأمان'])} to="/my/privacy" />
      <Row icon={FileText} title={say(['Terms of use', 'شروط الاستخدام'])} to="/terms" />
      <Row icon={FileText} title={say(['Content policy', 'سياسة المحتوى'])} to="/content-policy" />
      {user && <Row icon={LogOut} title={<span className="text-rose-200">{say(['Sign out', 'تسجيل الخروج'])}</span>} right={null} onClick={() => void logout()} />}

      {sheets}
      <IosInstallSheet open={app.iosHelp} onClose={app.closeIosHelp} />
    </Screen>
  );
}
