/** Plays one quiz or challenge: question, options, the source of the answer, and the result with the questions to look at again. */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, Clock, RotateCcw, Share2, Trophy, X, XCircle } from 'lucide-react';
import { GREEN } from '../site/Board.tsx';
import { Failed, Loading } from '../site/PageKit.tsx';
import type { Two } from '../media/media.ts';
import { useLang } from '../../site/lang.ts';
import { build, seeded, type Question } from './quiz.ts';

const time = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Source({ value }: { value: string }) {
  const ar = useLang().lang === 'ar';
  const h = /^([bm]):(\d+)@(\d+)$/.exec(value);
  const [s, a] = value.split(':');
  const label: Two = h ? (h[1] === 'b' ? [`Sahih Bukhari ${h[2]}`, `صحيح البخاري ${h[2]}`] : [`Sahih Muslim ${h[2]}`, `صحيح مسلم ${h[2]}`]) : [`Quran ${value}`, `القرآن ${value}`];
  return (
    <Link to={h ? `/hadith?book=sahih-${h[1] === 'b' ? 'bukhari' : 'muslim'}&at=${h[3]}` : `/quran/${s}?ayah=${a}`} target="_blank" className="inline-flex items-center gap-1.5 text-[#F5D27A] hover:underline">
      <BookOpen className="h-4 w-4" aria-hidden="true" /> {label[ar ? 1 : 0]}
    </Link>
  );
}

