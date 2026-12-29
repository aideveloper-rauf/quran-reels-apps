/** Children's learning on the phone (app designs 13 and 14): home, letters, reading practice, games, progress and the parents' corner. Lessons and points are the ones of the computer page. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Award, BookHeart, BookOpen, BookOpenText, Brain, ChartNoAxesColumn, Check, ChevronLeft, ChevronRight, CircleCheck, CircleHelp, Eraser, Gamepad2, Headphones, HeartHandshake, Medal, Mic, Play, Plus, Puzzle, RotateCcw, Settings, ShieldCheck, SquareDashed, Star, Target, Trash2, Trophy, Type, Users, Volume2, X, type LucideIcon } from 'lucide-react';
import { Player } from '../quiz/Player.tsx';
import { QUIZZES } from '../quiz/quiz.ts';
import { FACTS, type Fact } from '../quiz/facts.ts';
import { useLocalState } from '../site/PageKit.tsx';
import hero from '../../assets/app/kids.webp';
import boyPicture from '../../assets/app/letterboy.webp';
import readerArt from '../../assets/app/reader.webp';
import listeners from '../../assets/app/listeners.webp';
import medalArt from '../../assets/app/medal.webp';
import trophyArt from '../../assets/app/trophy.webp';
import parentsArt from '../../assets/app/parents.webp';
import boy from '../../assets/kids/boy.webp';
import girl from '../../assets/kids/girl.webp';
import { Bar, CARD, FIELD, GOLD, GOLD_CARD, Header, Heading, Hero, ON, ROUND, Row, Screen, Sheet, Tiles, useSay, type Two } from '../app/ui.tsx';
import { NoSound } from '../learn/NoSound.tsx';
import { GAMES } from './Games.tsx';
import { lessonTitle, type Kit } from './Lessons.tsx';
import { Gate, Parents, Week, type PathStep } from './Views.tsx';
import { examplesOf, LESSONS, LETTERS, sayLetter, LEVELS, moduleOf, NEW, nextLesson, QAIDA, shuffle, summary, SURAHS, type Child } from './kids.ts';

type Go = (q: Record<string, string>) => void;
interface Props {
  kit: Kit;
  child: Child;
  set: (f: (c: Child) => Child) => void;
  sum: ReturnType<typeof summary>;
  path: PathStep[];
  view: string;
  module: string | null;
  lesson: number;
  surah: number | null;
  /** The lesson, list or game of the page itself. */
  middle: ReactNode;
  go: Go;
  played: (game: string, score: number) => void;
}

export function KidsPhone(p: Props) {
  const { say } = useSay();
  const [params] = useSearchParams();
  const asked = params.get('view');
  const game = params.get('game');
  const at = `${asked} ${p.module} ${p.lesson} ${p.surah} ${game}`;
  useEffect(() => void window.scrollTo(0, 0), [at]);
  const wrap = (title: string, back: Record<string, string>) => (
    <Screen tab="library" header={<Header logo onBack={() => p.go(back)} title={title} />}>
      <div className="flex flex-col gap-4">{p.middle}</div>
    </Screen>
  );
  if (p.module) return wrap(say(moduleOf(p.module)!.name), p.lesson ? { module: p.module } : {});
  if (asked === 'letters') return <Letters {...p} />;
  if (p.view === 'games') return <GamesPhone {...p} game={game} wrap={wrap} />;
  if (p.view === 'practice' || p.view === 'memorize') return p.surah ? wrap(p.kit.nameOf(p.surah), { view: p.view }) : <Reading {...p} />;
  if (p.view === 'progress') return <ProgressPhone {...p} />;
  if (p.view === 'parents') return <ParentsPhone {...p} />;
  if (p.view === 'challenges') return wrap(say(['Challenges', 'التحديات']), {});
  if (p.view === 'rewards') return wrap(say(['Badges & Certificates', 'الأوسمة والشهادات']), { view: 'progress' });
  return <Home {...p} />;
}

/** The child's picture, name and level. */
function ChildCard({ child, right }: { child: Child; right?: ReactNode }) {
  const { say } = useSay();
  const s = summary(child);
  return (
    <div className="flex items-center gap-3.5">
      <img src={child.girl ? girl : boy} alt="" width={60} height={60} className="h-[60px] w-[60px] shrink-0 rounded-full border-[3px] border-[#22C55E] object-cover" />
      <span className="min-w-0 flex-1 text-start">
        <span dir="auto" className="block truncate text-start text-[18px] font-bold text-white">
          {child.name || say(['Little Learner', 'المتعلّم الصغير'])}
        </span>
        <span className="block text-[14.5px] text-[#FDE68A]">
          {say(['Level', 'المستوى'])} {s.level} – {say(LEVELS[s.level - 1][1])}
        </span>
      </span>
      {right}
    </div>
  );
}

