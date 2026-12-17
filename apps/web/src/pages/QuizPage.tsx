/**
 * Islamic Quiz & Competitions (design 14). The design shows other people's scores, registrations and prizes; there are none, so
 * the challenges are the same questions for everybody (by day, week and month) and the results are the visitor's own, kept on
 * this device. A challenge counts once: the first try.
 */
import { lazy, Suspense, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, CalendarCheck, CalendarDays, CheckCircle2, CircleCheck, CircleHelp, Crown, House, Layers, List, Medal, Play as PlayIcon, Rocket, ScrollText, Shuffle, Star, Target, Trees, Trophy, type LucideIcon } from 'lucide-react';
import { Board, GREEN } from '../components/site/Board.tsx';
import { Loading, PageShell, Panel, TileRow, useLocalState } from '../components/site/PageKit.tsx';
import { SectionBanner } from '../components/site/SectionBanner.tsx';
import type { Two } from '../components/media/media.ts';
import { FACTS } from '../components/quiz/facts.ts';
import { Player, type Play } from '../components/quiz/Player.tsx';
import { CATS, LEVELS, LEVEL_STEP, QUIZZES, challenges, points, stamp, streak, type Cat, type Challenge, type Done, type Quiz } from '../components/quiz/quiz.ts';
import { useIsMobile } from '../components/mobile/MobileTabBar.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';
import art from '../assets/quiz-banner.webp';
import artRtl from '../assets/quiz-banner-rtl.webp';
import heroArt from '../assets/topics/hero-quiz.webp';
import heroArtRtl from '../assets/topics/hero-quiz-rtl.webp';
import books from '../assets/topics/books.webp';
import kaaba from '../assets/topics/kaaba.webp';
import lamps from '../assets/topics/lamps.webp';
import madinah from '../assets/topics/madinah.webp';
import moon from '../assets/topics/moon.webp';
import mosque from '../assets/topics/mosque.webp';
import mushaf from '../assets/topics/mushaf.webp';
import quran from '../assets/topics/quran.webp';
import tree from '../assets/topics/tree.webp';

const PICS: Record<Cat, string> = { quran, hadith: books, seerah: madinah, prophets: tree, worship: kaaba, stories: lamps, names: moon, mix: mosque };
const TABS: { key: string; label: Two; icon: LucideIcon }[] = [
  { key: 'overview', label: ['Overview', 'نظرة عامة'], icon: House },
  { key: 'all', label: ['All Quizzes', 'كل الاختبارات'], icon: List },
  { key: 'challenges', label: ['Challenges', 'التحديات'], icon: Trophy },
  { key: 'quran', label: ['Quran Quiz', 'اختبار القرآن'], icon: BookOpen },
  { key: 'hadith', label: ['Hadith Quiz', 'اختبار الحديث'], icon: ScrollText },
  { key: 'seerah', label: ['Seerah Quiz', 'اختبار السيرة'], icon: Trees },
  { key: 'mix', label: ['General Islamic', 'معلومات عامة'], icon: Shuffle },
  { key: 'results', label: ['My Results', 'نتائجي'], icon: Medal },
];
const FEATURED = ['which-surah', 'hadith', 'seerah', 'missing-word'];
const COUNT = 10;
const GOLD = 'text-[#FACC15]';

const QuizPhone = lazy(() => import('../components/app/Feeds.tsx').then((m) => ({ default: m.QuizPhone })));

