/**
 * Children's Quran learning (design "Quran Studio Kids Learning Dashboard"): eight modules, the learning path, progress,
 * goals, rewards and a parents' corner. No account, no chat, no leaderboard: what a child does stays on this device.
 * Lessons, points and sound: components/kids/kids.ts. The views beside the dashboard: components/kids/Views.tsx.
 */
import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowRight, Award, BookOpen, ChartNoAxesColumn, Check, Circle, CircleCheck, Flame, Gamepad2, Gift, GraduationCap, Headphones, Lock, Medal, Pencil, Play, Star, Target, Trophy, UsersRound, type LucideIcon,
} from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../services/api.ts';
import { PageShell, Panel, TileRow, type Tile } from '../components/site/PageKit.tsx';
import { Board, GREEN } from '../components/site/Board.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import { arabicNumber } from '../components/listen/listenData.ts';
import { BIG, Card, Lesson, SoundNote, SurahCards, SurahGrid, type Kit } from '../components/kids/Lessons.tsx';
import { Games } from '../components/kids/Games.tsx';
import { Challenges, LessonList, Parents, Progress, Rewards, type PathStep } from '../components/kids/Views.tsx';
import { AYAHS, LESSONS, LEVELS, MODULES, SURAHS, moduleOf, nextLesson, useChild, useSound, useSummary, type Two } from '../components/kids/kids.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import banner from '../assets/kids-banner.webp';
import bannerRtl from '../assets/kids-banner-rtl.webp';
import hero from '../assets/kids/hero.webp';
import boy from '../assets/kids/boy.webp';
import girl from '../assets/kids/girl.webp';
import kaaba from '../assets/kids/kaaba.webp';
import alphabet from '../assets/kids/alphabet.webp';
import qaida from '../assets/kids/qaida.webp';
import reading from '../assets/kids/reading.webp';
import memorize from '../assets/kids/memorize.webp';
import tajweed from '../assets/kids/tajweed.webp';
import practice from '../assets/kids/practice.webp';
import games from '../assets/kids/games.webp';
import challenges from '../assets/kids/challenges.webp';

const KidsPhone = lazy(() => import('../components/kids/KidsPhone.tsx').then((m) => ({ default: m.KidsPhone })));