/** One colour for each programme; white text on all of them reads well. */
const COLORS = ['#15803D', '#1D4ED8', '#B45309', '#7E22CE', '#BE185D', '#0E7490'].map((c) => `linear-gradient(160deg, ${c}, color-mix(in srgb, ${c} 55%, #02120E))`);
function Home({ kit, child, sum, go }: Props) {
  const { say } = useSay();
  const navigate = useNavigate();
  const next = nextLesson(child);
  const tiles: [string, string, LucideIcon][] = [
    ['reading', say(['Quran Lessons', 'دروس القرآن']), BookOpenText],
    ['letters', say(['Arabic Alphabet', 'الحروف العربية']), Type],
    ['qaida', say(['Noorani Qaida', 'القاعدة النورانية']), BookOpen],
    ['tajweed', say(['Tajweed for Kids', 'تجويد الأطفال']), Mic],
    ['stories', say(['Islamic Stories', 'قصص القرآن']), BookHeart],
    ['duas', say(['Daily Duas', 'أدعية يومية']), HeartHandshake],
  ];
  const open = (k: string) => (k === 'stories' ? navigate('/learn/stories') : k === 'duas' ? navigate('/duas?c=daily') : go(k === 'letters' ? { view: 'letters' } : { module: k }));
  return (
    <Screen
      tab="library"
      header={
        <Header
          logo
          back="/"
          title={say(['Children’s Quran Learning', 'القرآن للأطفال'])}
          sub={say(['Learn, Read and Love the Quran', 'تعلّم واقرأ وأحبّ القرآن'])}
          right={
            <button type="button" aria-label={say(['Parents', 'الوالدان'])} onClick={() => go({ view: 'parents' })} className={ROUND}>
              <ShieldCheck className="h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            </button>
          }
        />
      }
    >
      <Hero src={hero} className="h-[170px]" />
      <Tiles
        cols={5}
        label={say(['Sections', 'الأقسام'])}
        value={null}
        onChange={(k) => (k === 'quran' ? go({ module: 'reading' }) : go({ view: k }))}
        items={[
          ['practice', say(['Lessons', 'دروس']), Headphones],
          ['quran', say(['Quran', 'القرآن']), BookOpenText],
          ['games', say(['Games', 'ألعاب']), Gamepad2],
          ['challenges', say(['Quiz', 'تحديات']), Target],
          ['rewards', say(['Rewards', 'الجوائز']), Trophy],
        ]}
      />
      <Heading>{say(['Learning Programs', 'برامج التعلّم'])}</Heading>
      <div role="group" aria-label={say(['What to learn', 'ماذا تتعلّم'])} className="mb-3 grid grid-cols-3 gap-2.5">
        {tiles.map(([k, text, Icon], i) => (
          <button key={k} type="button" onClick={() => open(k)} className="flex min-h-[104px] flex-col items-center justify-center gap-2 rounded-2xl border border-white/25 px-1.5 py-2 text-center text-[14.5px] font-bold leading-tight text-white shadow-[inset_0_2px_0_rgba(255,255,255,0.25)] active:scale-[0.97]" style={{ background: COLORS[i] }}>
            <Icon className="h-9 w-9 text-white" strokeWidth={1.8} aria-hidden="true" />
            {text}
          </button>
        ))}
      </div>
      <Heading>{say(['Today’s Lesson', 'درس اليوم'])}</Heading>
      <button type="button" onClick={() => go(next ? { module: next.module, lesson: String(next.lesson) } : { view: 'memorize' })} className={`${GOLD_CARD} relative flex w-full items-center gap-3 overflow-hidden text-start active:brightness-125`}>
        <img src={readerArt} alt="" className="h-[112px] w-[42%] shrink-0 object-cover" />
        <span className="min-w-0 flex-1 py-3">
          <span className="block text-[14px] text-[#FDE68A]">{next ? say(moduleOf(next.module)!.name) : say(['Memorization', 'الحفظ'])}</span>
          <span className="line-clamp-2 block text-[17px] font-bold leading-snug text-white">{next ? lessonTitle(kit, next.module, next.lesson) : say(['Learn a surah by heart', 'احفظ سورة'])}</span>
          <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-b from-[#FFE27A] to-[#E5A11A] px-3.5 py-1.5 text-[14.5px] font-bold text-[#1A1405]">
            <Play className="h-4 w-4 fill-current rtl:-scale-x-100" aria-hidden="true" /> {say(['Start', 'ابدأ'])}
          </span>
        </span>
      </button>
      <Heading>{say(['My Progress', 'تقدّمي'])}</Heading>
      <button type="button" onClick={() => go({ view: 'progress' })} className={`${GOLD_CARD} mb-2.5 w-full px-4 py-3.5 active:brightness-125`}>
        <ChildCard child={child} right={<strong className="text-[22px] text-white">{sum.percent}%</strong>} />
        <div className="mt-3">
          <Bar share={sum.percent / 100} label={say(['My progress', 'تقدّمي'])} />
        </div>
      </button>
      <Row icon={Headphones} title={say(['Reading Practice', 'التدرّب على القراءة'])} sub={say(['Listen and repeat', 'استمع وردّد'])} onClick={() => go({ view: 'practice' })} />
      <Row icon={Target} title={say(['Memorize a Surah', 'احفظ سورة'])} onClick={() => go({ view: 'memorize' })} />
      <Row icon={Gamepad2} title={say(['Quiz & Games', 'ألعاب واختبارات'])} onClick={() => go({ view: 'games' })} />
      <Row icon={Trophy} title={say(['Challenges', 'التحديات'])} onClick={() => go({ view: 'challenges' })} />
      <Row icon={Users} title={say(['For Parents', 'للوالدين'])} onClick={() => go({ view: 'parents' })} />
      <p className="mt-2 text-[13.5px] leading-relaxed text-[#9FB5AE]">{say(['No account and no chat. What your child does stays on this device.', 'بلا حساب ولا محادثات، وما ينجزه طفلك يبقى على هذا الجهاز.'])}</p>
    </Screen>
  );
}

/* ------------------------------------------------ letters ---- */

/** The letter in pale ink; the finger writes over it. */
function Trace({ text }: { text: string }) {
  const { say } = useSay();
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const clear = () => ref.current?.getContext('2d')?.clearRect(0, 0, 400, 260);
  useEffect(clear, [text]);
  const point = (e: React.PointerEvent): [number, number] => {
    const b = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - b.left) / b.width) * 400, ((e.clientY - b.top) / b.height) * 260];
  };
  return (
    <div className="relative mt-3 overflow-hidden rounded-2xl border-2 border-dashed border-[#C9962F] bg-[#FFF9E8]">
      <span lang="ar" aria-hidden="true" className="font-quran pointer-events-none absolute inset-0 flex items-center justify-center pb-8 text-[130px] leading-none text-[#D9CDA9]">
        {text}
      </span>
      <canvas
        ref={ref}
        width={400}
        height={260}
        role="img"
        aria-label={say(['Write over the letter with your finger', 'اكتب فوق الحرف بإصبعك'])}
        className="relative block aspect-[400/260] w-full touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = point(e);
        }}
        onPointerMove={(e) => {
          const c = ref.current?.getContext('2d');
          if (!last.current || !c) return;
          const to = point(e);
          c.lineWidth = 13;
          c.lineCap = 'round';
          c.strokeStyle = '#0F7A55';
          c.beginPath();
          c.moveTo(...last.current);
          c.lineTo(...to);
          c.stroke();
          last.current = to;
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
      />
      <button type="button" onClick={clear} aria-label={say(['Clean', 'امسح'])} className="absolute bottom-2 end-2 flex h-11 w-11 items-center justify-center rounded-full bg-[#0F7A55] text-white">
        <Eraser className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  );
}

