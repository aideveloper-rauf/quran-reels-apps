/** Four small games of five questions each. Words and ayahs are our verified text, the sound is the recitation itself. */
import { useEffect, useState } from 'react';
import { ArrowRight, AudioLines, BookOpen, Loader2, PartyPopper, Puzzle, RotateCcw, Star, Type, Volume2, type LucideIcon } from 'lucide-react';
import { Loading } from '../site/PageKit.tsx';
import { BIG, Card, SOFT, SoundNote, type Kit } from './Lessons.tsx';
import { LETTERS, SURAHS, examplesOf, loadSurah, shuffle, type Example, type KidAyah, type Two } from './kids.ts';

export const GAMES: { key: string; name: Two; text: Two; icon: LucideIcon; look: string }[] = [
  { key: 'letter', name: ['Find the Letter', 'أين الحرف؟'], text: ['Read the name, tap the letter', 'اقرأ الاسم والمس الحرف'], icon: Type, look: 'from-[#8B5CF6] to-[#5B21B6]' },
  { key: 'word', name: ['Listen and Find', 'استمع واختر'], text: ['Hear a word, tap the same word', 'اسمع الكلمة والمسها'], icon: AudioLines, look: 'from-[#0EA5E9] to-[#075985]' },
  { key: 'surah', name: ['Which Surah?', 'ما السورة؟'], text: ['Hear an ayah, name its surah', 'اسمع الآية واختر سورتها'], icon: BookOpen, look: 'from-[#22C55E] to-[#166534]' },
  { key: 'order', name: ['Put in Order', 'رتّب الآية'], text: ['Tap the words of the ayah in order', 'المس كلمات الآية بترتيبها'], icon: Puzzle, look: 'from-[#F59E0B] to-[#B45309]' },
];
const ROUNDS = 5;

interface Question {
  options: string[];
  answer: number;
  /** Letter name to find. */
  name?: Two;
  word?: Example;
  ayah?: { surah: number; a: KidAyah };
}
/** Alike without its vowel signs and opening alif: too hard to tell apart by ear. */
const bare = (w: string) => w.replace(/[ً-ٰٟۖ-ۭ]/g, '').replace(/^ٱل/, '');

async function make(game: string): Promise<Question[]> {
  if (game === 'letter')
    return shuffle(LETTERS).slice(0, ROUNDS).map((l) => {
      const options = shuffle([l, ...shuffle(LETTERS.filter((x) => x !== l)).slice(0, 3)]).map((x) => x.ch);
      return { name: l.name, options, answer: options.indexOf(l.ch) };
    });
  if (game === 'word') {
    const all = [...new Map(LETTERS.flatMap((_, i) => examplesOf(`letter-${i}`)).map((x) => [bare(x[3]), x])).values()];
    return shuffle(all).slice(0, ROUNDS).map((x) => {
      const options = shuffle([x, ...shuffle(all.filter((y) => y !== x)).slice(0, 3)]);
      return { word: x, options: options.map((o) => o[3]), answer: options.indexOf(x) };
    });
  }
  const texts = await Promise.all(shuffle(SURAHS).slice(0, ROUNDS).map(loadSurah));
  return texts.map((t) => {
    if (game === 'surah') {
      const options = shuffle([t.surah, ...shuffle(SURAHS.filter((s) => s !== t.surah)).slice(0, 3)]);
      // In 109 two ayahs are the same; every ayah used here belongs to one surah only.
      return { ayah: { surah: t.surah, a: shuffle(t.ayahs.filter((a) => a.words.length > 1))[0] }, options: options.map(String), answer: options.indexOf(t.surah) };
    }
    const fit = t.ayahs.filter((a) => a.words.length >= 3 && a.words.length <= 7);
    return { ayah: { surah: t.surah, a: shuffle(fit.length ? fit : t.ayahs)[0] }, options: [], answer: 0 };
  });
}