const TILES: Tile[] = [
  { key: 'learn', label: 'Learn', arabic: 'تعلّم', icon: GraduationCap },
  { key: 'practice', label: 'Practice', arabic: 'تدرّب', icon: Headphones },
  { key: 'memorize', label: 'Memorize', arabic: 'احفظ', icon: BookOpen },
  { key: 'games', label: 'Games', arabic: 'ألعاب', icon: Gamepad2 },
  { key: 'challenges', label: 'Challenges', arabic: 'تحديات', icon: Trophy },
  { key: 'progress', label: 'My Progress', arabic: 'تقدّمي', icon: ChartNoAxesColumn },
  { key: 'rewards', label: 'Rewards', arabic: 'مكافآتي', icon: Gift },
  { key: 'parents', label: 'Parents', arabic: 'الوالدان', icon: UsersRound },
];
/** The eight coloured cards: picture, name, what it is for, where it leads, colours of the lower part and of the button. */
const CARDS: { art: string; name: Two; text: Two; to: Record<string, string>; look: string; dot: string }[] = [
  { art: alphabet, name: ['Arabic Alphabet', 'الحروف العربية'], text: ['Learn the Arabic letters with correct pronunciation', 'تعلّم الحروف العربية بنطق صحيح'], to: { module: 'alphabet' }, look: 'from-[#F3E8FF] to-[#D8B4FE]', dot: 'bg-[#7C3AED]' },
  { art: qaida, name: ['Noorani Qaida', 'القاعدة النورانية'], text: ['Step by step reading with audio guidance', 'القراءة خطوة بخطوة مع الصوت'], to: { module: 'qaida' }, look: 'from-[#FFEDD5] to-[#FDBA74]', dot: 'bg-[#C2570C]' },
  { art: reading, name: ['Quran Reading', 'قراءة القرآن'], text: ['Learn to read the Quran correctly and fluently', 'اقرأ القرآن قراءة صحيحة بطلاقة'], to: { module: 'reading' }, look: 'from-[#ECFCCB] to-[#A3E635]', dot: 'bg-[#15803D]' },
  { art: memorize, name: ['Surah Memorization', 'حفظ السور'], text: ['Memorize short Surahs with repetition and audio', 'احفظ السور القصيرة بالتكرار والاستماع'], to: { view: 'memorize' }, look: 'from-[#E0F2FE] to-[#7DD3FC]', dot: 'bg-[#0369A1]' },
  { art: tajweed, name: ['Tajweed Basics', 'أساسيات التجويد'], text: ['Learn the rules of beautiful recitation', 'تعلّم أحكام التلاوة الجميلة'], to: { module: 'tajweed' }, look: 'from-[#FFE4E6] to-[#FDA4AF]', dot: 'bg-[#BE123C]' },
  { art: practice, name: ['Practice & Revision', 'التدريب والمراجعة'], text: ['Read, repeat and improve your recitation', 'اقرأ وكرّر وحسّن تلاوتك'], to: { view: 'practice' }, look: 'from-[#E0F2FE] to-[#7DD3FC]', dot: 'bg-[#0369A1]' },
  { art: games, name: ['Learning Games', 'ألعاب تعليمية'], text: ['Fun quizzes and games to test your learning', 'ألعاب ممتعة لاختبار ما تعلّمت'], to: { view: 'games' }, look: 'from-[#F3E8FF] to-[#D8B4FE]', dot: 'bg-[#7C3AED]' },
  { art: challenges, name: ['Challenges', 'التحديات'], text: ['Complete learning goals and earn rewards', 'حقّق الأهداف واكسب المكافآت'], to: { view: 'challenges' }, look: 'from-[#FFEDD5] to-[#FCD34D]', dot: 'bg-[#B45309]' },
];