function Letters({ kit, child, go }: Props) {
  const { say } = useSay();
  const { sound } = kit;
  const [tab, setTab] = useState<'letters' | 'qaida' | 'practice'>('letters');
  const [at, setAt] = useState(0);
  const [form, setForm] = useState(0);
  const l = LETTERS[at];
  const Z = '‍';
  const forms: [string, Two][] = l.alone
    ? [[l.ch, ['Alone', 'منفرد']], [Z + l.ch, ['At the end', 'في الآخر']]]
    : [[l.ch, ['Alone', 'منفرد']], [l.ch + Z, ['At the start', 'في الأول']], [Z + l.ch + Z, ['In the middle', 'في الوسط']], [Z + l.ch, ['At the end', 'في الآخر']]];
  const ex = examplesOf(`letter-${at}`)[0];
  const pick = (i: number) => {
    sound.stop();
    setForm(0);
    const n = (i + LETTERS.length) % LETTERS.length;
    setAt(n);
    sayLetter(LETTERS[n].ch);
  };
  const on = ex && sound.key === `w${ex[2]}`;
  return (
    <Screen tab="library" header={<Header logo onBack={() => go({})} title={say(['Alphabet & Noorani Qaida', 'الحروف والقاعدة'])} sub={say(['Learn to read Arabic', 'تعلّم قراءة العربية'])} />}>
      <Tiles
        cols={3}
        label={say(['Sections', 'الأقسام'])}
        value={tab}
        onChange={setTab}
        items={[
          ['letters', say(['Alphabet', 'الحروف']), Type],
          ['qaida', say(['Qaida', 'القاعدة']), BookOpen],
          ['practice', say(['Practice', 'تدرّب']), Target],
        ]}
      />
      {tab === 'letters' && (
        <>
          <section className="rounded-[22px] border-[3px] border-double border-[#C9962F] bg-gradient-to-b from-[#FFF9E8] to-[#F8E9C4] p-3 text-[#1D1A12]">
            <div className="flex items-center">
              <img src={boyPicture} alt="" width={456} height={520} className="w-[38%] shrink-0 rounded-2xl" />
              <div className="min-w-0 flex-1 text-center">
                <button type="button" aria-label={say([`Hear ${l.name[0]}`, `استمع إلى ${l.name[1]}`])} onClick={() => { sound.stop(); sayLetter(l.ch); }} className="relative mx-auto block">
                  <span lang="ar" className="font-quran block h-[128px] text-[96px] leading-[1.15] text-[#0F7A55]">
                    {l.ch}
                  </span>
                  <Volume2 className="absolute -end-5 top-3 h-6 w-6 text-[#0F7A55]" aria-hidden="true" />
                </button>
                <p className="text-[22px] font-bold">{say(l.name)}</p>
                <p className="px-1 text-[14.5px] leading-snug text-[#4A3B17]">{say(l.sound)}</p>
              </div>
            </div>
            <div dir="rtl" className="arabic-order mt-2 flex items-center justify-between">
              <button type="button" aria-label={say(['Previous letter', 'الحرف السابق'])} onClick={() => pick(at - 1)} className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0F7A55] text-white">
                <ChevronLeft className="h-7 w-7" aria-hidden="true" />
              </button>
              {ex && (
                <button type="button" onClick={() => (on ? sound.stop() : sound.word1(ex[0], ex[2]))} className="flex h-14 items-center gap-2.5 rounded-full bg-[#0F7A55] px-5 text-white">
                  <Volume2 className={`h-6 w-6 ${on ? 'animate-pulse text-[#FDE047]' : ''}`} aria-hidden="true" />
                  <span lang="ar" className="font-quran pb-1 text-[26px] leading-none">
                    {ex[3]}
                  </span>
                </button>
              )}
              <button type="button" aria-label={say(['Next letter', 'الحرف التالي'])} onClick={() => pick(at + 1)} className="flex h-12 w-12 items-center justify-center rounded-full bg-[#0F7A55] text-white">
                <ChevronRight className="h-7 w-7" aria-hidden="true" />
              </button>
            </div>
            {sound.failed && <p role="alert" className="mt-2 text-center text-[14.5px] text-[#9F1239]">{say(['The sound could not be played.', 'تعذّر تشغيل الصوت.'])}</p>}
          </section>
          <Heading>{say(['Write it with your finger', 'اكتبه بإصبعك'])}</Heading>
          <div dir="rtl" className="grid grid-flow-col gap-2">
            {forms.map(([text, name], i) => (
              <button key={name[0]} type="button" aria-pressed={form === i} onClick={() => setForm(i)} className={`rounded-2xl border px-1 pb-1.5 text-center text-white ${form === i ? ON : 'border-[color:var(--ap-line)] bg-[var(--ap-c2)]'}`}>
                <span lang="ar" className="font-quran block text-[32px] leading-[1.7]">
                  {text}
                </span>
                <span className="block text-[13px] leading-tight">{say(name)}</span>
              </button>
            ))}
          </div>
          <Trace text={forms[form][0]} />
          <Heading>{say(['The 28 Letters', 'الحروف الثمانية والعشرون'])}</Heading>
          <div dir="rtl" className="grid grid-cols-7 gap-1.5">
            {LETTERS.map((x, i) => (
              <button
                key={x.ch}
                type="button"
                aria-label={say(x.name)}
                aria-pressed={i === at}
                onClick={() => {
                  pick(i);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`font-quran flex h-[50px] items-center justify-center rounded-xl border pb-1.5 text-[25px] leading-none text-white ${i === at ? ON : 'border-white/15 bg-[var(--ap-c2)]'}`}
              >
                {x.ch}
              </button>
            ))}
          </div>
        </>
      )}
      {tab === 'qaida' && QAIDA.map((s, i) => <Row key={s.title[0]} lead={<span lang="ar" className="font-quran w-11 shrink-0 text-center text-[26px] leading-[1.6] text-[#FACC15]">{s.show[0] ?? '✦'}</span>} title={`${i + 1}. ${say(s.title)}`} sub={say(s.text)} right={child.lessons.includes(`qaida-${i + 1}`) ? <CircleCheck className="h-6 w-6 shrink-0 text-[#FACC15]" aria-label={say(['Done', 'تمّ'])} /> : undefined} onClick={() => go({ module: 'qaida', lesson: String(i + 1) })} />)}
      {tab === 'practice' && (
        <>
          <Row icon={BookOpenText} title={say(['Letter lessons', 'دروس الحروف'])} sub={say(['Four letters in each lesson', 'أربعة حروف في كل درس'])} onClick={() => go({ module: 'alphabet' })} />
          {GAMES.filter((g) => g.key === 'letter' || g.key === 'word').map((g) => (
            <Row key={g.key} icon={g.icon} title={say(g.name)} sub={say(g.text)} onClick={() => go({ view: 'games', game: g.key })} />
          ))}
          <Row icon={Brain} title={say(['Memory Pairs', 'لعبة الذاكرة'])} onClick={() => go({ view: 'games', game: 'memory' })} />
        </>
      )}
    </Screen>
  );
}

