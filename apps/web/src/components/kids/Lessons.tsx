/** Lessons of the children's page: letters, reading rules with example words, surahs to read, practise and memorise. */
import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Eye, EyeOff, Loader2, Play, Repeat, Square, Star, Volume2 } from 'lucide-react';
import { Failed, Loading } from '../site/PageKit.tsx';
import { GREEN } from '../site/Board.tsx';
import { AYAHS, LETTERS, PER_LESSON, sayLetter, QAIDA, READING, SURAHS, TAJWEED, examplesOf, useKidSurah, type Child, type Example, type ModuleKey, type Sound, type Two } from './kids.ts';

export interface Kit {
  say: (t: Two) => string;
  digits: (n: number | string) => string;
  ar: boolean;
  sound: Sound;
  nameOf: (surah: number) => string;
}
const BOX = 'rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 shadow-[0_10px_40px_rgba(0,0,0,0.35)]';
const ROUND = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full border transition';
export const BIG = `inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full border px-6 py-2.5 text-base font-bold ${GREEN}`;
export const SOFT = 'inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-white/8 px-5 py-2.5 text-[15px] font-semibold text-white hover:border-[#34D399]';

export function Card({ title, sub, back, backLabel, right, children }: { title: string; sub?: string; back: () => void; backLabel: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section data-no-translate className={`${BOX} flex flex-1 flex-col p-4 sm:p-5`}>
      <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-white/10 pb-4">
        <button type="button" onClick={back} aria-label={backLabel} title={backLabel} className={`${ROUND} border-white/20 bg-white/8 text-white hover:border-[#34D399]`}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <div className="min-w-0 flex-1 basis-[180px]">
          <h2 className="text-xl font-bold text-white sm:text-2xl">{title}</h2>
          {sub && <p className="text-[15px] text-[#C8D2DC]">{sub}</p>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

export function SoundNote({ kit }: { kit: Kit }) {
  if (!kit.sound.failed) return null;
  return <p role="alert" className="mt-3 rounded-xl border border-[#F59E0B]/50 bg-[#F59E0B]/15 px-3 py-2 text-[15px] text-[#FDE68A]">{kit.say(['The sound could not be played. Check the internet and tap again.', 'تعذّر تشغيل الصوت. تحقّق من الإنترنت ثم المس مرة أخرى.'])}</p>;
}

/** A word from the Quran that says itself when tapped. */
function WordTile({ kit, x }: { kit: Kit; x: Example }) {
  const { sound, nameOf, digits, say } = kit;
  const on = sound.key === `w${x[2]}`;
  return (
    <button
      type="button"
      onClick={() => sound.word1(x[0], x[2])}
      aria-label={`${say(['Listen', 'استمع'])}: ${x[3]}`}
      className={`flex min-w-0 flex-col items-center gap-1 rounded-2xl border-2 px-2 pb-2.5 pt-1 transition hover:-translate-y-0.5 ${on ? 'border-[#FACC15] bg-[#FACC15]/15' : 'border-white/12 bg-white/5 hover:border-[#34D399]'}`}
    >
      <span lang="ar" dir="rtl" className="font-quran text-[30px] leading-[2] text-white sm:text-[34px]">{x[3]}</span>
      <span className="flex items-center gap-1.5 text-[13px] text-[#C8D2DC]">
        {on && sound.loading ? <Loader2 className="h-4 w-4 animate-spin text-[#FACC15]" aria-hidden="true" /> : <Volume2 className={`h-4 w-4 ${on ? 'text-[#FACC15]' : 'text-[#6EE7B7]'}`} aria-hidden="true" />}
        {nameOf(x[0])} {digits(x[1])}
      </span>
    </button>
  );
}

function Letters({ kit, lesson }: { kit: Kit; lesson: number }) {
  const { say } = kit;
  const from = (lesson - 1) * PER_LESSON;
  const [at, setAt] = useState(0);
  const l = LETTERS[from + at];
  const Z = '‍';
  const forms: [Two, string][] = [
    [['Alone', 'منفرد'], l.ch],
    [['Start', 'أول الكلمة'], l.alone ? l.ch : l.ch + Z],
    [['Middle', 'وسطها'], l.alone ? Z + l.ch : Z + l.ch + Z],
    [['End', 'آخرها'], Z + l.ch],
  ];
  return (
    <>
      <div className="grid grid-cols-4 gap-2.5 sm:gap-4" dir="rtl">
        {LETTERS.slice(from, from + PER_LESSON).map((x, i) => (
          <button key={x.ch} type="button" aria-pressed={i === at} onClick={() => { setAt(i); sayLetter(x.ch); }} className={`flex flex-col items-center rounded-2xl border-2 pb-3 pt-1 transition ${i === at ? 'border-[#C4B5FD] bg-gradient-to-b from-[#8B5CF6]/55 to-[#5B21B6]/45' : 'border-white/12 bg-white/5 hover:border-[#C4B5FD]/70'}`}>
            <span lang="ar" className="font-quran text-[44px] leading-[1.7] text-white sm:text-[60px]">{x.ch}</span>
            <span className="text-[15px] font-semibold text-[#E9D5FF]">{say(x.name)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-2xl border border-[#C4B5FD]/35 bg-[#8B5CF6]/10 p-4">
        <p className="text-lg font-bold text-white">{say(l.name)}</p>
        <p className="text-[15px] text-[#E3E8EE]">{say(l.sound)}</p>
        <div className="mt-3 grid grid-cols-4 gap-2 text-center" dir="rtl">
          {forms.map(([name, shape]) => (
            <div key={name[0]} className="rounded-xl bg-black/25 pb-2">
              <span lang="ar" className="font-quran text-[34px] leading-[1.8] text-[#F5D27A]">{shape}</span>
              <span className="block text-[13px] text-[#C8D2DC]">{say(name)}</span>
            </div>
          ))}
        </div>
      </div>
      <h3 className="mb-2 mt-5 text-[17px] font-semibold text-white">{say(['Hear it in words of the Quran', 'اسمعه في كلمات من القرآن'])}</h3>
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4" dir="rtl">
        {examplesOf(`letter-${from + at}`).map((x) => <WordTile key={x[2]} kit={kit} x={x} />)}
      </div>
    </>
  );
}

function Rule({ kit, module, lesson }: { kit: Kit; module: 'qaida' | 'tajweed'; lesson: number }) {
  const { say } = kit;
  const s = (module === 'qaida' ? QAIDA : TAJWEED)[lesson - 1];
  return (
    <>
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4">
        {s.show.length > 0 && (
          <div className="flex flex-wrap gap-2 sm:gap-2.5" dir="rtl">
            {s.show.map((x) => <span key={x} lang="ar" className="flex min-w-11 items-center justify-center rounded-xl bg-black/30 px-2 font-quran text-[32px] sm:min-w-14 sm:px-3 sm:text-[36px] leading-[2] text-[#F5D27A]">{x}</span>)}
          </div>
        )}
        <p className="min-w-0 flex-1 basis-[220px] text-[17px] leading-relaxed text-white">{say(s.text)}</p>
      </div>
      <h3 className="mb-2 mt-5 text-[17px] font-semibold text-white">{say(['Read the word, then tap it to listen', 'اقرأ الكلمة ثم المسها لتسمعها'])}</h3>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-4" dir="rtl">
        {examplesOf(`${module}-${lesson}`).map((x) => <WordTile key={x[2]} kit={kit} x={x} />)}
      </div>
    </>
  );
}

/** A surah whose words light up as they are recited. `mode` decides what stands beside each ayah. */
export function SurahCards({ kit, surah, mode, child, know }: { kit: Kit; surah: number; mode: 'read' | 'practice' | 'memorize'; child: Child; know: (surah: number, ayah: number) => void }) {
  const { say, sound, digits } = kit;
  const { text, failed, retry } = useKidSurah(surah);
  const [times, setTimes] = useState(3);
  const [hide, setHide] = useState(false);
  if (failed) return <Failed message={say(['Could not load this surah.', 'تعذّر تحميل السورة.'])} retry={retry} />;
  if (!text) return <Loading />;
  const whole = sound.key === `s${surah}`;
  const known = child.ayahs[surah] ?? [];
  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2.5">
        <button type="button" onClick={() => (whole ? sound.stop() : sound.surah1(surah))} className={SOFT}>
          {whole && sound.loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : whole ? <Square className="h-4 w-4" fill="currentColor" aria-hidden="true" /> : <Play className="h-5 w-5" fill="currentColor" aria-hidden="true" />}
          {whole ? say(['Stop', 'إيقاف']) : say(['Listen to the surah', 'استمع إلى السورة'])}
        </button>
        {mode !== 'read' && (
          <div role="group" aria-label={say(['Repeat each ayah', 'تكرار كل آية'])} className="flex items-center gap-1.5 rounded-full border border-white/15 p-1.5">
            <Repeat className="mx-1.5 h-5 w-5 text-[#FACC15]" aria-hidden="true" />
            {[1, 3, 5, 7].map((n) => (
              <button key={n} type="button" aria-pressed={times === n} onClick={() => setTimes(n)} className={`h-9 min-w-9 rounded-full px-2 text-[15px] font-semibold tabular-nums ${times === n ? 'bg-[#10B981] text-white' : 'text-[#E3E8EE] hover:bg-white/10'}`}>
                {digits(n)}×
              </button>
            ))}
          </div>
        )}
        {mode === 'memorize' && (
          <button type="button" aria-pressed={hide} onClick={() => setHide(!hide)} className={SOFT}>
            {hide ? <Eye className="h-5 w-5" aria-hidden="true" /> : <EyeOff className="h-5 w-5" aria-hidden="true" />}
            {hide ? say(['Show the words', 'أظهر الكلمات']) : say(['Hide the words', 'أخفِ الكلمات'])}
          </button>
        )}
      </div>
      {text.bismillah && <p lang="ar" dir="rtl" className="mb-1 text-center font-quran text-[26px] leading-[2] text-[#F5D27A]">{text.bismillah}</p>}
      <ol className="flex flex-col gap-2.5">
        {text.ayahs.map((a) => {
          const key = `a${surah}:${a.n}`;
          const on = sound.key === key;
          const lit = on || (whole && sound.ayah === a.n);
          const has = known.includes(a.n);
          return (
            <li key={a.n} className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 px-3 py-1.5 sm:flex-nowrap ${lit ? 'border-[#34D399]/80 bg-[#10B981]/12' : 'border-white/10 bg-white/[0.04]'}`}>
              <p lang="ar" dir="rtl" className="order-1 w-full min-w-0 font-quran text-[28px] leading-[2.1] text-white sm:order-2 sm:w-auto sm:flex-1 sm:text-[32px]">
                {a.words.map((w) => {
                  const said = sound.word === w.id;
                  return (
                    <button key={w.id} type="button" onClick={() => sound.word1(surah, w.id)} className={`rounded-lg px-1 transition ${said ? 'bg-[#FACC15]/25 text-[#FDE047]' : 'hover:bg-white/10'} ${hide && !has && !said ? 'blur-[9px] hover:blur-none' : ''}`}>
                      {w.text}
                    </button>
                  );
                })}
              </p>
              <div className="order-2 flex items-center gap-2 sm:order-1">
                <button type="button" onClick={() => (on ? sound.stop() : sound.ayah1(surah, a.n, mode === 'read' ? 1 : times))} aria-label={`${on ? say(['Stop', 'إيقاف']) : say(['Listen', 'استمع'])} — ${say(['Ayah', 'الآية'])} ${digits(a.n)}`} className={`${ROUND} ${GREEN}`}>
                  {on && sound.loading ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" /> : on ? <Square className="h-4 w-4" fill="currentColor" aria-hidden="true" /> : <Play className="h-5 w-5" fill="currentColor" aria-hidden="true" />}
                </button>
                <span className="min-w-9 text-center text-[15px] tabular-nums text-[#C8D2DC]">{on && mode !== 'read' && sound.left > 0 ? `${digits(sound.left)}×` : digits(a.n)}</span>
              </div>
              {mode === 'memorize' && (
                <button type="button" aria-pressed={has} onClick={() => know(surah, a.n)} className={`order-3 ms-auto flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-[15px] font-semibold ${has ? 'border-[#FACC15]/80 bg-[#FACC15]/20 text-[#FDE68A]' : 'border-white/20 text-white hover:border-[#FACC15]/70'}`}>
                  <Star className="h-5 w-5" fill={has ? 'currentColor' : 'none'} aria-hidden="true" /> {has ? say(['I know it!', 'حفظتها!']) : say(['I know it', 'حفظتها'])}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

export function lessonTitle(kit: Pick<Kit, 'say' | 'digits' | 'nameOf'>, module: ModuleKey, lesson: number): string {
  if (module === 'alphabet') return LETTERS.slice((lesson - 1) * PER_LESSON, lesson * PER_LESSON).map((l) => l.ch).join(' ');
  if (module === 'reading') return kit.nameOf(READING[lesson - 1]);
  return kit.say((module === 'qaida' ? QAIDA : TAJWEED)[lesson - 1].title);
}

export function Lesson({ kit, module, name, count, lesson, child, know, onDone, onOpen, back }: {
  kit: Kit; module: ModuleKey; name: string; count: number; lesson: number; child: Child; know: (s: number, a: number) => void;
  onDone: () => void; onOpen: (lesson: number) => void; back: () => void;
}) {
  const { say, digits } = kit;
  const done = child.lessons.includes(`${module}-${lesson}`);
  return (
    <Card title={lessonTitle(kit, module, lesson)} sub={`${name} — ${say(['Lesson', 'الدرس'])} ${digits(lesson)} ${say(['of', 'من'])} ${digits(count)}`} back={back} backLabel={say(['Back to the lessons', 'العودة إلى الدروس'])}
      right={done ? <span className="flex items-center gap-1.5 rounded-full bg-[#10B981]/25 px-3 py-1.5 text-[15px] font-semibold text-[#A7F3D0]"><Check className="h-5 w-5" aria-hidden="true" /> {say(['Completed', 'مكتمل'])}</span> : undefined}
    >
      {module === 'alphabet' ? <Letters key={lesson} kit={kit} lesson={lesson} /> : module === 'reading' ? <SurahCards key={lesson} kit={kit} surah={READING[lesson - 1]} mode="read" child={child} know={know} /> : <Rule kit={kit} module={module} lesson={lesson} />}
      <SoundNote kit={kit} />
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-5">
        <button type="button" disabled={lesson === 1} onClick={() => onOpen(lesson - 1)} className={`${SOFT} disabled:invisible`}>
          <ArrowLeft className="h-5 w-5" aria-hidden="true" /> {say(['Back', 'السابق'])}
        </button>
        <button type="button" onClick={onDone} className={BIG}>
          {done ? (lesson < count ? say(['Next lesson', 'الدرس التالي']) : say(['All lessons', 'كل الدروس'])) : say(['I finished this lesson!', 'أكملت هذا الدرس!'])}
          {done ? <ArrowRight className="h-5 w-5" aria-hidden="true" /> : <Star className="h-5 w-5" fill="currentColor" aria-hidden="true" />}
        </button>
      </div>
    </Card>
  );
}

/** The fifteen surahs, with what is known of each. */
export function SurahGrid({ kit, child, mode, onPick }: { kit: Kit; child: Child; mode: 'practice' | 'memorize'; onPick: (s: number) => void }) {
  const { digits, nameOf, say } = kit;
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 2xl:grid-cols-5">
      {SURAHS.map((s) => {
        const have = child.ayahs[s]?.length ?? 0;
        const all = AYAHS[s];
        const full = mode === 'practice' ? child.practice.includes(s) : have >= all;
        const part = mode === 'practice' ? (full ? 1 : 0) : have / all;
        return (
          <li key={s}>
            <button type="button" onClick={() => onPick(s)} className={`flex h-full w-full flex-col items-center gap-1 rounded-2xl border-2 px-2 py-3 transition hover:-translate-y-0.5 ${full ? 'border-[#FACC15]/70 bg-[#FACC15]/12' : 'border-white/12 bg-white/5 hover:border-[#34D399]'}`}>
              <span className="flex items-center gap-1.5 text-[17px] font-bold text-white">{nameOf(s)} {full && <Star className="h-5 w-5 text-[#FACC15]" fill="currentColor" aria-hidden="true" />}</span>
              <span className="text-[14px] text-[#C8D2DC]">{mode === 'memorize' ? `${digits(have)} / ${digits(all)}` : digits(all)} {say(['ayahs', 'آيات'])}</span>
              <span aria-hidden="true" className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/12"><span className="block h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399]" style={{ width: `${part * 100}%` }} /></span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