export interface Play {
  quiz: string;
  title: Two;
  count: number;
  /** The same seed gives the same questions. */
  seed?: string;
}
export function Player({ play, onDone, onClose }: { play: Play; onDone: (right: number, of: number, sec: number) => void; onClose: () => void }) {
  const ar = useLang().lang === 'ar';
  const say = (t: Two) => t[ar ? 1 : 0];
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [error, setError] = useState(false);
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [sec, setSec] = useState(0);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLElement>(null);
  const top = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    let alive = true;
    setQuestions(null);
    setError(false);
    setI(0);
    setPicked([]);
    setSec(0);
    build(play.quiz, play.count, play.seed ? seeded(play.seed) : Math.random, ar).then(
      (q) => alive && setQuestions(q),
      () => alive && setError(true),
    );
    box.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return () => {
      alive = false;
    };
  }, [play.quiz, play.seed, play.count, round, ar]);

  const total = questions?.length ?? 0;
  const over = total > 0 && i >= total;
  const right = questions ? picked.filter((p, n) => p === questions[n].right).length : 0;
  useEffect(() => {
    if (!total || over) return;
    const t = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [total, over]);

  const q = questions?.[i];
  const answer = picked[i];
  const choose = (k: number) => {
    if (answer !== undefined || !questions) return;
    setPicked((p) => [...p, k]);
  };
  const next = () => {
    if (i + 1 === total) onDone(right, total, sec);
    setI((n) => n + 1);
    requestAnimationFrame(() => top.current?.focus());
  };
  const result = `${say(play.title)}: ${right}/${total} · ${time(sec)}`;
  const share = async () => {
    const text = `${result} — Quran Studio`;
    const url = `${location.origin}/competitions`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setCopied(true);
      }
    } catch {
      /* closed by the visitor */
    }
  };

  return (
    <section ref={box} data-no-translate className="flex-1 scroll-mt-24 rounded-2xl border border-[#D4AF6A]/40 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 sm:p-6">
      <div className="mb-3 flex items-center gap-3">
        <Trophy className="h-6 w-6 shrink-0 text-[#FACC15]" aria-hidden="true" />
        <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-white">{say(play.title)}</h2>
        {total > 0 && (
          <span className="inline-flex items-center gap-1.5 text-sm tabular-nums text-[#D5DCE6]">
            <Clock className="h-4 w-4" aria-hidden="true" /> {time(sec)}
          </span>
        )}
        <button type="button" onClick={onClose} aria-label={say(['Close the quiz', 'إغلاق الاختبار'])} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white hover:border-[#D4AF6A]">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      {error && <Failed message={say(['The questions could not be loaded.', 'تعذّر تحميل الأسئلة.'])} retry={() => setRound((r) => r + 1)} />}
      {!questions && !error && <Loading label={say(['Preparing the questions…', 'جارٍ إعداد الأسئلة…'])} />}

      {q && !over && (
        <>
          <div className="mb-2 flex items-center justify-between text-sm text-[#C8D2DC]">
            <span>{say([`Question ${i + 1} of ${total}`, `السؤال ${i + 1} من ${total}`])}</span>
            <span>
              {say(['Correct', 'الصحيح'])}: <strong className="tabular-nums text-white">{right}</strong>
            </span>
          </div>
          <div className="mb-5 h-2 overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width]" style={{ width: `${((i + (answer === undefined ? 0 : 1)) / total) * 100}%` }} />
          </div>
          <div className="rounded-2xl border border-[#D4AF6A]/40 bg-[#081622] p-5 text-center">
            <h3 ref={top} tabIndex={-1} className="text-lg font-semibold leading-relaxed text-white outline-none sm:text-xl">
              {say(q.q)}
            </h3>
            {q.arabic && (
              <p lang="ar" dir="rtl" className="mt-3 font-quran text-[26px] leading-[2] text-[#F5D27A] sm:text-3xl sm:leading-[2]">
                {q.arabic}
              </p>
            )}
          </div>
          <ul className={`mt-4 grid gap-2.5 ${q.quran && q.options.some((o) => o[0].includes(' ')) ? '' : 'sm:grid-cols-2'}`}>
            {q.options.map((o, k) => {
              const state = answer === undefined ? '' : k === q.right ? 'right' : k === answer ? 'wrong' : 'dim';
              return (
                <li key={k}>
                  <button
                    type="button"
                    aria-disabled={answer !== undefined}
                    onClick={() => choose(k)}
                    className={`flex h-full min-h-[54px] w-full items-center gap-3 rounded-xl border px-4 py-2.5 text-start transition ${
                      state === 'right' ? 'border-[#34D399] bg-[#10B981]/25 text-white' : state === 'wrong' ? 'border-rose-400 bg-rose-500/20 text-white' : state === 'dim' ? 'border-white/10 text-[#9FB0C2]' : 'border-white/20 bg-white/[0.04] text-white hover:border-[#D4AF6A]'
                    }`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/25 text-sm tabular-nums">
                      {state === 'right' ? <CheckCircle2 className="h-5 w-5 text-[#34D399]" aria-label={say(['Correct answer', 'الإجابة الصحيحة'])} /> : state === 'wrong' ? <XCircle className="h-5 w-5 text-rose-300" aria-label={say(['Your answer', 'إجابتك'])} /> : k + 1}
                    </span>
                    <span lang={q.quran ? 'ar' : undefined} dir={q.quran ? 'rtl' : undefined} className={`flex-1 ${q.quran ? 'font-quran text-2xl leading-[1.9]' : 'text-base'}`}>
                      {say(o)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div aria-live="polite">
            {answer !== undefined && (
              <div className="mt-4 rounded-xl border border-white/12 bg-white/[0.04] p-3.5">
                {q.full && (
                  <p lang="ar" dir="rtl" className="mb-2 text-center font-quran text-2xl leading-[2] text-[#F5F1E8]">
                    {q.full}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[15px] text-white">
                    <strong className={answer === q.right ? 'text-[#6EE7B7]' : 'text-rose-200'}>{answer === q.right ? say(['Correct!', 'أحسنت!']) : say(['Not quite.', 'ليست صحيحة.'])}</strong>
                    {q.ref && <Source value={q.ref} />}
                  </p>
                  <button type="button" onClick={next} className={`inline-flex h-11 items-center gap-2 rounded-xl border px-6 font-bold ${GREEN}`}>
                    {i + 1 < total ? say(['Next question', 'السؤال التالي']) : say(['See result', 'النتيجة'])} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {over && questions && (
        <div className="py-3 text-center">
          <Trophy className="mx-auto h-16 w-16 text-[#FACC15]" aria-hidden="true" />
          <h3 ref={top} tabIndex={-1} className="mt-2 text-4xl font-bold tabular-nums text-white outline-none" dir="ltr">
            {right} / {total}
          </h3>
          <p className="mt-1 text-[#D5DCE6]">
            {right === total ? say(['Masha Allah, a perfect score!', 'ما شاء الله، نتيجة كاملة!']) : right >= total * 0.7 ? say(['Very good!', 'ممتاز!']) : say(['Keep learning and try again.', 'واصل التعلّم وحاول مرة أخرى.'])} · {time(sec)}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-3">
            {!play.seed && (
              <button type="button" onClick={() => setRound((r) => r + 1)} className={`inline-flex h-11 items-center gap-2 rounded-xl border px-5 font-bold ${GREEN}`}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> {say(['New questions', 'أسئلة جديدة'])}
              </button>
            )}
            <button type="button" onClick={() => void share()} className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/25 px-5 font-semibold text-white hover:border-[#D4AF6A]">
              <Share2 className="h-4 w-4" aria-hidden="true" /> {copied ? say(['Copied', 'نُسخ']) : say(['Share result', 'شارك النتيجة'])}
            </button>
            <button type="button" onClick={onClose} className="inline-flex h-11 items-center rounded-xl border border-white/25 px-5 font-semibold text-white hover:border-[#D4AF6A]">
              {say(['All quizzes', 'كل الاختبارات'])}
            </button>
          </div>
          {right < total && (
            <div className="mt-6 text-start">
              <h4 className="mb-2 font-semibold text-white">{say(['Look at these again', 'راجع هذه الأسئلة'])}</h4>
              <ul className="space-y-2">
                {questions.map((x, n) =>
                  picked[n] === x.right ? null : (
                    <li key={n} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
                      <p className="text-[#E3E8EE]">{say(x.q)}</p>
                      {x.arabic && (
                        <p lang="ar" dir="rtl" className="font-quran text-xl leading-[1.9] text-[#F5D27A]">
                          {x.full ?? x.arabic}
                        </p>
                      )}
                      <p className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[#6EE7B7]">
                        <span lang={x.quran ? 'ar' : undefined} dir={x.quran ? 'rtl' : undefined} className={x.quran ? 'font-quran text-xl leading-[1.9]' : ''}>
                          {say(x.options[x.right])}
                        </span>
                        {x.ref && <Source value={x.ref} />}
                      </p>
                    </li>
                  ),
                )}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