/* ------------------------------------------------ reading practice ---- */

function Reading({ kit, child, sum, view, go }: Props) {
  const { say } = useSay();
  const navigate = useNavigate();
  const { nameOf } = kit;
  const learn = view === 'memorize';
  return (
    <Screen tab="library" header={<Header logo onBack={() => go({})} title={learn ? say(['Memorize a Surah', 'احفظ سورة']) : say(['Quran Reading Practice', 'التدرّب على القراءة'])} sub={say(['Listen • Repeat • Improve', 'استمع • ردّد • تقدّم'])} />}>
      <Hero src={readerArt} className="h-[130px]" />
      <Tiles
        label={say(['Sections', 'الأقسام'])}
        value={learn ? null : 'practice'}
        onChange={(k) => go(k === 'reading' ? { module: 'reading' } : k === 'practice' ? { view: 'practice' } : k === 'test' ? { view: 'games', game: 'surah' } : { view: 'progress' })}
        items={[
          ['reading', say(['Reading', 'القراءة']), BookOpenText],
          ['practice', say(['Practice', 'تدرّب']), Target],
          ['test', say(['Test', 'اختبار']), CircleHelp],
          ['progress', say(['Progress', 'تقدّمي']), ChartNoAxesColumn],
        ]}
      />
      {SURAHS.map((s) => {
        const whole = learn ? sum.surahs.includes(s) : child.practice.includes(s);
        return <Row key={s} lead={<span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${ON}`}><Play className="ms-0.5 h-4 w-4 fill-current rtl:-scale-x-100" aria-hidden="true" /></span>} title={nameOf(s)} sub={learn ? say([`${sum.known(s)} ayahs known`, `${sum.known(s)} آيات محفوظة`]) : whole ? say(['Practised', 'تدرّبت عليها']) : say(['Listen and repeat', 'استمع وردّد'])} right={whole ? <Star className="h-6 w-6 shrink-0 fill-[#FACC15] text-[#FACC15]" aria-label={say(['Done', 'تمّ'])} /> : undefined} onClick={() => go({ view, surah: String(s) })} />;
      })}
      <Heading>{say(['Practice Tools', 'أدوات التدرّب'])}</Heading>
      <Row icon={Mic} title={say(['Record and compare', 'سجّل وقارن'])} sub={say(['Hear yourself next to the reciter', 'اسمع صوتك مع القارئ'])} onClick={() => navigate('/learn/practice?surah=112&ayah=1')} />
    </Screen>
  );
}

/* ------------------------------------------------ games ---- */

const MORE_GAMES: [string, LucideIcon, Two][] = [
  ['quiz', CircleHelp, ['Islamic Quiz', 'اختبار إسلامي']],
  ['memory', Brain, ['Memory Pairs', 'لعبة الذاكرة']],
  ['word', Headphones, ['Listen & Find', 'استمع واختر']],
  ['order', Puzzle, ['Word Puzzle', 'رتّب الآية']],
  ['truefalse', Check, ['True or False', 'صح أم خطأ']],
  ['blank', SquareDashed, ['Fill the Blank', 'أكمل الآية']],
];
const KID_QUIZ = ['prophets', 'worship', 'stories', 'seerah', 'place', 'names'];

function GamesPhone({ child, go, game, played, wrap }: Props & { game: string | null; wrap: (title: string, back: Record<string, string>) => ReactNode }) {
  const { say, ar } = useSay();
  const back = () => go({ view: 'games' });
  const quiz = game === 'blank' ? 'missing-word' : game === 'quiz' ? 'prophets' : game?.startsWith('quiz-') ? game.slice(5) : null;
  const q = QUIZZES.find((x) => x.key === quiz);
  const own = GAMES.find((g) => g.key === game);
  if (own) return wrap(say(own.name), { view: 'games' });
  if (q || game === 'memory' || game === 'truefalse') {
    const title: Two = q ? q.label : game === 'memory' ? ['Memory Pairs', 'لعبة الذاكرة'] : ['True or False', 'صح أم خطأ'];
    return (
      <Screen tab="library" header={<Header logo onBack={back} title={say(title)} />}>
        {q ? <Player play={{ quiz: q.key, title, count: 5 }} onClose={back} onDone={(right) => played(game!, right)} /> : game === 'memory' ? <Memory onEnd={(s) => played('memory', s)} /> : <TrueFalse onEnd={(s) => played('truefalse', s)} />}
      </Screen>
    );
  }
  const best = (k: string) => (child.games[k] !== undefined ? `${child.games[k]}/5 ★` : undefined);
  return (
    <Screen tab="library" header={<Header logo onBack={() => go({})} title={say(['Quiz & Games', 'ألعاب واختبارات'])} sub={say(['Play and learn', 'العب وتعلّم'])} />}>
      <Hero src={trophyArt} className="h-[160px]" />
      <Tiles cols={3} label={say(['Games', 'الألعاب'])} value={null} onChange={(k) => go({ view: 'games', game: k })} items={MORE_GAMES.map(([k, icon, name]): [string, string, LucideIcon, string?] => [k, say(name), icon, best(k)])} />
      {GAMES.filter((g) => g.key === 'letter' || g.key === 'surah').map((g) => (
        <Row key={g.key} icon={g.icon} title={say(g.name)} sub={say(g.text)} right={best(g.key) ? <span className="text-[14.5px] text-[#FDE68A]">{best(g.key)}</span> : undefined} onClick={() => go({ view: 'games', game: g.key })} />
      ))}
      <Heading>{say(['Quiz Categories', 'أقسام الاختبارات'])}</Heading>
      {QUIZZES.filter((x) => KID_QUIZ.includes(x.key) && !(ar && x.en)).map((x) => (
        <Row key={x.key} icon={x.icon} title={say(x.label)} sub={best(`quiz-${x.key}`) ?? say(x.text)} onClick={() => go({ view: 'games', game: `quiz-${x.key}` })} />
      ))}
    </Screen>
  );
}

function End({ score, onAgain }: { score: number; onAgain: () => void }) {
  const { say } = useSay();
  return (
    <div className={`${GOLD_CARD} flex flex-col items-center gap-3 px-5 py-8 text-center`} role="status">
      <Trophy className="h-16 w-16 text-[#FACC15]" aria-hidden="true" />
      <p className="text-[24px] font-bold text-white">{score >= 5 ? say(['Excellent!', 'ممتاز!']) : score >= 3 ? say(['Well done!', 'أحسنت!']) : say(['Good try!', 'محاولة جيدة!'])}</p>
      <p className="flex gap-1" aria-label={`${score} / 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`h-8 w-8 text-[#FDE047] ${i <= score ? 'fill-current' : ''}`} aria-hidden="true" />
        ))}
      </p>
      <button type="button" onClick={onAgain} className={GOLD}>
        <RotateCcw className="h-5 w-5" aria-hidden="true" /> {say(['Play again', 'العب مجددًا'])}
      </button>
    </div>
  );
}