export function QuizPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const ar = lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const mobile = useIsMobile();
  const [params, setParams] = useSearchParams();
  const [log, setLog] = useLocalState<Done[]>('qs.quiz.log', []);
  const [best, setBest] = useLocalState<Record<string, number>>('qs.quiz.best', {});
  const [tried, setTried] = useLocalState<Record<string, Done>>('qs.quiz.challenges', {});
  useEffect(
    () =>
      setPageSeo({
        title: 'Islamic Quiz & Competitions: Quran, Hadith, Seerah | Quran Studio',
        description: 'Free Islamic quizzes: name the surah, find the missing word, hadith, Seerah and the prophets. Daily, weekly and monthly challenges, with the ayah or hadith behind every answer.',
        path: '/competitions',
      }),
    [],
  );

  const quizzes = QUIZZES.filter((q) => !ar || !q.en);
  const now = useMemo(() => challenges(), []);
  const asked = params.get('play') ?? '';
  const challenge = now.find((c) => c.key === asked);
  const quiz = quizzes.find((q) => q.key === asked);
  const play = useMemo<Play | null>(
    () => (challenge ? { quiz: challenge.quiz, title: challenge.label, count: challenge.count, seed: challenge.id } : quiz ? { quiz: quiz.key, title: quiz.label, count: COUNT } : null),
    [challenge, quiz],
  );
  const tab = TABS.some((t) => t.key === params.get('t')) || CATS.some((c) => c.key === params.get('t')) || (mobile && params.get('t') === 'badges') ? params.get('t')! : 'overview';
  const go = (t: string) => setParams(t === 'overview' ? {} : { t });
  const start = (key: string) => setParams({ ...(tab === 'overview' ? {} : { t: tab }), play: key });
  const stop = () => setParams(tab === 'overview' ? {} : { t: tab });

  const done = (right: number, of: number, sec: number) => {
    const k = challenge ? challenge.key : quiz!.key;
    const d: Done = { k, right, of, sec, at: stamp() };
    // A challenge played again is practice: only the first try counts.
    if (challenge && tried[challenge.id]) return;
    if (challenge) setTried((t) => ({ ...t, [challenge.id]: d }));
    else if (right > (best[k] ?? 0)) setBest((b) => ({ ...b, [k]: right }));
    setLog((l) => [d, ...l].slice(0, 2000));
  };

  const xp = points(log);
  const level = Math.floor(xp / LEVEL_STEP) + 1;
  const asks = log.reduce((n, d) => n + d.of, 0);
  const hits = log.reduce((n, d) => n + d.right, 0);
  const days = streak(log);
  const played = new Set(log.map((d) => d.k));
  const quranKeys = quizzes.filter((q) => q.cat === 'quran').map((q) => q.key);
  const awards: { icon: LucideIcon; label: Two; how: Two; cls: string; has: boolean }[] = [
    { icon: BookOpen, label: ['Quran Explorer', 'مستكشف القرآن'], how: ['Play every Quran quiz once', 'جرّب كل اختبارات القرآن'], cls: 'from-[#1E6FA8] to-[#0C3354] border-[#7DD3FC]', has: quranKeys.every((k) => played.has(k)) },
    { icon: Star, label: ['Quiz Master', 'بطل الاختبارات'], how: ['A perfect score', 'نتيجة كاملة في اختبار'], cls: 'from-[#D97706] to-[#7C2D12] border-[#FCD34D]', has: log.some((d) => d.right === d.of) },
    { icon: Rocket, label: ['Fast Thinker', 'سريع البديهة'], how: ['8 or more right in under a minute', '8 إجابات صحيحة أو أكثر في أقل من دقيقة'], cls: 'from-[#2563EB] to-[#1E3A8A] border-[#93C5FD]', has: log.some((d) => d.right >= 8 && d.sec < 60) },
    { icon: Medal, label: ['Consistent Learner', 'متعلّم مواظب'], how: ['Play 7 days in a row', 'العب 7 أيام متتالية'], cls: 'from-[#CA8A04] to-[#713F12] border-[#FDE68A]', has: days >= 7 },
    { icon: Crown, label: ['Challenger', 'صاحب التحدي'], how: ['Finish a challenge', 'أكمل أحد التحديات'], cls: 'from-[#B45309] to-[#78350F] border-[#FDBA74]', has: Object.keys(tried).length > 0 },
  ];
  const got = awards.filter((a) => a.has).length;

  const date = (d: Date, year = false) => new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}) }).format(d);
  const span = (c: Challenge) => (+c.from === +c.to ? date(c.from, true) : `${date(c.from)} – ${date(c.to, true)}`);
  const [, weekly, monthly] = now;

  if (mobile)
    return (
      <Suspense fallback={<Loading />}>
        <QuizPhone {...{ quizzes, now, play, start, stop, done, tab, go, log, best, tried, awards, xp, days, span }} pics={PICS} count={COUNT} />
      </Suspense>
    );
  const stat = (Icon: LucideIcon, value: string | number, label: Two) => (
    <div className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.04] px-2.5 py-2.5">
      <Icon className={`h-7 w-7 shrink-0 ${GOLD}`} aria-hidden="true" />
      <div className="flex min-w-0 flex-col-reverse">
        <dt className="text-xs leading-tight text-[#C8D2DC]">{say(label)}</dt>
        <dd className="text-lg font-bold leading-tight tabular-nums text-white">{value}</dd>
      </div>
    </div>
  );
  const left = (
    <>
      <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4">
        <div className="flex items-center gap-4">
          <span className="relative shrink-0">
            <img src={mosque} alt="" className="h-20 w-20 rounded-full border-2 border-[#E9C46A] object-cover" />
            <Star className={`absolute -bottom-1 end-0 h-7 w-7 ${GOLD}`} fill="currentColor" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-semibold text-white">{say(['My Progress', 'تقدّمي'])}</h2>
            <p className="text-[#F5D27A]">{say([`Level ${level}`, `المستوى ${level}`])}</p>
            <p className="text-xs text-[#B6C2CE]">{days > 0 ? say([`${days} day${days > 1 ? 's' : ''} in a row`, `أيام متتالية: ${days}`]) : say(['Saved on this device', 'يُحفظ على هذا الجهاز'])}</p>
          </div>
        </div>
        <p dir="ltr" className="mt-2 text-end text-xs tabular-nums text-[#D5DCE6]">
          {xp} / {level * LEVEL_STEP} XP
        </p>
        <div role="progressbar" aria-label={say(['Way to the next level', 'التقدم نحو المستوى التالي'])} aria-valuemin={0} aria-valuemax={LEVEL_STEP} aria-valuenow={xp % LEVEL_STEP} className="mt-1 h-3 overflow-hidden rounded-full border border-white/20 bg-white/10">
          <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width]" style={{ width: `${((xp % LEVEL_STEP) / LEVEL_STEP) * 100}%` }} />
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-2.5">
          {stat(Trophy, Object.keys(tried).length, ['Challenges', 'تحديات'])}
          {stat(CircleCheck, log.length, ['Quizzes taken', 'اختبارات'])}
          {stat(Target, asks ? `${Math.round((hits / asks) * 100)}%` : '–', ['Overall score', 'النتيجة العامة'])}
          {stat(Award, `${got}/${awards.length}`, ['Achievements', 'إنجازات'])}
        </dl>
      </section>
      <Panel title={say(['Categories', 'الأقسام'])} icon={Layers} className="flex-1">
        <ul>
          {[{ key: 'all', label: ['All Categories', 'كل الأقسام'] as Two, icon: House }, ...CATS].map((c) => {
            const n = c.key === 'all' ? quizzes.length : quizzes.filter((q) => q.cat === c.key).length;
            if (!n) return null;
            const on = tab === c.key;
            return (
              <li key={c.key} className="border-b border-white/8 last:border-0">
                <button type="button" aria-current={on ? 'true' : undefined} onClick={() => go(c.key)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-start ${on ? 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 font-semibold text-white' : 'border-transparent text-[#E3E8EE] hover:bg-white/5'}`}>
                  <c.icon className="h-5 w-5 shrink-0" aria-hidden="true" /> <span className="min-w-0 flex-1 truncate">{say(c.label)}</span>
                  <span className="rounded-full bg-white/10 px-2 text-sm tabular-nums">{n}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>
    </>
  );

  const bestList = quizzes
    .filter((q) => best[q.key])
    .sort((a, b) => best[b.key] - best[a.key])
    .slice(0, 3);
  const viewAll = (t: string) => (
    <button type="button" onClick={() => go(t)} className="inline-flex items-center gap-1 text-sm text-[#E3E8EE] hover:text-[#F5D27A]">
      {say(['View All', 'عرض الكل'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </button>
  );
  const right = (
    <>
      <Panel title={say(["This Week's Challenge", 'تحدي هذا الأسبوع'])} icon={CalendarDays}>
        <div className="relative overflow-hidden rounded-xl border border-[#34D399]/50 bg-gradient-to-br from-[#0B5B4C] to-[#06302C] p-3.5">
          <h3 className="max-w-[68%] font-semibold leading-snug text-white">{say(weekly.label)}</h3>
          <ul className="mt-2 max-w-[66%] space-y-1.5 text-sm text-[#E3F5EE]">
            <li className="flex items-center gap-2">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" /> {span(weekly)}
            </li>
            <li className="flex items-center gap-2">
              <CircleHelp className="h-4 w-4 shrink-0" aria-hidden="true" /> {say([`${weekly.count} questions`, `${weekly.count} سؤالًا`])}
            </li>
          </ul>
          <img src={mushaf} alt="" className="absolute end-2 top-3 h-24 w-[88px] rounded-lg object-cover [mask-image:radial-gradient(circle,#000_55%,transparent_72%)]" />
          <button type="button" onClick={() => start('weekly')} className={`mx-auto mt-3 flex h-10 items-center gap-2 rounded-xl border px-6 font-bold ${GREEN}`}>
            {tried[weekly.id] ? say([`Done: ${tried[weekly.id].right}/${tried[weekly.id].of}`, `أُنجز: ${tried[weekly.id].right}/${tried[weekly.id].of}`]) : say(['Start Now', 'ابدأ الآن'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </Panel>
      <Panel title={say(['My Best Results', 'أفضل نتائجي'])} icon={Trophy} right={viewAll('results')}>
        {bestList.length === 0 ? (
          <p className="text-sm leading-relaxed text-[#D5DCE6]">{say(['Play a quiz and your best results will stand here. They stay on this device.', 'العب اختبارًا لتظهر هنا أفضل نتائجك. تبقى على هذا الجهاز.'])}</p>
        ) : (
          <ol>
            {bestList.map((q, i) => (
              <li key={q.key} className="flex items-center gap-3 border-b border-white/8 py-2 last:border-0">
                <Medal className={`h-7 w-7 shrink-0 ${['text-[#FACC15]', 'text-[#CBD5E1]', 'text-[#D97706]'][i]}`} aria-hidden="true" />
                <img src={PICS[q.cat]} alt="" className="h-10 w-10 shrink-0 rounded-full border border-[#D4AF6A]/60 object-cover" />
                <span className="min-w-0 flex-1 truncate text-white">{say(q.label)}</span>
                <span dir="ltr" className="font-semibold tabular-nums text-[#F5D27A]">
                  {best[q.key]}/{COUNT}
                </span>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <Panel title={say(['My Achievements', 'إنجازاتي'])} icon={Award}>
        <ul className="grid grid-cols-5 gap-1">
          {awards.map((a) => (
            <li key={a.label[0]} title={say(a.how)} className="text-center">
              <span className={`mx-auto flex h-12 w-11 items-center justify-center border-0 bg-gradient-to-b ${a.cls} [clip-path:polygon(50%_0,100%_25%,100%_75%,50%_100%,0_75%,0_25%)] ${a.has ? '' : 'opacity-35 grayscale'}`}>
                <a.icon className="h-6 w-6 text-white" aria-hidden="true" />
              </span>
              <span className={`mt-1.5 block text-[10.5px] leading-tight [overflow-wrap:anywhere] ${a.has ? 'text-white' : 'text-[#9FB0C2]'}`}>{say(a.label)}</span>
              <span className="sr-only">{a.has ? say(['earned', 'تم']) : say(a.how)}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );

  const card = (q: Quiz) => (
    <li key={q.key}>
      <button type="button" onClick={() => start(q.key)} className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-white/12 bg-[#0A1826]/90 text-start transition hover:border-[#D4AF6A]/60">
        <img src={{ 'missing-word': lamps, 'next-ayah': lamps, 'surah-number': moon, ayahs: tree }[q.key] ?? PICS[q.cat]} alt="" loading="lazy" className="aspect-[2/1] w-full object-cover" />
        <span className="flex flex-1 flex-col p-3">
          <span className="text-[17px] font-semibold leading-snug text-white group-hover:text-[#F5D27A]">{say(q.label)}</span>
          <span className="mb-2 mt-1 flex-1 text-[13px] leading-snug text-[#C8D2DC]">{say(q.text)}</span>
          <span className="flex items-center gap-1.5 text-sm text-[#D5DCE6]">
            <CircleHelp className="h-4 w-4" aria-hidden="true" /> {say([`${COUNT} Questions`, `${COUNT} أسئلة`])}
          </span>
          <span className="mt-1.5 flex items-center justify-between">
            <span className={`rounded-full border px-3 py-0.5 text-xs font-semibold text-white ${LEVELS[q.level].cls}`}>{say(LEVELS[q.level].label)}</span>
            {best[q.key] ? (
              <span dir="ltr" className="ms-auto me-2 text-sm tabular-nums text-[#F5D27A]">
                {best[q.key]}/{COUNT}
              </span>
            ) : null}
            <span className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white/80 bg-[#059669] text-white transition group-hover:scale-110">
              <PlayIcon className="h-5 w-5 rtl:-scale-x-100" fill="currentColor" aria-hidden="true" />
            </span>
          </span>
        </span>
      </button>
    </li>
  );
  const TONES = { daily: 'from-[#0B6B4E] to-[#063A2D] border-[#34D399]/50', weekly: 'from-[#0F4C81] to-[#0A2A4A] border-[#60A5FA]/50', monthly: 'from-[#5B2A86] to-[#2E1450] border-[#C084FC]/50' };
  const challengeCards = (
    <ul className="grid gap-3 md:grid-cols-3">
      {now.map((c) => {
        const t = tried[c.id];
        return (
          <li key={c.key}>
            <button type="button" onClick={() => start(c.key)} className={`group flex h-full w-full flex-col rounded-xl border bg-gradient-to-br p-3.5 text-start ${TONES[c.key]}`}>
              <span className="flex items-start gap-3">
                <Trophy className={`h-12 w-12 shrink-0 ${GOLD}`} strokeWidth={1.5} aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block font-semibold leading-snug text-white group-hover:text-[#FDE68A]">{say(c.label)}</span>
                  <span className="mt-1 block text-sm text-[#E3E8EE]">{say(c.topic)}</span>
                  <span className="block text-[13px] text-[#D5DCE6]">{span(c)}</span>
                </span>
              </span>
              <span className="mt-auto flex items-center justify-between pt-3">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-black/20 px-3.5 py-1 text-sm font-semibold text-white">
                  {t ? (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-[#6EE7B7]" aria-hidden="true" /> <span dir="ltr">{`${t.right}/${t.of}`}</span>
                    </>
                  ) : (
                    say([`${c.count} questions`, `${c.count} سؤالًا`])
                  )}
                </span>
                <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white/80 bg-[#059669] text-white transition group-hover:scale-110">
                  <PlayIcon className="h-4 w-4 rtl:-scale-x-100" fill="currentColor" aria-hidden="true" />
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
  const rule: Two = ['Everyone gets the same questions. Your first try is the one that counts; results stay on this device, and there are no prizes.', 'الأسئلة واحدة للجميع، وتُحتسب محاولتك الأولى. تبقى النتائج على هذا الجهاز، ولا توجد جوائز.'];
  const shown = tab === 'all' || tab === 'overview' ? quizzes : quizzes.filter((q) => q.cat === tab);
  const catLabel = CATS.find((c) => c.key === tab)?.label ?? (['All Quizzes', 'كل الاختبارات'] as Two);
  const nameOf = (k: string): Two => QUIZZES.find((q) => q.key === k)?.label ?? now.find((c) => c.key === k)?.label ?? [k, k];

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <SectionBanner
        crumb={say(['Islamic Quiz & Competitions', 'الاختبارات والمسابقات الإسلامية'])}
        en={['Islamic Quiz &', 'Competitions']}
        ar={['اختبارات ومسابقات', 'إسلامية']}
        subtitle={say(['Test your Islamic knowledge, improve your learning and take up a challenge.', 'اختبر معلوماتك الإسلامية وزد علمك وشارك في التحديات.'])}
        art={[art, artRtl]}
      />
      <div data-no-translate>
        <TileRow tight tiles={TABS.map((t) => ({ ...t, label: say(t.label) }))} value={tab} onChange={go} label={say(['Quiz sections', 'أقسام الاختبارات'])} />
        <Board
          flow
          left={left}
          right={right}
          foot={
            <p>
              {say([
                `Quran questions are made from the verified text of the Quran. The ${FACTS.length} other questions each name the ayah or hadith behind the answer, so you can open and read it.`,
                `أسئلة القرآن مأخوذة من النص الموثّق. أما الأسئلة الأخرى (${FACTS.length}) فيُذكر مع كل منها الآية أو الحديث الذي يستند إليه الجواب لتفتحه وتقرأه.`,
              ])}
            </p>
          }
        >
          {play ? (
            <Player play={play} onDone={done} onClose={stop} />
          ) : (
            <>
              {tab === 'overview' && (
                <section className="relative overflow-hidden rounded-2xl border border-[#D4AF6A]/40 bg-[#160E34]">
                  <img src={ar ? heroArtRtl : heroArt} alt="" aria-hidden="true" className={`absolute inset-0 h-full w-full object-cover ${ar ? 'object-left' : 'object-right'}`} />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#160E34]/90 via-[#160E34]/50 to-transparent rtl:bg-gradient-to-l sm:from-[#160E34]/80 sm:via-[#160E34]/10" />
                  <div className="relative flex min-h-[250px] flex-col items-start justify-center gap-2.5 p-5 sm:p-7">
                    <h2 className={`font-bold leading-tight text-white [text-shadow:0_2px_10px_rgba(0,0,0,0.8)] ${ar ? 'font-quran text-[30px]' : 'font-serif text-[26px] italic sm:text-[30px]'}`}>
                      <span className="block text-[0.75em]">{say(['Join the', 'شارك في'])}</span>
                      {say(['Monthly Islamic', 'التحدي الإسلامي'])}
                      <span className="block text-[#FDE047]">{say(['Quiz Challenge', 'الشهري'])}</span>
                    </h2>
                    <ul className="space-y-1 text-[15px] text-white [text-shadow:0_1px_6px_#000]">
                      {([['A new theme every month', 'موضوع جديد كل شهر'], ['The same questions for everyone', 'الأسئلة نفسها للجميع'], ['A source with every answer', 'مصدر مع كل إجابة']] as Two[]).map((x) => (
                        <li key={x[0]} className="flex items-center gap-2">
                          <CircleCheck className={`h-5 w-5 shrink-0 ${GOLD}`} aria-hidden="true" /> {say(x)}
                        </li>
                      ))}
                    </ul>
                    <button type="button" onClick={() => start('monthly')} className="mt-1 inline-flex h-11 items-center gap-2 rounded-xl border border-[#FDE68A] bg-gradient-to-b from-[#FDE047] to-[#EAB308] px-6 font-bold text-[#1A1405] hover:brightness-110">
                      {tried[monthly.id] ? say([`Done: ${tried[monthly.id].right}/${tried[monthly.id].of}`, `أُنجز: ${tried[monthly.id].right}/${tried[monthly.id].of}`]) : say(['Start the Challenge', 'ابدأ التحدي'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className={`absolute top-[8%] hidden rounded-[28px] border-2 border-[#E9C46A] bg-gradient-to-b from-[#6B21A8] to-[#3B0F66] px-5 py-3 text-center shadow-[0_6px_24px_rgba(0,0,0,0.5)] sm:block ${ar ? 'left-[38%] lg:hidden 2xl:block' : 'right-[2.5%]'}`}>
                    <span className="block text-[13px] text-white">{say(["This Month's Theme", 'موضوع هذا الشهر'])}</span>
                    <strong className="text-lg text-[#FDE047]">{say(monthly.topic)}</strong>
                  </p>
                </section>
              )}
              {tab === 'results' ? (
                <Panel title={say(['My Results', 'نتائجي'])} icon={Medal} className="flex-1">
                  {log.length === 0 && <p className="py-8 text-center text-[#D5DCE6]">{say(['No results yet. Choose a quiz to begin.', 'لا نتائج بعد. اختر اختبارًا للبدء.'])}</p>}
                  <ul>
                    {log.slice(0, 50).map((d, i) => (
                      <li key={i} className="flex items-center gap-3 border-b border-white/8 py-2.5 last:border-0">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-white">{say(nameOf(d.k))}</span>
                          <span className="text-xs text-[#B6C2CE]">{new Intl.DateTimeFormat(ar ? 'ar-u-nu-latn' : 'en', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(d.at))}</span>
                        </span>
                        <span dir="ltr" className="text-sm tabular-nums text-[#C8D2DC]">
                          {Math.floor(d.sec / 60)}:{String(d.sec % 60).padStart(2, '0')}
                        </span>
                        <strong dir="ltr" className={`min-w-[56px] text-end tabular-nums ${d.right >= d.of * 0.7 ? 'text-[#6EE7B7]' : 'text-[#F5D27A]'}`}>
                          {d.right}/{d.of}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </Panel>
              ) : (
                tab !== 'challenges' && (
                  <Panel title={tab === 'overview' ? say(['Featured Quizzes', 'اختبارات مختارة']) : say(catLabel)} icon={Star} right={tab === 'overview' ? viewAll('all') : undefined} className={tab === 'overview' ? '' : 'flex-1'}>
                    <ul className="grid grid-cols-2 gap-3 2xl:grid-cols-4">{(tab === 'overview' ? FEATURED.map((k) => quizzes.find((q) => q.key === k)!) : shown).map(card)}</ul>
                  </Panel>
                )
              )}
              {(tab === 'overview' || tab === 'challenges') && (
                <Panel title={say(['Challenges Now', 'التحديات الحالية'])} icon={CalendarCheck} right={tab === 'overview' ? viewAll('challenges') : undefined} className="flex-1">
                  {challengeCards}
                  <p className="mt-3 text-xs text-[#9FB0C2]">{say(rule)}</p>
                </Panel>
              )}
            </>
          )}
        </Board>
      </div>
    </PageShell>
  );
}