export function KidsPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const digits = (n: number | string) => (ar ? String(n).replace(/\d/g, (d) => arabicNumber(Number(d))) : String(n));
  const [params, setParams] = useSearchParams();
  const asked = params.get('view') ?? 'learn';
  const view = TILES.some((t) => t.key === asked) ? asked : 'learn';
  const mod = view === 'learn' ? moduleOf(params.get('module')) : undefined;
  const lesson = mod ? Math.min(mod.count, Math.max(0, Math.floor(Number(params.get('lesson')) || 0))) : 0;
  const surah = SURAHS.find((s) => s === Number(params.get('surah'))) ?? null;

  const sound = useSound();
  const { child, set, finish, practised, know, played } = useChild();
  const sum = useSummary(child);
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  const [naming, setNaming] = useState(false);
  const mobile = useIsMobile();

  useEffect(() => setPageSeo({ title: "Children's Quran — Learn short surahs | Quran Studio", description: 'Arabic letters, Noorani Qaida, short surahs to read and memorise, tajweed basics and learning games for children. Free, with no account.', path: '/kids/quran' }), []);
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
  }, []);

  const go = (q: Record<string, string>) => {
    sound.stop();
    setParams(Object.fromEntries(Object.entries(q).filter(([k, v]) => v && !(k === 'view' && v === 'learn'))));
    const main = document.getElementById('kids-main');
    const top = main?.getBoundingClientRect().top ?? 0;
    if (top < 0 || top > window.innerHeight * 0.7) main?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const nameOf = (n: number) => (ar ? surahs[n - 1]?.nameArabic : surahs[n - 1]?.nameTransliteration) ?? digits(n);
  const kit: Kit = { say, digits, ar, sound, nameOf };
  const level = say(LEVELS[sum.level - 1][1]);
  const next = nextLesson(child);
  const nextModule = next && moduleOf(next.module)!;

  /** The path: the four modules, then memorising. */
  const path = useMemo<PathStep[]>(() => {
    const steps = [
      ...MODULES.map((m) => ({ key: m.key as string, name: m.name, have: sum.done(m.key), of: m.count })),
      { key: 'memorize', name: ['Surah Memorization', 'حفظ السور'] as Two, have: sum.surahs.length, of: SURAHS.length },
    ];
    const here = steps.findIndex((s) => s.have < s.of);
    return steps.map((s, i) => ({ ...s, done: s.have >= s.of, here: i === here, locked: Boolean(child.ordered) && here >= 0 && i > here }));
  }, [sum, child.ordered]);
  const locked = (key: string | undefined) => path.some((p) => p.key === key && p.locked);

  const goals: [Two, boolean, Record<string, string>][] = [
    [['Complete a Lesson', 'أكمل درسًا'], sum.today[0], next ? { module: next.module, lesson: String(next.lesson) } : {}],
    [['Practice Recitation', 'تدرّب على التلاوة'], sum.today[1], { view: 'practice' }],
    [[`Memorize ${child.goal} ${child.goal === 1 ? 'Ayah' : 'Ayahs'}`, child.goal === 1 ? 'احفظ آية واحدة' : `احفظ ${digits(child.goal)} آيات`], sum.today[2], { view: 'memorize' }],
    [['Play a Learning Game', 'العب لعبة تعليمية'], sum.today[3], { view: 'games' }],
  ];

  // ---------- the side columns ----------
  const left = (
    <>
      <section data-no-translate className="flex items-center gap-4 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
        <span className="relative shrink-0">
          <img src={child.girl ? girl : boy} alt="" width={84} height={84} className="h-[84px] w-[84px] rounded-full border-4 border-[#22C55E] object-cover" />
          <span className="absolute -bottom-1 -end-1 flex h-9 w-9 items-center justify-center">
            <Star className="absolute h-9 w-9 text-[#FACC15]" fill="currentColor" aria-hidden="true" />
            <span className="relative text-sm font-bold tabular-nums text-[#3B2503]">{digits(sum.level)}</span>
          </span>
        </span>
        <div className="min-w-0 flex-1">
          {naming ? (
            <input
              autoFocus value={child.name} maxLength={24} aria-label={say(['Your name', 'اسمك'])} placeholder={say(['Your name', 'اسمك'])}
              onChange={(e) => set((c) => ({ ...c, name: e.target.value }))} onBlur={() => setNaming(false)} onKeyDown={(e) => e.key === 'Enter' && setNaming(false)}
              className="h-10 w-full rounded-lg border border-[#34D399] bg-[#0B1A26] px-2 text-lg text-white outline-none"
            />
          ) : (
            <button type="button" onClick={() => setNaming(true)} title={say(['Write your name', 'اكتب اسمك'])} className="flex max-w-full items-center gap-2 text-start text-xl font-bold text-white">
              <span className="truncate">{child.name || say(['Little Learner', 'المتعلّم الصغير'])}</span> <Pencil className="h-4 w-4 shrink-0 text-[#9FB0C2]" aria-hidden="true" />
            </button>
          )}
          <p className="mt-0.5 text-[15px] font-semibold text-[#FACC15]">{say(['Level', 'المستوى'])} {digits(sum.level)} – {level}</p>
        </div>
      </section>

      <Panel title={say(['My Progress', 'تقدّمي'])} icon={ChartNoAxesColumn}>
        <button type="button" data-no-translate onClick={() => go({ view: 'progress' })} className="flex w-full items-center gap-3 text-start">
          <span role="img" aria-label={`${digits(sum.percent)}%`} className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center rounded-full" style={{ background: `conic-gradient(#22C55E ${sum.percent}%, #1E4A5F 0)` }}>
            <span className="flex h-[80px] w-[80px] flex-col items-center justify-center rounded-full bg-[#091722] text-center">
              <span className="text-2xl font-bold tabular-nums text-white">{digits(sum.percent)}%</span>
              <span className="text-[11px] leading-tight text-[#D5DCE6]">{say(['Overall Progress', 'التقدّم العام'])}</span>
            </span>
          </span>
          <span className="min-w-0 flex-1">
            {(
              [
                [CircleCheck, ['Lessons', 'الدروس'], child.lessons.length, LESSONS],
                [BookOpen, ['Surah Mem.', 'حفظ السور'], sum.surahs.length, SURAHS.length],
                [Star, ['Practice', 'التدريب'], child.practice.length, SURAHS.length],
                [Award, ['Achievements', 'الإنجازات'], sum.won, sum.badges.length],
              ] as [LucideIcon, Two, number, number][]
            ).map(([Icon, label, have, of]) => (
              <span key={label[0]} className="flex items-center gap-1.5 border-b border-white/8 py-1.5 text-[13.5px] text-[#E9EEF3] last:border-0">
                <Icon className="h-4 w-4 shrink-0 text-[#FACC15]" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{say(label)}</span>
                <span className="whitespace-nowrap tabular-nums">{digits(have)} / {digits(of)}</span>
              </span>
            ))}
          </span>
        </button>
      </Panel>

      <Panel title={say(['Today’s Goal', 'هدف اليوم'])} icon={Target} right={<span data-no-translate className="whitespace-nowrap text-[13px] text-[#D5DCE6]">{digits(sum.today.filter(Boolean).length)} {say(['of', 'من'])} {digits(4)}</span>}>
        <ul data-no-translate>
          {goals.map(([label, ok, to]) => (
            <li key={label[0]} className="border-b border-white/8 last:border-0">
              <button type="button" onClick={() => go(to)} className="flex w-full items-center gap-3 py-2 text-start text-[15px] text-[#E9EEF3] hover:text-white">
                {ok ? <CircleCheck className="h-6 w-6 shrink-0 text-[#34D399]" aria-label={say(['Done', 'تم'])} /> : <Circle className="h-6 w-6 shrink-0 text-[#9FB0C2]" aria-hidden="true" />}
                <span className="flex-1">{say(label)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Panel>

      <Panel title={say(['My Rewards', 'مكافآتي'])} icon={Gift} className="flex-1" right={<span data-no-translate className="whitespace-nowrap text-[15px] font-semibold text-[#FACC15]">{digits(sum.points)} {say(['Points', 'نقطة'])}</span>}>
        <div data-no-translate className="grid grid-cols-4 divide-x divide-white/10 text-center rtl:divide-x-reverse">
          {(
            [
              [Award, ['Badges', 'أوسمة'], 'text-[#FB923C]', sum.won],
              [Trophy, ['Certificates', 'شهادات'], 'text-[#FACC15]', path.filter((c) => c.done).length],
              [Flame, ['Days', 'أيام'], 'text-[#F87171]', sum.streak],
              [Medal, ['Level', 'المستوى'], 'text-[#C084FC]', sum.level],
            ] as [LucideIcon, Two, string, number][]
          ).map(([Icon, label, look, n]) => (
            <button key={label[0]} type="button" onClick={() => go({ view: 'rewards' })} className="flex flex-col items-center gap-0.5 px-0.5 hover:opacity-80">
              <Icon className={`h-9 w-9 ${look}`} strokeWidth={1.8} aria-hidden="true" />
              <span className="text-lg font-bold tabular-nums text-white">{digits(n)}</span>
              <span className="text-[12px] text-[#D5DCE6]">{say(label)}</span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );

  const right = (
    <>
      <Panel title={say(['My Learning Path', 'مسار تعلّمي'])} icon={Star}>
        <ol data-no-translate className="flex flex-col gap-1">
          {path.map((p, i) => (
            <li key={p.key}>
              <button type="button" disabled={p.locked} onClick={() => go(p.key === 'memorize' ? { view: 'memorize' } : { module: p.key })} className={`flex w-full items-center gap-3 rounded-xl border-2 px-2.5 py-2 text-start transition ${p.here ? 'border-[#34D399] bg-[#10B981]/15 shadow-[0_0_16px_rgba(16,185,129,0.3)]' : 'border-transparent enabled:hover:bg-white/5'}`}>
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white ${p.done || p.here ? 'bg-[#15803D]' : 'border border-white/25 bg-white/10'}`}>
                  {p.done ? <Check className="h-5 w-5" aria-hidden="true" /> : p.here ? <Play className="h-4 w-4" fill="currentColor" aria-hidden="true" /> : p.locked ? <Lock className="h-4 w-4" aria-hidden="true" /> : <span className="tabular-nums">{digits(i + 1)}</span>}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-medium text-white">{say(p.name)}</span>
                  <span className={`block text-[13.5px] ${p.done ? 'text-[#86EFAC]' : p.here ? 'text-[#FDE047]' : 'text-[#B6C2CF]'}`}>
                    {p.done ? say(['Completed', 'مكتمل']) : p.locked ? say(['Locked', 'مقفل']) : p.have || p.here ? `${say(['In Progress', 'قيد التعلّم'])} (${digits(p.have)} ${say(['of', 'من'])} ${digits(p.of)})` : say(['Not started yet', 'لم يبدأ بعد'])}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ol>
      </Panel>
      <Panel title={say(['Featured for Kids', 'مختارات للأطفال'])} icon={Star}>
        <button type="button" data-no-translate onClick={() => go({ view: 'practice' })} className="flex w-full items-center gap-3.5 text-start">
          <img src={kaaba} alt="" loading="lazy" className="h-[82px] w-[118px] shrink-0 rounded-xl border border-white/25 object-cover" />
          <span className="flex-1 text-[17px] font-semibold leading-snug text-white">{say(['Short Surahs for Kids', 'السور القصيرة للأطفال'])}</span>
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${GREEN}`}><Play className="h-4 w-4" fill="currentColor" aria-hidden="true" /></span>
        </button>
      </Panel>
      <section data-no-translate className="flex flex-col justify-center rounded-2xl border border-[#2DD4BF]/50 bg-gradient-to-b from-[#115E66] to-[#0B3B46] p-5 text-center md:col-span-2">
        <h2 className="flex items-center justify-center gap-2.5 text-lg font-bold text-white"><UsersRound className="h-7 w-7 text-[#5EEAD4]" aria-hidden="true" /> {say(['For Parents / Guardians', 'للوالدين وأولياء الأمور'])}</h2>
        <p className="mt-2 text-[15px] leading-relaxed text-[#E6FFFB]">{say(['Track your child’s learning, set goals and manage a safe learning experience.', 'تابع تعلّم طفلك، وحدّد الأهداف، ووفّر له تجربة تعلّم آمنة.'])}</p>
        <button type="button" onClick={() => go({ view: 'parents' })} className="mt-4 flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-b from-[#CFFAFE] to-[#67E8F9] px-3 py-3 text-base font-bold text-[#083344] hover:brightness-110">
          {say(['Go to Parent Dashboard', 'إلى لوحة الوالدين'])} <ArrowRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </section>
    </>
  );

  // ---------- the middle ----------
  const home = (
    <>
      <section data-no-translate className="relative flex flex-col overflow-hidden rounded-2xl border border-[#E0B44C]/60 bg-gradient-to-b from-[#171A36] to-[#2A2138] sm:min-h-[250px] sm:justify-center">
        <img src={hero} alt="" aria-hidden="true" className="order-2 h-[165px] w-full object-cover object-right [mask-image:linear-gradient(to_bottom,transparent,#000_22%)] rtl:-scale-x-100 sm:absolute sm:bottom-0 sm:end-0 sm:h-auto 2xl:h-full 2xl:[mask-image:none]" />
        <div className="relative px-5 pt-5 sm:max-w-[46%] sm:pb-5 sm:pe-0 xl:ps-5 2xl:max-w-[48%] 2xl:ps-8">
          <h2 className={`font-extrabold leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.6)] ${ar ? 'text-[28px] 2xl:text-[32px]' : 'text-[25px] italic xl:text-[22px] 2xl:text-[28px]'}`}>
            {say(['Let’s Learn the', 'هيّا نتعلّم'])} <span className="block text-[1.18em] text-[#FDE047]">{say(['Quran Together!', 'القرآن معًا!'])}</span>
          </h2>
          <button type="button" onClick={() => go(next ? { module: next.module, lesson: String(next.lesson) } : { view: 'practice' })} className={`mt-4 flex max-w-full items-center gap-3 rounded-full border-2 py-2 pe-5 ps-2 text-start ${GREEN}`}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-white"><Play className="h-5 w-5" fill="currentColor" aria-hidden="true" /></span>
            <span className="leading-tight">
              <span className="block text-[17px] font-bold">{child.lessons.length ? say(['Continue Learning', 'تابع التعلّم']) : say(['Start Learning', 'ابدأ التعلّم'])}</span>
              <span className="block text-[14px]">{next && nextModule ? `${say(nextModule.name)} – ${say(['Lesson', 'الدرس'])} ${digits(next.lesson)}` : say(['Practice & Revision', 'التدريب والمراجعة'])}</span>
            </span>
          </button>
        </div>
      </section>
      <Panel title={say(['Learning Modules', 'وحدات التعلّم'])} icon={BookOpen} className="flex flex-1 flex-col">
        <ul data-no-translate className="grid flex-1 auto-rows-fr grid-cols-2 gap-3 md:grid-cols-4">
          {CARDS.map((c) => {
            const off = locked(c.to.module ?? c.to.view);
            return (
              <li key={c.name[0]}>
                <button type="button" disabled={off} onClick={() => go(c.to)} className={`flex h-full w-full flex-col overflow-hidden rounded-2xl border-2 border-white/70 bg-gradient-to-b text-start shadow-[0_8px_22px_rgba(0,0,0,0.4)] transition enabled:hover:-translate-y-1 disabled:opacity-60 ${c.look}`}>
                  <img src={c.art} alt="" width={376} height={164} className="aspect-[2.3] w-full object-cover" />
                  <span className="relative block w-full flex-1 px-3 pb-3 pt-2.5">
                    <span className={`absolute end-2 top-1.5 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white text-white xl:hidden 2xl:flex ${c.dot}`}>{off ? <Lock className="h-4 w-4" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" fill="currentColor" aria-hidden="true" />}</span>
                    <span className="block pe-8 text-[16px] font-bold leading-tight text-[#14121F] xl:pe-0 xl:text-[15px] 2xl:pe-8 2xl:text-[16px]">{say(c.name)}</span>
                    <span className="mt-1.5 block text-[14px] leading-snug text-[#2B2838] 2xl:text-[15px]">{say(c.text)}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );

  const back = () => go({});
  const backLabel = say(['Back to Learn', 'العودة إلى التعلّم']);
  let middle: ReactNode = home;
  if (mod && !locked(mod.key)) {
    const open = (i: number) => go({ module: mod.key, lesson: i > 0 && i <= mod.count ? String(i) : '' });
    const shut = (i: number) => Boolean(child.ordered) && i > 1 && !child.lessons.includes(`${mod.key}-${i}`) && !child.lessons.includes(`${mod.key}-${i - 1}`);
    middle =
      lesson && !shut(lesson) ? (
        <Lesson
          kit={kit} module={mod.key} name={say(mod.name)} count={mod.count} lesson={lesson} child={child} know={know} back={() => open(0)} onOpen={open}
          onDone={() => {
            if (child.lessons.includes(`${mod.key}-${lesson}`)) return open(lesson + 1);
            sound.stop();
            finish(mod.key, lesson);
          }}
        />
      ) : (
        <LessonList kit={kit} mod={mod} child={child} have={sum.done(mod.key)} shut={shut} onOpen={open} back={back} backLabel={backLabel} />
      );
  } else if (view === 'practice' || (view === 'memorize' && !locked('memorize'))) {
    const practising = view === 'practice';
    middle = surah ? (
      <Card title={nameOf(surah)} sub={practising ? say(['Listen to each ayah, then say it yourself', 'استمع إلى كل آية ثم ردّدها بنفسك']) : `${digits(sum.known(surah))} ${say(['of', 'من'])} ${digits(AYAHS[surah])} ${say(['ayahs memorised', 'آيات محفوظة'])}`} back={() => go({ view })} backLabel={say(['All surahs', 'كل السور'])}>
        <SurahCards key={`${view}-${surah}`} kit={kit} surah={surah} mode={practising ? 'practice' : 'memorize'} child={child} know={know} />
        <SoundNote kit={kit} />
        {practising && (
          <div className="mt-auto flex justify-end pt-5">
            <button
              type="button" className={BIG}
              onClick={() => {
                practised(surah);
                go({ view });
              }}
            >
              <Star className="h-5 w-5" fill="currentColor" aria-hidden="true" /> {say(['I practised this surah!', 'تدرّبت على هذه السورة!'])}
            </button>
          </div>
        )}
      </Card>
    ) : (
      <Card title={practising ? say(['Practice & Revision', 'التدريب والمراجعة']) : say(['Surah Memorization', 'حفظ السور'])} sub={practising ? say(['Choose a surah, listen and repeat', 'اختر سورة واستمع وردّد']) : say(['Choose a surah to learn by heart', 'اختر سورة لتحفظها'])} back={back} backLabel={backLabel}>
        <SurahGrid kit={kit} child={child} mode={practising ? 'practice' : 'memorize'} onPick={(s) => go({ view, surah: String(s) })} />
      </Card>
    );
  } else if (view === 'games') middle = <Games kit={kit} game={params.get('game')} best={child.games} onOpen={(g) => go({ view: 'games', game: g ?? '' })} onEnd={played} />;
  else if (view === 'challenges') middle = <Challenges kit={kit} sum={sum} back={back} backLabel={backLabel} />;
  else if (view === 'progress') middle = <Progress kit={kit} sum={sum} child={child} path={path} back={back} backLabel={backLabel} />;
  else if (view === 'rewards') middle = <Rewards kit={kit} sum={sum} child={child} path={path} back={back} backLabel={backLabel} />;
  else if (view === 'parents') middle = <Parents kit={kit} sum={sum} child={child} set={set} back={back} backLabel={backLabel} />;

  if (mobile)
    return (
      <Suspense fallback={null}>
        <KidsPhone kit={kit} child={child} set={set} sum={sum} path={path} view={view} module={mod && !locked(mod.key) ? mod.key : null} lesson={lesson} surah={surah} middle={middle} go={go} played={played} />
      </Suspense>
    );
  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner
        crumb={say(['Children’s Quran Learning', 'القرآن للأطفال'])} art={[banner, bannerRtl]} en={['Children’s Quran', 'Learning']} ar={['القرآن', 'للأطفال']}
        subtitle={say(['A fun and safe way for children to learn the Quran, Arabic and Islamic values.', 'طريقة ممتعة وآمنة ليتعلّم الأطفال القرآن والعربية والقيم الإسلامية.'])}
        badge={<p data-no-translate className="rounded-[28px] border-[3px] border-[#F6C56F] bg-[#262B78]/95 px-5 py-2 text-center font-bold leading-tight text-white shadow-[0_0_22px_rgba(246,197,111,0.45)]">{say(['Ages', 'الأعمار'])}<span className="block text-[22px] text-[#FDE047]">{digits(5)} – {digits(15)}</span></p>}
      />
      <TileRow tiles={TILES} value={view} onChange={(k) => go({ view: k })} label={say(['Children’s Quran Learning', 'القرآن للأطفال'])} wide />
      <Board
        flow left={left} right={right}
        foot={
          <p data-no-translate>
            {say(['Quran text: our verified Uthmani edition. Recitation: Mishary Rashid Alafasy,', 'نص القرآن: طبعتنا العثمانية الموثّقة. التلاوة: مشاري راشد العفاسي،'])}{' '}
            <a href="https://mp3quran.net" target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">MP3Quran.net</a>.{' '}
            {say(['These lessons help at home; a teacher’s ear is still the best way to learn recitation.', 'هذه الدروس عون في البيت، ويبقى التلقّي عن معلّم أفضل طريق لتعلّم التلاوة.'])}
          </p>
        }
      >
        <div id="kids-main" className="flex flex-1 scroll-mt-24 flex-col gap-4">{middle}</div>
      </Board>
    </PageShell>
  );
}