/** The words of an ayah, to be tapped in their order. */
function Order({ kit, ayah, onEnd }: { kit: Kit; ayah: { surah: number; a: KidAyah }; onEnd: (right: boolean) => void }) {
  const [pool] = useState(() => shuffle(ayah.a.words));
  const [put, setPut] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [slip, setSlip] = useState(false);
  const tap = (id: number) => {
    const next = ayah.a.words[put.length];
    const word = ayah.a.words.find((w) => w.id === id)!;
    // The same word twice in an ayah: either one is right.
    if (word.text !== next.text) {
      setWrong(id);
      setSlip(true);
      window.setTimeout(() => setWrong(null), 500);
      return;
    }
    const all = [...put, id];
    setPut(all);
    if (all.length === ayah.a.words.length) {
      kit.sound.ayah1(ayah.surah, ayah.a.n);
      onEnd(!slip);
    }
  };
  return (
    <>
      <p lang="ar" dir="rtl" className="min-h-[92px] rounded-2xl border-2 border-dashed border-[#FACC15]/50 bg-black/25 px-4 py-2 text-center font-quran text-[30px] leading-[2.2] text-[#FDE68A] sm:text-[34px]">
        {put.map((id) => pool.find((w) => w.id === id)!.text).join(' ')}
      </p>
      <div className="mt-4 flex flex-wrap justify-center gap-2.5" dir="rtl">
        {pool.map((w) => (
          <button key={w.id} type="button" disabled={put.includes(w.id)} onClick={() => tap(w.id)} lang="ar" className={`rounded-2xl border-2 px-4 font-quran text-[28px] leading-[2.1] text-white transition disabled:opacity-20 ${wrong === w.id ? 'border-[#F87171] bg-[#EF4444]/30' : 'border-white/20 bg-white/8 hover:border-[#34D399]'}`}>
            {w.text}
          </button>
        ))}
      </div>
    </>
  );
}