const deal = () => shuffle(shuffle(LETTERS.map((_, i) => i)).slice(0, 6).flatMap((i) => [{ i, side: 0 }, { i, side: 1 }]));
/** Find the letter and its name. */
function Memory({ onEnd }: { onEnd: (score: number) => void }) {
  const { say } = useSay();
  const [cards, setCards] = useState(deal);
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [tries, setTries] = useState(0);
  const score = Math.max(1, 5 - Math.floor(Math.max(0, tries - 9) / 3));
  useEffect(() => {
    if (open.length < 2) return;
    if (cards[open[0]].i === cards[open[1]].i) {
      setFound((f) => [...f, cards[open[0]].i]);
      setOpen([]);
      return;
    }
    const t = window.setTimeout(() => setOpen([]), 1000);
    return () => window.clearTimeout(t);
  }, [open, cards]);
  const over = found.length === 6;
  useEffect(() => {
    if (over) onEnd(score);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [over]);
  if (over)
    return (
      <End
        score={score}
        onAgain={() => {
          setCards(deal());
          setFound([]);
          setOpen([]);
          setTries(0);
        }}
      />
    );
  return (
    <>
      <p className="mb-3 flex justify-between text-[16px] text-white">
        {say(['Find each letter and its name', 'اعثر على كل حرف واسمه'])} <span className="text-[#FDE68A]">{tries}</span>
      </p>
      <div className="grid grid-cols-3 gap-2.5">
        {cards.map((c, k) => {
          const shown = open.includes(k) || found.includes(c.i);
          return (
            <button
              key={k}
              type="button"
              disabled={shown || open.length > 1}
              aria-label={shown ? say(LETTERS[c.i].name) : say([`Card ${k + 1}`, `البطاقة ${k + 1}`])}
              onClick={() => {
                if (open.length === 1) setTries((t) => t + 1);
                setOpen((o) => [...o, k]);
              }}
              className={`flex h-[96px] items-center justify-center rounded-2xl border-2 text-center ${found.includes(c.i) ? ON : shown ? 'border-[#FACC15] bg-[#FFF9E8] text-[#0F7A55]' : 'border-[#B8923F]/70 bg-gradient-to-b from-[#1E40AF] to-[#172554] text-[#FACC15]'}`}
            >
              {!shown ? <Star className="h-8 w-8 fill-current" aria-hidden="true" /> : c.side ? <span className="text-[19px] font-bold">{say(LETTERS[c.i].name)}</span> : <span lang="ar" className="font-quran pb-2 text-[44px] leading-none">{LETTERS[c.i].ch}</span>}
            </button>
          );
        })}
      </div>
    </>
  );
}

const ask = () => shuffle(FACTS).slice(0, 5).map((f: Fact) => ({ f, shown: Math.random() < 0.5 ? 0 : 1 + Math.floor(Math.random() * 3) }));
/** A question with one answer given: is it the right one? */
function TrueFalse({ onEnd }: { onEnd: (score: number) => void }) {
  const { say } = useSay();
  const [list, setList] = useState(ask);
  const [at, setAt] = useState(0);
  const [said, setSaid] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  if (at >= list.length)
    return (
      <End
        score={score}
        onAgain={() => {
          setList(ask());
          setAt(0);
          setScore(0);
        }}
      />
    );
  const { f, shown } = list[at];
  const truth = shown === 0;
  return (
    <section className={`${GOLD_CARD} px-4 py-5 text-center`}>
      <p className="text-[14.5px] text-[#C3D4CE]">
        <bdi dir="ltr">
          {at + 1} / {list.length}
        </bdi>
      </p>
      <p className="mt-2 text-[19px] font-semibold leading-relaxed text-white">{say(f.q)}</p>
      <p className="my-4 rounded-2xl border border-[#FACC15]/60 bg-black/25 px-3 py-4 text-[21px] font-bold text-[#FDE68A]">{say(f.o[shown])}</p>
      {said === null ? (
        <div className="grid grid-cols-2 gap-3">
          {([true, false] as const).map((v) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => {
                setSaid(v);
                if (v === truth) setScore((s) => s + 1);
              }}
              className={`flex h-16 items-center justify-center gap-2 rounded-2xl text-[19px] font-bold text-white ${v ? 'bg-[#15803D]' : 'bg-[#B91C1C]'}`}
            >
              {v ? <Check className="h-7 w-7" aria-hidden="true" /> : <X className="h-7 w-7" aria-hidden="true" />} {v ? say(['True', 'صح']) : say(['False', 'خطأ'])}
            </button>
          ))}
        </div>
      ) : (
        <div role="status">
          <p className={`text-[19px] font-bold ${said === truth ? 'text-[#86EFAC]' : 'text-[#FCA5A5]'}`}>{said === truth ? say(['Correct!', 'أحسنت!']) : say(['Not this time.', 'ليس هذه المرة.'])}</p>
          <p className="mb-4 mt-1 text-[16.5px] text-white">
            {say(['The answer:', 'الجواب:'])} {say(f.o[0])}
          </p>
          <button
            type="button"
            className={GOLD}
            onClick={() => {
              if (at + 1 === list.length) onEnd(score);
              setSaid(null);
              setAt(at + 1);
            }}
          >
            {say(['Next', 'التالي'])}
          </button>
        </div>
      )}
    </section>
  );
}

