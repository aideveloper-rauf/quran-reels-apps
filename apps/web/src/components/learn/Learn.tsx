/** Learning screens (app design 12): the hub with its quizzes, and the places of the letters with the rules of tajweed. */
import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Award, Baby, BookHeart, BookOpen, BookOpenText, HandHeart, HeartHandshake, Landmark, Languages, MoonStar, ScrollText, Sparkles, Wind, ChevronLeft, ChevronRight, ClipboardList, GraduationCap, Headphones, Layers, ListChecks, Mic, Pause, Play, Star as StarIcon, Target, TrendingUp, Trophy, Volume2, type LucideIcon } from 'lucide-react';
import { examplesOf, LETTERS, useSound } from '../kids/kids.ts';
import { Player, type Play as QuizPlay } from '../quiz/Player.tsx';
import { points, QUIZZES, stamp, type Done } from '../quiz/quiz.ts';
import { LESSONS as QIRAAT } from '../qiraat/qiraat.ts';
import { useLocalState } from '../site/PageKit.tsx';
import { setPageSeo } from '../../seo.ts';
import academy from '../../assets/app/academy.webp';
import tajweedArt from '../../assets/app/tajweed.webp';
import mouth from '../../assets/app/mouth.webp';
import { Bar, CARD, Free, GOLD_CARD, Header, Heading, Hero, More, ON, PlayDot, Row, Screen, Tiles, useSay, type Two } from '../app/ui.tsx';
import { Courses } from './Courses.tsx';
import { courseName, COURSES, PLACES, RULES, useCourses, usePractice, type Rule } from './learn.ts';
import { ReadingPath } from './ReadingPath.tsx';
import { NoSound } from './NoSound.tsx';
import { PracticeScreen } from './Practice.tsx';
import { Stories } from './Stories.tsx';

const QUIZ: [string, LucideIcon, Two, number][] = [
  ['tajweed', ClipboardList, ['Tajweed Quiz', 'اختبار التجويد'], 10],
  ['qiraat', Mic, ['Qira’at Quiz', 'اختبار القراءات'], 10],
  ['which-surah', ListChecks, ['Ayah Recognition', 'تمييز الآيات'], 10],
  ['recitation', Trophy, ['Final Assessment', 'الاختبار النهائي'], 20],
];
type Tab = 'learn' | 'practice' | 'assessment' | 'progress';

