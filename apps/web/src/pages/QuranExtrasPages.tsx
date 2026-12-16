/**
 * Quiz (design 14) and Kids (design 15).
 * Quran text always comes from our verified edition; translations from the reader's sources.
 * Quiz questions are built from real data
 * (the 99 Names and the surah list), never invented.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Play, CheckCircle2, GraduationCap, Headphones, Layers, RotateCcw, Sparkles, Star, Trophy, XCircle } from 'lucide-react';
import type { QuranSurah } from '@quran-reels/shared-types';
import { api } from '../services/api.ts';
import { CONTAINER, Failed, GoldFrame, Loading, PageHero, PageShell, Panel, SourceNote, TileRow, useContent, useLocalState, type Tile } from '../components/site/PageKit.tsx';
import { setPageSeo } from '../seo.ts';
import { useLang } from '../site/lang.ts';

function useSurahs() {
  const [surahs, setSurahs] = useState<QuranSurah[]>([]);
  useEffect(() => {
    api.getSurahs().then((r) => setSurahs(r.surahs)).catch(() => undefined);
  }, []);
  return surahs;
}

// =====================================================================
// Quiz
// =====================================================================
interface Name {
  number: number;
  arabic: string;
  transliteration: string;
  english: string;
}
interface Question {
  prompt: string;
  arabic?: string;
  options: string[];
  answer: number;
  explain: string;
}
const shuffle = <T,>(a: T[]) => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
function build<T>(pool: T[], n: number, make: (item: T, others: T[]) => Question): Question[] {
  return shuffle(pool)
    .slice(0, n)
    .map((it) => make(it, shuffle(pool.filter((x) => x !== it)).slice(0, 3)));
}
function withOptions(right: string, wrong: string[], q: Omit<Question, 'options' | 'answer'>): Question {
  const options = shuffle([right, ...wrong]);
  return { ...q, options, answer: options.indexOf(right) };
}

const QUIZZES: Tile[] = [
  { key: 'names', label: '99 Names', arabic: 'الأسماء الحسنى', icon: Sparkles },
  { key: 'surah-meaning', label: 'Surah Meanings', arabic: 'معاني السور', icon: BookOpen },
  { key: 'surah-number', label: 'Surah Order', arabic: 'ترتيب السور', icon: Layers },
  { key: 'ayahs', label: 'Ayah Count', arabic: 'عدد الآيات', icon: Star },
];

export function QuizPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const surahs = useSurahs();
  const names = useContent<{ names: Name[] }>('/names');
  const { lang } = useLang();
  // The meaning quizzes ask for English meanings: on the Arabic site only the Arabic-friendly quizzes are offered.
  const quizzes = lang === 'ar' ? QUIZZES.filter((x) => x.key === 'surah-number' || x.key === 'ayahs') : QUIZZES;
  const [kind, setKind] = useState(lang === 'ar' ? 'surah-number' : 'names');
  const [round, setRound] = useState(0);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [best, setBest] = useLocalState<Record<string, number>>('qs.quiz.best', {});
  useEffect(() => setPageSeo({ title: 'Islamic Quiz — Test your knowledge | Quran Studio', description: 'Free quizzes on the 99 Names of Allah and the surahs of the Quran.', path: '/competitions' }), []);

  const questions = useMemo<Question[]>(() => {
    if (kind === 'names') {
      const pool = names.data?.names ?? [];
      return pool.length ? build(pool, 10, (n, o) => withOptions(n.english, o.map((x) => x.english), { prompt: 'What does this Name of Allah mean?', arabic: `${n.arabic} — ${n.transliteration}`, explain: `${n.transliteration}: ${n.english}.` })) : [];
    }
    if (!surahs.length) return [];
    if (kind === 'surah-meaning') return build(surahs, 10, (s, o) => withOptions(s.nameEnglish, o.map((x) => x.nameEnglish), { prompt: `What does the name “${s.nameTransliteration}” mean?`, arabic: s.nameArabic, explain: `Surah ${s.surahNumber}, ${s.nameTransliteration}: “${s.nameEnglish}”.` }));
    if (kind === 'surah-number') return build(surahs, 10, (s, o) => withOptions(String(s.surahNumber), o.map((x) => String(x.surahNumber)), { prompt: `Which number is Surah ${s.nameTransliteration} in the Quran?`, arabic: s.nameArabic, explain: `${s.nameTransliteration} is surah number ${s.surahNumber}.` }));
    const pool = surahs.filter((s, idx, all) => all.findIndex((x) => x.ayahCount === s.ayahCount) === idx);
    return build(pool, 10, (s, o) => withOptions(String(s.ayahCount), o.map((x) => String(x.ayahCount)), { prompt: `How many ayahs are in Surah ${s.nameTransliteration}?`, arabic: s.nameArabic, explain: `${s.nameTransliteration} has ${s.ayahCount} ayahs.` }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, round, names.data, surahs]);

  const restart = (k = kind) => {
    setKind(k);
    setRound((r) => r + 1);
    setI(0);
    setPicked(null);
    setScore(0);
  };
  const q = questions[i];
  const finished = questions.length > 0 && i >= questions.length;
  useEffect(() => {
    if (finished && score > (best[kind] ?? 0)) setBest((b) => ({ ...b, [kind]: score }));
  }, [finished, score, kind, best, setBest]);

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Quiz" title="Islamic" gold="Quiz" arabic="المسابقات" subtitle="Test and grow your knowledge with short quizzes built from the Quran and the 99 Names." icon={Trophy} />
      <TileRow tiles={quizzes} value={kind} onChange={(k) => restart(k)} label="Quizzes" />
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_320px]`}>
        <section className="rounded-2xl border border-[#D4AF6A]/30 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 sm:p-6">
          {!q && !finished && (names.loading || !surahs.length ? <Loading /> : names.error ? <Failed message={names.error} retry={names.retry} /> : null)}
          {q && !finished && (
            <>
              <div className="mb-3 flex items-center justify-between text-sm text-[#C8D2DC]">
                <span>
                  Question {i + 1} of {questions.length}
                </span>
                <span>Score: {score}</span>
              </div>
              <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-[#34D399]" style={{ width: `${(i / questions.length) * 100}%` }} />
              </div>
              <GoldFrame>
                <p className="text-center text-lg font-semibold text-white">{q.prompt}</p>
                {q.arabic && (
                  <p lang="ar" dir="rtl" className="mt-2 text-center font-quran text-3xl text-[#F5D27A]">
                    {q.arabic}
                  </p>
                )}
              </GoldFrame>
              <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                {q.options.map((o, k) => {
                  const state = picked === null ? '' : k === q.answer ? 'right' : k === picked ? 'wrong' : 'dim';
                  return (
                    <li key={o}>
                      <button
                        type="button"
                        disabled={picked !== null}
                        onClick={() => {
                          setPicked(k);
                          if (k === q.answer) setScore((s) => s + 1);
                        }}
                        className={`flex w-full items-center gap-2 rounded-xl border px-4 py-3 text-start text-[15px] transition ${
                          state === 'right' ? 'border-[#34D399] bg-[#10B981]/25 text-white' : state === 'wrong' ? 'border-rose-400 bg-rose-500/20 text-white' : state === 'dim' ? 'border-white/10 text-[#9FB0C2]' : 'border-white/15 bg-white/[0.03] text-white hover:border-[#D4AF6A]/60'
                        }`}
                      >
                        {state === 'right' && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#34D399]" aria-hidden="true" />}
                        {state === 'wrong' && <XCircle className="h-5 w-5 shrink-0 text-rose-300" aria-hidden="true" />}
                        {o}
                      </button>
                    </li>
                  );
                })}
              </ul>
              {picked !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-[#D5DCE6]" aria-live="polite">
                    {picked === q.answer ? 'Correct! ' : 'Not quite. '}
                    {q.explain}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setI((n) => n + 1);
                      setPicked(null);
                    }}
                    className="rounded-full bg-[#10B981] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0EA371]"
                  >
                    {i + 1 < questions.length ? 'Next question' : 'See result'}
                  </button>
                </div>
              )}
            </>
          )}
          {finished && (
            <div className="py-8 text-center">
              <Trophy className="mx-auto h-14 w-14 text-[#E9C46A]" aria-hidden="true" />
              <p className="mt-3 text-3xl font-bold text-white">
                {score} / {questions.length}
              </p>
              <p className="mt-1 text-[#C8D2DC]">{score === questions.length ? 'Masha Allah — a perfect score!' : score >= 7 ? 'Excellent work!' : 'Keep learning — try again.'}</p>
              <button type="button" onClick={() => restart()} className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#10B981] px-5 py-2 font-semibold text-white">
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> New questions
              </button>
            </div>
          )}
        </section>
        <aside className="flex flex-col gap-4">
          <Panel title="Your best scores" icon={Trophy}>
            <ul className="flex flex-col gap-1 text-sm">
              {QUIZZES.map((z) => (
                <li key={z.key} className="flex justify-between rounded-lg px-2 py-1.5 text-[#D5DCE6]">
                  {z.label} <span className="tabular-nums text-white">{best[z.key] !== undefined ? `${best[z.key]} / 10` : '—'}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-[11px] text-[#9FB0C2]">Saved on this device. Competitions with prizes will be announced here.</p>
          </Panel>
          <Panel title="Learn first" icon={GraduationCap}>
            <div className="flex flex-col gap-1.5 text-sm">
              <Link to="/ummah?t=names" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                The 99 Names of Allah →
              </Link>
              <Link to="/quran" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Browse the 114 surahs →
              </Link>
            </div>
            {kind === 'names' && <SourceNote sources={names.sources} />}
          </Panel>
        </aside>
      </div>
    </PageShell>
  );
}

// =====================================================================
// Kids
// =====================================================================
const KIDS_SURAHS = [1, 114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 97, 95, 94, 93];

export function KidsPage({ isAuthenticated }: { isAuthenticated: boolean }) {
  const { lang } = useLang();
  const surahs = useSurahs();
  const [learned, setLearned] = useLocalState<number[]>('qs.kids.learned', []);
  const duas = useContent<{ duas: { id: number; title: string; arabic: string; translation?: string; reference?: string }[] }>('/duas/food');
  const sleep = useContent<{ duas: { id: number; title: string; arabic: string; translation?: string; reference?: string }[] }>('/duas/sleep');
  useEffect(() => setPageSeo({ title: "Children's Quran — Learn short surahs | Quran Studio", description: 'Short surahs to learn and memorise, everyday duas and the 99 Names, for children and families.', path: '/kids/quran' }), []);
  const list = KIDS_SURAHS.map((n) => surahs.find((s) => s.surahNumber === n)).filter(Boolean) as QuranSurah[];
  const kidDuas = [...(duas.data?.duas.slice(0, 2) ?? []), ...(sleep.data?.duas.slice(0, 2) ?? [])];
  const colors = ['from-[#10B981]/30', 'from-[#6366F1]/30', 'from-[#F59E0B]/30', 'from-[#EC4899]/25', 'from-[#0EA5E9]/30'];

  return (
    <PageShell isAuthenticated={isAuthenticated}>
      <PageHero crumb="Kids" title="Children's" gold="Quran" arabic="قرآن الأطفال" subtitle="Short surahs to learn and memorise, everyday duas, and the beautiful Names of Allah — for young Muslims and their families." icon={GraduationCap} />
      <div className={`${CONTAINER} grid gap-4 py-5 lg:grid-cols-[minmax(0,1fr)_360px]`}>
        <Panel title="Short surahs to memorise" icon={Star} right={<span className="text-sm text-[#C8D2DC]">{learned.length} learned</span>}>
          {!list.length && <Loading />}
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {list.map((s, k) => (
              <li key={s.surahNumber} className={`rounded-2xl border border-white/10 bg-gradient-to-br ${colors[k % colors.length]} to-transparent p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-lg font-bold text-white">{s.nameTransliteration}</p>
                    <p className="text-sm text-[#D5DCE6]">
                      {lang === 'ar' ? `${s.ayahCount} ayahs` : `${s.nameEnglish} · ${s.ayahCount} ayahs`}
                    </p>
                  </div>
                  <span lang="ar" dir="rtl" className="font-quran text-2xl text-[#F5D27A]">
                    {s.nameArabic}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <Link to={`/quran/${s.surahNumber}`} className="inline-flex items-center gap-1.5 rounded-full bg-[#10B981] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#0EA371]">
                    <Headphones className="h-4 w-4" aria-hidden="true" /> Listen & read
                  </Link>
                  <button
                    type="button"
                    onClick={() => setLearned((l) => (l.includes(s.surahNumber) ? l.filter((x) => x !== s.surahNumber) : [...l, s.surahNumber]))}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm ${learned.includes(s.surahNumber) ? 'border-[#E9C46A] bg-[#E9C46A]/20 text-[#FDE68A]' : 'border-white/20 text-white hover:border-[#E9C46A]/60'}`}
                  >
                    <Star className={`h-4 w-4 ${learned.includes(s.surahNumber) ? 'fill-[#E9C46A] text-[#E9C46A]' : ''}`} aria-hidden="true" /> {learned.includes(s.surahNumber) ? 'Learned!' : 'I learned it'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <aside className="flex flex-col gap-4">
          <Panel title="Everyday duas" icon={Sparkles}>
            {(duas.loading || sleep.loading) && <Loading />}
            <ul className="flex flex-col gap-3">
              {kidDuas.map((d) => (
                <li key={d.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                  <p className="text-sm font-semibold text-white">{d.title}</p>
                  <p lang="ar" dir="rtl" className="mt-1 font-quran text-xl leading-loose text-[#F5F1E8]">
                    {d.arabic}
                  </p>
                  {d.translation && <p className="en-only text-sm text-[#C8D2DC]">{d.translation}</p>}
                </li>
              ))}
            </ul>
            <div className="mt-2">
              <SourceNote sources={duas.sources} />
            </div>
          </Panel>
          <Panel title="Play and learn" icon={Trophy}>
            <div className="flex flex-col gap-1.5 text-sm">
              <Link to="/competitions" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Take a quiz →
              </Link>
              <Link to="/ummah?t=names" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Learn the 99 Names →
              </Link>
              <Link to="/daily-adhkar" className="rounded-lg px-2 py-1.5 text-[#E9C46A] hover:bg-white/5">
                Morning and evening adhkar →
              </Link>
            </div>
          </Panel>
        </aside>
      </div>
    </PageShell>
  );
}