function Play({ kit, game, onEnd, back }: { kit: Kit; game: (typeof GAMES)[number]; onEnd: (score: number) => void; back: () => void }) {
  const { say, sound, digits, nameOf } = kit;
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [round, setRound] = useState(0);
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  useEffect(() => {
    let alive = true;
    setQuestions(null);
    setFailed(false);
    setAt(0);
    setScore(0);
    setPicked(null);
    make(game.key).then((q) => alive && setQuestions(q)).catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [game.key, round]);
  const q = questions?.[at];
  const over = questions !== null && at >= questions.length;
  const hear = () => {
    if (q?.word) sound.word1(q.word[0], q.word[2]);
    else if (q?.ayah) sound.ayah1(q.ayah.surah, q.ayah.a.n);
  };
  const settle = (i: number, right: boolean) => {
    if (picked !== null) return;
    setPicked(i);
    if (right) setScore((s) => s + 1);
  };
  const next = () => {
    sound.stop();
    if (at + 1 >= ROUNDS) onEnd(score);
    setAt(at + 1);
    setPicked(null);
  };
  const right = picked !== null && (game.key === 'order' ? picked === 1 : picked === q?.answer);
  return (
    <Card title={say(game.name)} sub={say(game.text)} back={back} backLabel={say(['Back to the games', 'العودة إلى الألعاب'])}
      right={<span className="flex items-center gap-1" aria-label={`${digits(score)} / ${digits(ROUNDS)}`}>{Array.from({ length: ROUNDS }, (_, i) => <Star key={i} className="h-6 w-6 text-[#FACC15]" fill={i < score ? 'currentColor' : 'none'} aria-hidden="true" />)}</span>}
    >
      {failed ? (
        <div className="py-10 text-center">
          <p className="mb-3 text-white">{say(['The game could not be loaded.', 'تعذّر تحميل اللعبة.'])}</p>
          <button type="button" onClick={() => setRound((r) => r + 1)} className={SOFT}>{say(['Try again', 'حاول مرة أخرى'])}</button>
        </div>
      ) : over ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 py-8 text-center">
          <PartyPopper className="h-16 w-16 text-[#FACC15]" aria-hidden="true" />
          <p className="text-3xl font-bold text-white">{digits(score)} / {digits(ROUNDS)}</p>
          <p className="text-lg text-[#E3E8EE]">{score === ROUNDS ? say(['All correct! Ma sha Allah!', 'كلها صحيحة! ما شاء الله!']) : say(['Well done! Play again to get five stars.', 'أحسنت! العب مرة أخرى لتحصل على خمس نجوم.'])}</p>
          <button type="button" onClick={() => setRound((r) => r + 1)} className={BIG}><RotateCcw className="h-5 w-5" aria-hidden="true" /> {say(['Play again', 'العب مرة أخرى'])}</button>
        </div>
      ) : !q ? (
        <Loading />
      ) : (
        <>
          <p className="mb-3 text-[15px] text-[#C8D2DC]">{say(['Question', 'السؤال'])} {digits(at + 1)} {say(['of', 'من'])} {digits(ROUNDS)}</p>
          {q.name && <p className="mb-4 text-center text-4xl font-bold text-[#FDE68A]">{say(q.name)}</p>}
          {(q.word || q.ayah) && (
            <button type="button" onClick={hear} className={`${BIG} mx-auto mb-4`}>
              {sound.loading ? <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" /> : <Volume2 className="h-6 w-6" aria-hidden="true" />} {say(['Tap to listen', 'المس لتستمع'])}
            </button>
          )}
          {game.key === 'order' && q.ayah ? (
            <Order key={at} kit={kit} ayah={q.ayah} onEnd={(ok) => settle(ok ? 1 : 0, ok)} />
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4" dir={game.key === 'surah' ? undefined : 'rtl'}>
              {q.options.map((o, i) => {
                const look = picked === null ? 'border-white/20 bg-white/8 hover:border-[#34D399]' : i === q.answer ? 'border-[#34D399] bg-[#10B981]/35' : i === picked ? 'border-[#F87171] bg-[#EF4444]/30' : 'border-white/10 bg-white/5 opacity-50';
                return (
                  <button key={o} type="button" disabled={picked !== null} onClick={() => settle(i, i === q.answer)} className={`rounded-2xl border-2 px-3 py-2 text-white transition ${look}`}>
                    {game.key === 'surah' ? <span className="block py-3 text-xl font-bold">{nameOf(Number(o))}</span> : <span lang="ar" className={`font-quran ${game.key === 'letter' ? 'text-[52px] leading-[1.7]' : 'text-[32px] leading-[2.1]'}`}>{o}</span>}
                  </button>
                );
              })}
            </div>
          )}
          <SoundNote kit={kit} />
          <div aria-live="polite" className="mt-auto flex min-h-[72px] flex-wrap items-center justify-between gap-3 pt-5">
            {picked !== null && (
              <>
                <p className={`text-lg font-bold ${right ? 'text-[#6EE7B7]' : 'text-[#FDE68A]'}`}>{right ? say(['Correct! Well done!', 'صحيح! أحسنت!']) : say(['Good try! Look at the right answer.', 'محاولة جيدة! انظر إلى الإجابة الصحيحة.'])}</p>
                <button type="button" onClick={next} className={BIG}>{say(['Next', 'التالي'])} <ArrowRight className="h-5 w-5" aria-hidden="true" /></button>
              </>
            )}
          </div>
        </>
      )}
    </Card>
  );
}

export function Games({ kit, game, best, onOpen, onEnd }: { kit: Kit; game: string | null; best: Record<string, number>; onOpen: (key: string | null) => void; onEnd: (key: string, score: number) => void }) {
  const { say, digits } = kit;
  const g = GAMES.find((x) => x.key === game);
  if (g) return <Play key={g.key} kit={kit} game={g} onEnd={(s) => onEnd(g.key, s)} back={() => onOpen(null)} />;
  return (
    <div data-no-translate className="grid gap-4 sm:grid-cols-2">
      {GAMES.map((x) => (
        <button key={x.key} type="button" onClick={() => onOpen(x.key)} className={`flex items-center gap-4 rounded-2xl border border-white/25 bg-gradient-to-br p-5 text-start text-white transition hover:-translate-y-0.5 ${x.look}`}>
          <x.icon className="h-14 w-14 shrink-0" strokeWidth={1.6} aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-xl font-bold">{say(x.name)}</span>
            <span className="block text-[15px] leading-snug">{say(x.text)}</span>
            <span className="mt-2 flex gap-1" aria-label={`${say(['Best', 'أفضل نتيجة'])}: ${digits(best[x.key] ?? 0)} / ${digits(ROUNDS)}`}>
              {Array.from({ length: ROUNDS }, (_, i) => <Star key={i} className="h-5 w-5 text-[#FDE047]" fill={i < (best[x.key] ?? 0) ? 'currentColor' : 'none'} aria-hidden="true" />)}
            </span>
          </span>
        </button>
      ))}
    </div>
  );
}