/* ------------------------------------------------ progress ---- */

function ProgressPhone({ child, sum, path, go }: Props) {
  const { say } = useSay();
  return (
    <Screen tab="library" header={<Header logo onBack={() => go({})} title={say(['Progress & Certificates', 'التقدّم والشهادات'])} sub={say(['Keep learning, keep growing', 'واصل التعلّم'])} />}>
      <Hero src={medalArt} className="h-[130px]" />
      <section className={`${GOLD_CARD} mb-3 px-4 py-3.5`}>
        <ChildCard
          child={child}
          right={
            <span className="text-center">
              <strong className="block text-[20px] leading-tight text-[#FACC15]">{sum.points}</strong>
              <span className="text-[13px] text-[#D5E2DE]">{say(['points', 'نقطة'])}</span>
            </span>
          }
        />
      </section>
      <Tiles
        label={say(['Achievements', 'الإنجازات'])}
        value={null}
        onChange={(k) => go(k === 'lessons' ? {} : k === 'games' ? { view: 'games' } : { view: 'rewards' })}
        items={[
          ['lessons', say(['Lessons', 'الدروس']), BookOpenText, `${child.lessons.length} / ${LESSONS}`],
          ['games', say(['Games', 'الألعاب']), Gamepad2, Object.keys(child.games).length],
          ['badges', say(['Badges', 'الأوسمة']), Medal, `${sum.won} / ${sum.badges.length}`],
          ['certificates', say(['Certificates', 'الشهادات']), Award, path.filter((c) => c.done).length],
        ]}
      />
      <section className={`${GOLD_CARD} mb-3 px-4 py-4`}>
        <h2 className="mb-3 text-[18px] font-bold text-white">{say(['Learning Progress', 'تقدّم التعلّم'])}</h2>
        {path.map((p) => (
          <div key={p.key} className="mb-3 last:mb-0">
            <p className="mb-1.5 flex justify-between text-[15.5px] text-white">
              {say(p.name)}{' '}
              <bdi dir="ltr">
                {p.have} / {p.of}
              </bdi>
            </p>
            <Bar share={p.have / p.of} label={say(p.name)} />
          </div>
        ))}
      </section>
      <Heading>{say(['My Certificates', 'شهاداتي'])}</Heading>
      {path.map((c) => (
        <Row key={c.key} icon={Award} title={say(c.name)} sub={c.done ? say(['Earned: open to print', 'حصلت عليها: افتح للطباعة']) : say(['Finish all its lessons', 'أكمل كل دروسها'])} right={c.done ? undefined : null} className={c.done ? '' : 'opacity-70'} onClick={c.done ? () => go({ view: 'rewards' }) : undefined} />
      ))}
    </Screen>
  );
}