function Hub() {
  const { say, lang } = useSay();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const asked = params.get('t') ?? '';
  const tab = (['practice', 'assessment', 'progress'].includes(asked) ? asked : 'learn') as Tab;
  const [play, setPlay] = useState<QuizPlay | null>(null);
  const [log, setLog] = useLocalState<Done[]>('qs.quiz.log', []);
  const [, setBest] = useLocalState<Record<string, number>>('qs.quiz.best', {});
  const [done] = useCourses();
  const [practice] = usePractice();
  const [qiraat] = useLocalState<{ done: number[]; lesson: number }>('qs.qiraat.progress', { done: [], lesson: 2 });
  useEffect(() => void window.scrollTo(0, 0), [play]);
  const bestOf = (k: string) => Math.max(0, ...log.filter((d) => d.k === k && d.of > 0).map((d) => Math.round((d.right / d.of) * 100)));
  if (play)
    return (
      <Screen tab="library" header={<Header logo onBack={() => setPlay(null)} title={say(play.title)} />}>
        <Player
          play={play}
          onClose={() => setPlay(null)}
          onDone={(right, of, sec) => {
            setLog((l) => [{ k: play.quiz, right, of, sec, at: stamp() }, ...l].slice(0, 2000));
            setBest((b) => ({ ...b, [play.quiz]: Math.max(b[play.quiz] ?? 0, right) }));
          }}
        />
      </Screen>
    );
  const quizzes = (
    <Tiles
      label={say(['Assessment & Quiz', 'الاختبارات'])}
      value={null}
      onChange={(k) => {
        const q = QUIZ.find((x) => x[0] === k)!;
        setPlay({ quiz: k, title: q[2], count: q[3] });
      }}
      items={QUIZ.map(([k, icon, name]): [string, string, LucideIcon, string?] => [k, say(name), icon, bestOf(k) ? `${bestOf(k)}%` : undefined])}
    />
  );
  const courses = Object.values(done);
  const going = COURSES.filter((c) => done[c.id] && done[c.id].done.length > 0 && done[c.id].done.length < (done[c.id].of || c.count));
  return (
    <Screen tab="library" header={<Header logo back="/" title={say(['Learning & Assessment', 'التعلّم والاختبار'])} sub={say(['Learn • Practice • Test • Improve', 'تعلّم • تدرّب • اختبر • تقدّم'])} />}>
      <Hero src={academy} className="h-[144px]" />
      <Tiles<Tab>
        label={say(['Sections', 'الأقسام'])}
        value={tab}
        onChange={(t) => setParams(t === 'learn' ? {} : { t }, { replace: true })}
        items={[
          ['learn', say(['Learn', 'تعلّم']), BookOpen],
          ['practice', say(['Practice', 'تدرّب']), Target],
          ['assessment', say(['Assessment', 'اختبار']), ClipboardList],
          ['progress', say(['Progress', 'تقدّمي']), TrendingUp],
        ]}
      />
      {tab === 'learn' && (
        <>
          <div className="h-1" />
          <Free />
          <Tiles
            cols={3}
            label={say(['Subjects', 'المواد'])}
            value={null}
            onChange={navigate}
            items={[
              ['/learn/reading', say(['Quran Reading', 'قراءة القرآن']), BookOpenText],
              ['/learn/courses?f=hadith', say(['Hadith', 'الحديث']), ScrollText],
              ['/learn/courses?f=seerah', say(['Seerah', 'السيرة']), Sparkles],
              ['/learn/courses?f=aqeedah', say(['Aqeedah', 'العقيدة']), MoonStar],
              ['/learn/courses?f=fiqh', say(['Fiqh', 'الفقه']), Landmark],
              ['/learn/courses?f=manners', say(['Character', 'الأخلاق']), HandHeart],
            ]}
          />
          {going.length > 0 && (
            <>
              <Heading right={<More to="/learn/courses?f=going">{say(['View all', 'عرض الكل'])}</More>}>{say(['Continue Learning', 'تابع التعلّم'])}</Heading>
              {going.slice(0, 2).map((c) => {
                const p = done[c.id].done.length / Math.max(1, done[c.id].of || c.count);
                return (
                  <Link key={c.id} to={`/learn/courses?c=${c.id}`} className={`${GOLD_CARD} mb-2 block px-4 py-3.5`}>
                    <span className="mb-2 flex justify-between gap-3 text-[16px] font-semibold text-white">
                      {courseName(c, lang)} <span className="text-[#FDE68A]">{Math.floor(p * 100)}%</span>
                    </span>
                    <Bar share={p} label={courseName(c, lang)} />
                  </Link>
                );
              })}
            </>
          )}
          <Heading>{say(['Popular Learning Paths', 'مسارات التعلّم'])}</Heading>
          <Row icon={Languages} title={say(['Arabic & Quran Reading', 'العربية وقراءة القرآن'])} sub={say(['From the first letter to the ayah', 'من الحرف الأول إلى الآية'])} to="/learn/reading" />
          <Row icon={HeartHandshake} title={say(['Family & Society', 'الأسرة والمجتمع'])} sub={say(['Courses for the home', 'دورات للبيت المسلم'])} to="/learn/courses?f=family" />
          <Row icon={Layers} title={say(['Tajweed & Pronunciation', 'التجويد والنطق'])} sub={say(['Step by step', 'خطوة بخطوة'])} to="/learn/tajweed" />
          <Row icon={Headphones} title={say(['Qira’at Learning', 'تعلّم القراءات'])} sub={say(['Understand the 10 Qira’at', 'تعرّف إلى القراءات العشر'])} to="/qiraat" />
          <Row icon={GraduationCap} title={say(['Islamic Courses', 'الدورات الإسلامية'])} sub={say(['Lessons from explained hadiths', 'دروس من أحاديث مشروحة'])} to="/learn/courses" />
          <Row icon={BookHeart} title={say(['Stories of the Quran', 'قصص القرآن'])} sub={say(['The prophets, in the words of the Quran', 'الأنبياء كما وردت أخبارهم في القرآن'])} to="/learn/stories" />
          <Row icon={Baby} title={say(['Children’s Quran Learning', 'القرآن للأطفال'])} to="/kids/quran" />
          <Heading>{say(['Assessment & Quiz', 'الاختبارات'])}</Heading>
          {quizzes}
        </>
      )}
      {tab === 'practice' && (
        <>
          <Row icon={Mic} title={say(['Pronunciation Practice', 'التدرّب على النطق'])} sub={say(['Record yourself and compare', 'سجّل تلاوتك وقارنها'])} to="/learn/practice" />
          <Row icon={Volume2} title={say(['Letters and Their Places', 'الحروف ومخارجها'])} to="/learn/tajweed?tab=makharij" />
          <Row icon={ListChecks} title={say(['Tajweed Rules with Examples', 'أحكام التجويد مع الأمثلة'])} to="/learn/tajweed?tab=rules" />
          <Row icon={BookOpen} title={say(['Memorization Test', 'اختبار الحفظ'])} to="/my/hifz?t=test" />
        </>
      )}
      {tab === 'assessment' && (
        <>
          <Heading>{say(['Recitation', 'التلاوة'])}</Heading>
          {quizzes}
          <Heading right={<More to="/competitions">{say(['View all', 'عرض الكل'])}</More>}>{say(['More Quizzes', 'اختبارات أخرى'])}</Heading>
          {QUIZZES.filter((q) => ['missing-word', 'prophets', 'seerah', 'worship'].includes(q.key)).map((q) => (
            <Row key={q.key} icon={q.icon} title={say(q.label)} sub={say(q.text)} right={<PlayDot />} onClick={() => setPlay({ quiz: q.key, title: q.label, count: 10 })} />
          ))}
        </>
      )}
      {tab === 'progress' && (
        <>
          {(
            [
              [GraduationCap, ['Course lessons done', 'دروس الدورات المكتملة'], courses.reduce((n, c) => n + c.done.length, 0), '/learn/courses?f=going'],
              [Award, ['Courses completed', 'دورات مكتملة'], courses.filter((c) => c.of > 0 && c.done.length >= c.of).length, '/learn/courses?f=done'],
              [Headphones, ['Qira’at lessons done', 'دروس القراءات المكتملة'], `${qiraat.done.filter((i) => i < QIRAAT.length).length} / ${QIRAAT.length}`, '/qiraat'],
              [Mic, ['Ayahs practised', 'آيات تدرّبت عليها'], Object.keys(practice).length, '/learn/practice'],
              [Trophy, ['Quizzes played', 'اختبارات أُجريت'], log.length, '/competitions'],
              [StarIcon, ['Quiz points', 'نقاط الاختبارات'], points(log), '/competitions'],
            ] as [LucideIcon, Two, number | string, string][]
          ).map(([icon, label, n, to]) => (
            <Row
              key={label[0]}
              icon={icon}
              title={say(label)}
              to={to}
              right={
                <bdi dir="ltr" className="text-[18px] font-bold tabular-nums text-[#FDE68A]">
                  {n}
                </bdi>
              }
            />
          ))}
          <p className="mt-2 text-[13.5px] text-[#9FB5AE]">{say(['Counted on this device only.', 'يُحسب على هذا الجهاز فقط.'])}</p>
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ makharij and tajweed ---- */

function TajweedHome() {
  const { say } = useSay();
  const navigate = useNavigate();
  const of = (k: string) => RULES.find((g) => g.key === k);
  const group = (k: string, Icon: LucideIcon) => {
    const g = of(k);
    return g && <Row key={k} icon={Icon} title={say(g.name)} sub={g.rules.map((r) => say(r.name)).join(' • ')} to={`/learn/tajweed?tab=rules#${k}`} />;
  };
  return (
    <Screen tab="library" header={<Header logo back="/learn" title={say(['Tajweed Learning', 'تعلّم التجويد'])} sub={say(['Perfect your recitation step by step', 'أتقن تلاوتك خطوة بخطوة'])} />}>
      <Hero src={tajweedArt} className="h-[146px]" />
      <Free />
      <Tiles
        cols={5}
        label={say(['Tajweed', 'التجويد'])}
        value={null}
        onChange={navigate}
        items={[
          ['/kids/quran?module=tajweed', say(['Lessons', 'دروس']), BookOpen],
          ['/learn/tajweed?tab=rules', say(['Rules', 'الأحكام']), ListChecks],
          ['/learn/practice', say(['Practice', 'تدرّب']), Mic],
          ['/learn?t=assessment', say(['Tests', 'اختبارات']), ClipboardList],
          ['/learn/tajweed?tab=makharij', say(['Letters', 'المخارج']), Volume2],
        ]}
      />
      <Heading>{say(['Tajweed Lessons', 'دروس التجويد'])}</Heading>
      <Row icon={Volume2} title={say(['Makharij (Articulation Points)', 'مخارج الحروف'])} sub={say(['Where each letter comes from', 'من أين يخرج كل حرف'])} to="/learn/tajweed?tab=makharij" />
      {group('noon', BookOpenText)}
      {group('meem', BookOpenText)}
      {group('ghunnah', Wind)}
      {group('qalqalah', Target)}
      {group('madd', TrendingUp)}
      {group('weight', Layers)}
      {group('lam', BookOpen)}
      <Heading>{say(['Practice Recitation', 'تدرّب على التلاوة'])}</Heading>
      <Row icon={Mic} title={say(['Record and compare', 'سجّل تلاوتك وقارنها'])} sub={say(['The recording stays on your device', 'يبقى التسجيل على جهازك'])} to="/learn/practice" right={<PlayDot />} />
    </Screen>
  );
}

function Tajweed() {
  const { say } = useSay();
  const [params, setParams] = useSearchParams();
  const tab = ['rules', 'makharij'].includes(params.get('tab') ?? '') ? params.get('tab')! : 'home';
  const key = params.get('rule');
  const rule = RULES.flatMap((g) => g.rules).find((r) => r.key === key);
  const sound = useSound();
  const order = useMemo(() => PLACES.flatMap((p) => p.letters.map((ch) => ({ ch, p }))), []);
  const [at, setAt] = useState(order.findIndex((x) => x.ch === 'ق'));
  const { hash } = useLocation();
  useEffect(() => {
    const to = !key && hash ? document.getElementById(hash.slice(1)) : null;
    if (to) to.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [tab, key, hash]);
  if (rule)
    return (
      <RuleScreen
        rule={rule}
        sound={sound}
        onBack={() => {
          sound.stop();
          setParams({ tab: 'rules' });
        }}
      />
    );
  if (tab === 'home') return <TajweedHome />;
  const { ch, p } = order[at];
  const index = LETTERS.findIndex((l) => l.ch === ch);
  const letter = LETTERS[index];
  const examples = examplesOf(`letter-${index}`).slice(0, 4);
  const move = (i: number) => {
    sound.stop();
    setAt((i + order.length) % order.length);
  };
  const near = [-2, -1, 0, 1, 2].map((d) => (at + d + order.length) % order.length);
  return (
    <Screen tab="library" header={<Header logo back="/learn/tajweed" title={say(['Makharij & Tajweed', 'المخارج والتجويد'])} sub={say(['Master the Correct Pronunciation', 'أتقن النطق الصحيح'])} />}>
      <Hero src={tajweedArt} className="h-[120px]" />
      <div role="tablist" className="mb-3 grid grid-cols-2 gap-2.5">
        {(
          [
            ['makharij', ['Makharij (Articulation)', 'المخارج']],
            ['rules', ['Tajweed Rules', 'أحكام التجويد']],
          ] as [string, Two][]
        ).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setParams({ tab: k }, { replace: true })} className={`h-12 rounded-full border px-1 text-[14.5px] font-semibold text-white ${tab === k ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
            {say(label)}
          </button>
        ))}
      </div>
      {tab === 'makharij' ? (
        <>
          <section className={`${GOLD_CARD} p-3`}>
            <h2 className="mb-2 px-1 text-[17px] font-bold text-white">
              {say(['Articulation Points', 'مخارج الحروف'])} <span className="block text-[14.5px] font-normal text-[#FDE68A]">{say(p.area)}</span>
            </h2>
            <div className="flex gap-3">
              <div dir="ltr" className="relative w-[55%] shrink-0 self-start overflow-hidden rounded-xl">
                <img src={mouth} alt={say(['Side view of the mouth and throat', 'مقطع جانبي للفم والحلق'])} width={664} height={664} className="block aspect-square w-full" />
                <span aria-hidden="true" className="absolute h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#22C55E] shadow-[0_0_16px_6px_rgba(34,197,94,0.8)] transition-all duration-500" style={{ left: `${p.at[0]}%`, top: `${p.at[1]}%` }} />
              </div>
              <div className="flex min-w-0 flex-1 flex-col items-center justify-center text-center">
                <span lang="ar" className="font-quran flex h-[84px] w-[84px] items-center justify-center rounded-2xl border border-[color:var(--ap-on)]/60 bg-black/25 pb-2 text-[46px] leading-none text-[#FACC15]">
                  {ch}
                </span>
                <p className="mt-2 text-[18px] font-bold text-white">{say(letter.name)}</p>
                <p className="text-[14px] leading-snug text-[#D5E2DE]">{say(letter.sound)}</p>
              </div>
            </div>
            <p className="mt-3 min-h-[52px] px-1 text-[15.5px] leading-relaxed text-white">{say(p.text)}</p>
            <div dir="rtl" className="arabic-order mt-3 flex items-center gap-1.5">
              <button type="button" aria-label={say(['Previous letter', 'الحرف السابق'])} onClick={() => move(at - 1)} className="flex h-11 w-9 items-center justify-center text-white">
                <ChevronLeft className="h-6 w-6" aria-hidden="true" />
              </button>
              {near.map((i) => (
                <button key={i} type="button" aria-pressed={i === at} onClick={() => move(i)} className={`font-quran flex h-[52px] flex-1 items-center justify-center rounded-xl border pb-1.5 text-[26px] leading-none text-white ${i === at ? ON : 'border-white/15'}`}>
                  {order[i].ch}
                </button>
              ))}
              <button type="button" aria-label={say(['Next letter', 'الحرف التالي'])} onClick={() => move(at + 1)} className="flex h-11 w-9 items-center justify-center text-white">
                <ChevronRight className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          </section>
          {examples.length > 0 && (
            <>
              <Heading>{say(['Hear it in the Quran', 'اسمعه في القرآن'])}</Heading>
              <div dir="rtl" className="grid grid-cols-2 gap-2.5">
                {examples.map(([s, a, id, w]) => {
                  const on = sound.key === `w${id}`;
                  return (
                    <button key={id} type="button" onClick={() => (on ? sound.stop() : sound.word1(s, id))} className={`flex min-h-[72px] items-center gap-3 rounded-2xl border px-3 ${on ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
                      <Volume2 className={`h-6 w-6 shrink-0 text-[#FACC15] ${on && sound.loading ? 'animate-pulse' : ''}`} aria-hidden="true" />
                      <span className="min-w-0 flex-1 text-center">
                        <span lang="ar" dir="rtl" className="font-quran block text-[24px] leading-[1.8] text-white">
                          {w}
                        </span>
                        <bdi dir="ltr" className="text-[13px] text-[#C3D4CE]">
                          {s}:{a}
                        </bdi>
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {sound.failed && <NoSound />}
          <Heading>{say(['Tajweed Learning', 'تعلّم التجويد'])}</Heading>
          <Row icon={BookOpenText} title={say(['Tajweed Rules', 'أحكام التجويد'])} sub={say(['With examples from the Quran', 'مع أمثلة من القرآن'])} onClick={() => setParams({ tab: 'rules' })} />
          <Row icon={Mic} title={say(['Pronunciation Practice', 'التدرّب على النطق'])} to="/learn/practice" />
          <Row icon={Trophy} title={say(['Quizzes', 'الاختبارات'])} to="/learn?t=assessment" />
          <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">
            {say(['The green point shows the place approximately. The seventeen places follow Ibn al-Jazari. Learn the exact sound from a teacher.', 'تشير النقطة الخضراء إلى الموضع تقريبًا. والمخارج سبعة عشر على ما اختاره ابن الجزري. وخذ النطق الدقيق عن معلّم.'])}
          </p>
        </>
      ) : (
        <>
          {RULES.map((g) => (
            <section key={g.key} id={g.key} className="scroll-mt-2">
              <Heading>{say(g.name)}</Heading>
              {g.rules.map((r) => (
                <Row
                  key={r.key}
                  wrap
                  title={say(r.name)}
                  sub={say(r.text)}
                  onClick={() => setParams({ tab: 'rules', rule: r.key })}
                  lead={
                    <span lang="ar" dir="rtl" className="font-quran w-[78px] shrink-0 overflow-hidden whitespace-nowrap text-center text-[19px] leading-[1.9] text-[#FACC15]">
                      {r.ex[0][4]}
                    </span>
                  }
                />
              ))}
            </section>
          ))}
          <p className="mt-2 text-[13.5px] text-[#9FB5AE]">{say(['Rules: QuranHub by Misraj AI. Example words: our verified text.', 'الأحكام: QuranHub من مسراج. وكلمات الأمثلة من نصنا الموثّق.'])}</p>
        </>
      )}
    </Screen>
  );
}

function RuleScreen({ rule, sound, onBack }: { rule: Rule; sound: ReturnType<typeof useSound>; onBack: () => void }) {
  const { say, ar } = useSay();
  return (
    <Screen tab="library" header={<Header logo onBack={onBack} title={say(rule.name)} sub={ar ? undefined : rule.name[1]} />}>
      <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
        <p className="text-[16.5px] leading-relaxed text-white">{say(rule.text)}</p>
        {!ar && (
          <p lang="ar" dir="rtl" className="mt-3 border-t border-white/10 pt-3 text-[16px] leading-relaxed text-[#D5E2DE]">
            {rule.text[1]}
          </p>
        )}
      </section>
      <Heading>{say(['Examples', 'أمثلة'])}</Heading>
      {rule.ex.map(([s, a, first, last, text]) => {
        const on = sound.key === `w${first}`;
        return (
          <div key={first} className={`${CARD} mb-2.5 flex items-center gap-3 px-3.5 py-2`}>
            <button type="button" aria-label={on ? say(['Stop', 'إيقاف']) : say(['Listen', 'استمع'])} onClick={() => (on ? sound.stop() : sound.words(s, first, last || first))} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${ON} ${on && sound.loading ? 'animate-pulse' : ''}`}>
              {on ? <Pause className="h-5 w-5 fill-current" aria-hidden="true" /> : <Play className="ms-0.5 h-5 w-5 fill-current rtl:-scale-x-100" aria-hidden="true" />}
            </button>
            <p lang="ar" dir="rtl" className="font-quran min-w-0 flex-1 text-center text-[29px] leading-[2] text-white">
              {text}
            </p>
            <bdi dir="ltr" className="text-[14px] text-[#C3D4CE]">
              {s}:{a}
            </bdi>
          </div>
        );
      })}
      {sound.failed && <NoSound />}
      <Row icon={Mic} title={say(['Practise one of these ayahs', 'تدرّب على آية منها'])} to={`/learn/practice?surah=${rule.ex[0][0]}&ayah=${rule.ex[0][1]}`} />
    </Screen>
  );
}

/* ------------------------------------------------ addresses ---- */

const TITLES: Record<string, [string, string]> = {
  '': ['Learn the Quran — Tajweed, Practice, Courses and Quizzes', 'Learning paths for the Quran: tajweed with examples, pronunciation practice, the ten Qira’at, Islamic courses and quizzes. Free.'],
  tajweed: ['Makharij & Tajweed Rules with Audio Examples', 'Where every Arabic letter comes from, and the rules of tajweed with words of the Quran you can hear.'],
  practice: ['Quran Pronunciation Practice', 'Listen to an ayah, record yourself and compare. The recording stays on your device.'],
  courses: ['Islamic Courses from Explained Hadith', 'Free courses on belief, worship, seerah, manners and family, made of explained hadiths in many languages.'],
  reading: ['Learn Arabic Letters and Quran Reading Step by Step', 'A free path from the Arabic alphabet and the Noorani Qaida to reading the ayahs of the Quran with tajweed, with real recitation.'],
  stories: ['Stories of the Prophets in the Quran', 'The 25 prophets and other stories, told by the ayahs of the Quran with translation and recitation.'],
};
export function LearnPages() {
  const { screen = '' } = useParams();
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const t = TITLES[screen];
    if (t) setPageSeo({ title: `${t[0]} | Quran Studio`, description: t[1], path: screen ? `/learn/${screen}` : '/learn' });
  }, [screen]);
  if (!screen) return <Hub />;
  if (screen === 'tajweed') return <Tajweed />;
  if (screen === 'reading') return <ReadingPath />;
  if (screen === 'courses') return <Courses />;
  if (screen === 'stories') return <Stories />;
  if (screen === 'practice') {
    const surah = Math.min(114, Math.max(1, Math.floor(Number(params.get('surah')) || 1)));
    return <PracticeScreen surah={surah} ayah={Math.max(1, Math.floor(Number(params.get('ayah')) || 1))} onGo={(s, a) => setParams({ surah: String(s), ayah: String(a) }, { replace: true })} />;
  }
  return <Navigate to="/learn" replace />;
}