/* ------------------------------------------------ parents ---- */

function ParentsPhone({ kit, child, set, sum, go }: Props) {
  const { say } = useSay();
  const [passed, setPassed] = useState(false);
  const [tab, setTab] = useState<'overview' | 'children' | 'reports' | 'settings'>('overview');
  const [others, setOthers] = useLocalState<Child[]>('qs.kids.others', []);
  const [add, setAdd] = useState(false);
  const [drop, setDrop] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [isGirl, setGirl] = useState(false);
  const header = <Header logo onBack={() => go({})} title={say(['Parent Dashboard', 'لوحة الوالدين'])} sub={say(['Guide your children’s learning', 'وجّه تعلّم أطفالك'])} />;
  if (!passed)
    return (
      <Screen tab="library" header={header}>
        <Hero src={parentsArt} className="h-[150px]" />
        <div className={`${GOLD_CARD} px-4`}>
          <Gate kit={kit} onPass={() => setPassed(true)} />
        </div>
      </Screen>
    );
  /** The chosen child learns now; the one before waits in the list. */
  const turn = (i: number) => {
    const c = others[i];
    setOthers(others.map((x, k) => (k === i ? child : x)));
    set(() => ({ ...c, moved: true }));
  };
  const list = (
    <>
      <div className={`mb-2.5 rounded-2xl border px-3.5 py-3 ${ON}`}>
        <ChildCard child={child} right={<span className="rounded-full bg-black/30 px-3 py-1 text-[13.5px] text-white">{say(['Learning now', 'يتعلّم الآن'])}</span>} />
      </div>
      {others.map((c, i) => (
        <div key={i} className={`${CARD} mb-2.5 flex items-center gap-1 pe-1`}>
          <button type="button" onClick={() => turn(i)} className="min-w-0 flex-1 px-3.5 py-3">
            <ChildCard child={c} right={<strong className="text-[17px] text-white">{summary(c).percent}%</strong>} />
          </button>
          <button type="button" aria-label={`${say(['Remove', 'إزالة'])}: ${c.name}`} onClick={() => setDrop(i)} className="flex h-11 w-11 items-center justify-center text-[#E3ECE9]">
            <Trash2 className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      ))}
      {others.length < 7 && (
        <button type="button" onClick={() => setAdd(true)} className={GOLD}>
          <Plus className="h-5 w-5" aria-hidden="true" /> {say(['Add Child', 'أضف طفلًا'])}
        </button>
      )}
      {others.length > 0 && <p className="mt-2 text-[14px] text-[#C3D4CE]">{say(['Tap a child to let them learn now.', 'اضغط على اسم الطفل ليبدأ التعلّم.'])}</p>}
    </>
  );
  return (
    <Screen tab="library" header={header}>
      <Hero src={parentsArt} className="h-[130px]" />
      <Tiles
        label={say(['Sections', 'الأقسام'])}
        value={tab}
        onChange={setTab}
        items={[
          ['overview', say(['Overview', 'نظرة عامة']), ChartNoAxesColumn],
          ['children', say(['Children', 'الأطفال']), Users],
          ['reports', say(['Reports', 'التقارير']), Trophy],
          ['settings', say(['Settings', 'الإعدادات']), Settings],
        ]}
      />
      {tab === 'overview' && (
        <>
          {list}
          <Heading>{say(['Learning Insights', 'نظرة على التعلّم'])}</Heading>
          <Row icon={BookOpenText} title={say(['Lessons done', 'دروس مكتملة'])} right={<bdi dir="ltr" className="text-[17px] font-bold text-[#FDE68A]">{child.lessons.length} / {LESSONS}</bdi>} />
          <Row icon={Target} title={say(['Surahs known by heart', 'سور محفوظة'])} right={<span className="text-[17px] font-bold text-[#FDE68A]">{sum.surahs.length}</span>} />
          <Row icon={Star} title={say(['Days in a row', 'أيام متتالية'])} right={<span className="text-[17px] font-bold text-[#FDE68A]">{sum.streak}</span>} />
        </>
      )}
      {tab === 'children' && (
        <>
          <img src={listeners} alt="" width={564} height={378} className="mx-auto mb-3 h-[150px] rounded-2xl object-cover" />
          {list}
        </>
      )}
      {tab === 'reports' && (
        <section className={`${GOLD_CARD} px-4 py-4`}>
          <ChildCard child={child} />
          <div className="mt-4">
            <Week kit={kit} child={child} />
          </div>
          <div className="mt-4">
            <Row icon={Award} title={say(['Progress & certificates', 'التقدّم والشهادات'])} onClick={() => go({ view: 'progress' })} />
          </div>
        </section>
      )}
      {tab === 'settings' && <Parents kit={kit} sum={sum} child={child} set={set} passed back={() => setTab('overview')} backLabel={say(['Overview', 'نظرة عامة'])} />}
      {kit.sound.failed && <NoSound />}
      {add && (
        <Sheet title={say(['Add Child', 'أضف طفلًا'])} onClose={() => setAdd(false)}>
          <label className="block text-[15px] text-white">
            {say(['Name shown to the child', 'الاسم الظاهر للطفل'])}
            <input value={name} maxLength={24} dir="auto" onChange={(e) => setName(e.target.value)} className={`${FIELD} mt-1.5`} />
          </label>
          <div className="my-4 flex gap-4">
            {[boy, girl].map((src, i) => (
              <button key={src} type="button" aria-pressed={isGirl === Boolean(i)} aria-label={i ? say(['Girl', 'بنت']) : say(['Boy', 'ولد'])} onClick={() => setGirl(Boolean(i))} className={`rounded-full border-4 ${isGirl === Boolean(i) ? 'border-[#FACC15]' : 'border-transparent opacity-60'}`}>
                <img src={src} alt="" className="h-[72px] w-[72px] rounded-full object-cover" />
              </button>
            ))}
          </div>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              setOthers([...others, { ...NEW, name: name.trim(), girl: isGirl, moved: true }]);
              setName('');
              setAdd(false);
            }}
            className={GOLD}
          >
            {say(['Add', 'أضف'])}
          </button>
        </Sheet>
      )}
      {drop !== null && others[drop] && (
        <Sheet title={say([`Remove ${others[drop].name}?`, `إزالة ${others[drop].name}؟`])} onClose={() => setDrop(null)}>
          <p className="mb-4 text-[16px] leading-relaxed text-[#E3ECE9]">{say(['All lessons, ayahs and badges of this child are deleted from this device. This cannot be undone.', 'تُحذف كل دروس هذا الطفل وآياته وأوسمته من هذا الجهاز، ولا يمكن التراجع.'])}</p>
          <button
            type="button"
            onClick={() => {
              setOthers(others.filter((_, k) => k !== drop));
              setDrop(null);
            }}
            className="flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#B91C1C] text-[16.5px] font-bold text-white"
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" /> {say(['Remove', 'إزالة'])}
          </button>
        </Sheet>
      )}
    </Screen>
  );
}
