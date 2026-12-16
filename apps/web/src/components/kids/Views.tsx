/** The children's page beside its dashboard: lesson lists, challenges, progress, rewards with certificates, and the parents' corner. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, Check, Lock, Medal, Play, Printer, ShieldCheck, Trophy } from 'lucide-react';
import { GREEN } from '../site/Board.tsx';
import { BIG, Card, SOFT, lessonTitle, type Kit } from './Lessons.tsx';
import { LEVELS, NEW, POINTS, SURAHS, dayKey, type Child, type MODULES, type Two, type summary } from './kids.ts';
import boy from '../../assets/kids/boy.webp';
import girl from '../../assets/kids/girl.webp';

type Summary = ReturnType<typeof summary>;
export interface PathStep {
  key: string;
  name: Two;
  have: number;
  of: number;
  done: boolean;
  here: boolean;
  locked: boolean;
}
interface Base {
  kit: Kit;
  back: () => void;
  backLabel: string;
}
const HEAD = 'mb-2 text-[17px] font-semibold text-white';
const POINT: Two = ['points', 'نقطة'];

function Bar({ value, of }: { value: number; of: number }) {
  return (
    <span aria-hidden="true" className="block h-2.5 overflow-hidden rounded-full bg-white/12">
      <span className="block h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width]" style={{ width: `${of ? (value / of) * 100 : 0}%` }} />
    </span>
  );
}

export function LessonList({ kit, mod, child, have, shut, onOpen, back, backLabel }: Base & { mod: (typeof MODULES)[number]; child: Child; have: number; shut: (i: number) => boolean; onOpen: (i: number) => void }) {
  const { say, digits } = kit;
  const all = Array.from({ length: mod.count }, (_, i) => i + 1);
  const first = all.find((i) => !child.lessons.includes(`${mod.key}-${i}`));
  return (
    <Card title={say(mod.name)} sub={`${digits(have)} ${say(['of', 'من'])} ${digits(mod.count)} ${say(['lessons completed', 'دروس مكتملة'])}`} back={back} backLabel={backLabel}>
      <Bar value={have} of={mod.count} />
      <ol className="mt-4 grid gap-3 sm:grid-cols-2">
        {all.map((i) => {
          const ok = child.lessons.includes(`${mod.key}-${i}`);
          const off = shut(i);
          return (
            <li key={i}>
              <button type="button" disabled={off} onClick={() => onOpen(i)} className={`flex w-full items-center gap-3 rounded-2xl border-2 px-3 py-3 text-start transition disabled:opacity-55 ${i === first ? 'border-[#34D399] bg-[#10B981]/15' : 'border-white/12 bg-white/5 enabled:hover:border-[#34D399]/70'}`}>
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg font-bold tabular-nums text-white ${ok ? 'bg-[#15803D]' : 'bg-white/15'}`}>
                  {ok ? <Check className="h-6 w-6" aria-label={say(['Completed', 'مكتمل'])} /> : off ? <Lock className="h-5 w-5" aria-hidden="true" /> : digits(i)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] text-[#B6C2CF]">{say(['Lesson', 'الدرس'])} {digits(i)}</span>
                  <span className={`block truncate text-white ${mod.key === 'alphabet' ? 'font-quran text-2xl leading-relaxed' : 'text-[17px] font-semibold'}`}>{lessonTitle(kit, mod.key, i)}</span>
                </span>
                {!off && <Play className="h-5 w-5 shrink-0 text-[#6EE7B7]" fill="currentColor" aria-hidden="true" />}
              </button>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export function Challenges({ kit, sum, back, backLabel }: Base & { sum: Summary }) {
  const { say, digits } = kit;
  return (
    <Card title={say(['Challenges', 'التحديات'])} sub={say([`Each one gives a badge and ${POINTS.badge} points`, `كل تحدٍّ يمنحك وسامًا و${digits(POINTS.badge)} نقطة`])} back={back} backLabel={backLabel}>
      <ul className="grid gap-3 sm:grid-cols-2">
        {sum.badges.map((b) => {
          const ok = b.have >= b.need;
          return (
            <li key={b.key} className={`flex items-center gap-3 rounded-2xl border-2 p-3.5 ${ok ? 'border-[#FACC15]/70 bg-[#FACC15]/12' : 'border-white/12 bg-white/5'}`}>
              <Trophy className={`h-10 w-10 shrink-0 ${ok ? 'text-[#FACC15]' : 'text-[#8FA0B5]'}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-[17px] font-bold text-white">{say(b.name)}</p>
                <p className="mb-2 text-[15px] text-[#D5DCE6]">{say(b.text)}</p>
                <Bar value={b.have} of={b.need} />
              </div>
              <span className="whitespace-nowrap text-[15px] tabular-nums text-white">{digits(b.have)} / {digits(b.need)}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

/** The last seven days, a bar for what was done on each. */
function Week({ kit, child }: { kit: Kit; child: Child }) {
  const { say, digits, ar } = kit;
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 6 + i);
    const x = child.days[dayKey(d)] ?? {};
    return { name: d.toLocaleDateString(ar ? 'ar' : 'en', { weekday: 'short' }), key: dayKey(d), n: (x.lessons ?? 0) + (x.practice ?? 0) + (x.ayahs ?? 0) + (x.games ?? 0) };
  });
  const top = Math.max(5, ...days.map((d) => d.n));
  return (
    <figure>
      <figcaption className="mb-2 text-[15px] text-[#C8D2DC]">{say(['Last 7 days: lessons, practice, ayahs and games', 'آخر ٧ أيام: الدروس والتدريب والآيات والألعاب'])}</figcaption>
      <ol className="grid h-[130px] grid-cols-7 items-end gap-2">
        {days.map((d) => (
          <li key={d.key} className="flex h-full min-w-0 flex-col items-center justify-end gap-1 text-[13px] text-[#E3E8EE]">
            <span className="tabular-nums">{digits(d.n)}</span>
            <span aria-hidden="true" className={`w-full max-w-12 rounded-t-lg ${d.n ? 'bg-gradient-to-t from-[#047857] to-[#34D399]' : 'bg-white/12'}`} style={{ height: `${Math.max(4, (d.n / top) * 80)}px` }} />
            <span className="max-w-full truncate">{d.name}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

export function Progress({ kit, sum, child, path, back, backLabel }: Base & { sum: Summary; child: Child; path: PathStep[] }) {
  const { say, digits } = kit;
  const rows = [...path.map((p) => ({ name: p.name, have: p.have, of: p.of })), { name: ['Practice', 'التدريب'] as Two, have: child.practice.length, of: SURAHS.length }];
  return (
    <Card title={say(['My Progress', 'تقدّمي'])} sub={`${digits(sum.points)} ${say(POINT)} · ${say(['Level', 'المستوى'])} ${digits(sum.level)} – ${say(LEVELS[sum.level - 1][1])}`} back={back} backLabel={backLabel}>
      <Week kit={kit} child={child} />
      <ul className="mt-5 flex flex-col gap-4">
        {rows.map((p) => (
          <li key={p.name[0]}>
            <p className="mb-1.5 flex justify-between text-[16px] text-white">
              <span>{say(p.name)}</span> <span className="tabular-nums">{digits(p.have)} / {digits(p.of)}</span>
            </p>
            <Bar value={p.have} of={p.of} />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Rewards({ kit, sum, child, path, back, backLabel }: Base & { sum: Summary; child: Child; path: PathStep[] }) {
  const { say, digits, ar } = kit;
  const [print, setPrint] = useState<PathStep | null>(null);
  useEffect(() => {
    if (!print) return;
    const done = () => setPrint(null);
    window.addEventListener('afterprint', done);
    const t = window.setTimeout(() => window.print(), 100);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('afterprint', done);
    };
  }, [print]);
  return (
    <Card title={say(['Rewards', 'مكافآتي'])} sub={`${digits(sum.points)} ${say(POINT)}`} back={back} backLabel={backLabel}>
      <h3 className={HEAD}>{say(['Badges', 'الأوسمة'])}</h3>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {sum.badges.map((b) => {
          const ok = b.have >= b.need;
          return (
            <li key={b.key} className={`flex flex-col items-center rounded-2xl border-2 px-2 py-3 text-center ${ok ? 'border-[#FACC15]/70 bg-[#FACC15]/12' : 'border-white/10 bg-white/[0.03]'}`}>
              <Award className={`h-11 w-11 ${ok ? 'text-[#FACC15]' : 'text-[#64748B]'}`} aria-hidden="true" />
              <span className="mt-1 text-[15px] font-semibold text-white">{say(b.name)}</span>
              <span className="text-[13px] leading-snug text-[#B6C2CF]">{ok ? say(['Earned!', 'حصلت عليه!']) : say(b.text)}</span>
            </li>
          );
        })}
      </ul>
      <h3 className={`${HEAD} mt-5`}>{say(['Certificates', 'الشهادات'])}</h3>
      <ul className="grid gap-x-6 sm:grid-cols-2">
        {path.map((c) => (
          <li key={c.key} className="flex min-h-[50px] items-center gap-2.5 border-b border-white/8 py-1.5 text-[15px] text-[#E9EEF3]">
            <Trophy className={`h-6 w-6 shrink-0 ${c.done ? 'text-[#FACC15]' : 'text-[#64748B]'}`} aria-hidden="true" />
            <span className="flex-1">{say(c.name)}</span>
            {c.done ? (
              <button type="button" onClick={() => setPrint(c)} className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-semibold ${GREEN}`}>
                <Printer className="h-4 w-4" aria-hidden="true" /> {say(['Print', 'اطبع'])}
              </button>
            ) : (
              <span className="tabular-nums text-[#B6C2CF]">{digits(c.have)} / {digits(c.of)}</span>
            )}
          </li>
        ))}
      </ul>
      <h3 className={`${HEAD} mt-5`}>{say(['Levels', 'المستويات'])}</h3>
      <ol className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {LEVELS.map(([from, label], i) => (
          <li key={from} aria-current={i + 1 === sum.level || undefined} className={`flex items-center gap-2.5 rounded-xl border-2 px-2.5 py-2 ${i + 1 === sum.level ? 'border-[#34D399] bg-[#10B981]/15' : 'border-white/10'}`}>
            <Medal className={`h-7 w-7 shrink-0 ${i + 1 <= sum.level ? 'text-[#FACC15]' : 'text-[#8FA0B5]'}`} aria-hidden="true" />
            <span className="leading-tight">
              <span className="block text-[15px] font-semibold text-white">{digits(i + 1)}. {say(label)}</span>
              <span className="text-[13px] tabular-nums text-[#C8D2DC]">{digits(from)} {say(POINT)}</span>
            </span>
          </li>
        ))}
      </ol>
      {print &&
        createPortal(
          <div className="print-sheet" data-no-translate dir={ar ? 'rtl' : 'ltr'}>
            <div style={{ border: '6px double #B8860B', borderRadius: 18, padding: '46px 30px', textAlign: 'center' }}>
              <p style={{ fontSize: 17, color: '#0B6B4F', fontWeight: 700 }}>Quran Studio</p>
              <h1 style={{ fontSize: 36, fontWeight: 800, margin: '14px 0 22px' }}>{say(['Certificate of Achievement', 'شهادة إنجاز'])}</h1>
              <p style={{ fontSize: 17 }}>{say(['This certificate is given to', 'تُمنح هذه الشهادة إلى'])}</p>
              <p style={{ fontSize: 32, fontWeight: 700, margin: '12px 0' }}>{child.name || '………………………'}</p>
              <p style={{ fontSize: 17 }}>{say(['for completing', 'لإكمال'])}</p>
              <p style={{ fontSize: 24, fontWeight: 700, margin: '10px 0 28px', color: '#0B6B4F' }}>{say(print.name)}</p>
              <p style={{ fontSize: 14, color: '#555' }}>{new Date().toLocaleDateString(ar ? 'ar' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })} · quranstudio.org/kids</p>
            </div>
          </div>,
          document.body,
        )}
    </Card>
  );
}

const ask = () => [6 + Math.floor(Math.random() * 4), 6 + Math.floor(Math.random() * 4)];
/** A sum that a small child cannot do yet, before the parents' page. */
function Gate({ kit, onPass }: { kit: Kit; onPass: () => void }) {
  const { say, digits } = kit;
  const [[a, b], setSum] = useState(ask);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  return (
    <form
      className="m-auto flex max-w-md flex-col items-center gap-3 py-10 text-center"
      onSubmit={(e) => {
        e.preventDefault();
        // Arabic keyboards type Arabic numerals.
        if (Number(value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))) === a * b) return onPass();
        setWrong(true);
        setValue('');
        setSum(ask());
      }}
    >
      <ShieldCheck className="h-14 w-14 text-[#34D399]" aria-hidden="true" />
      <h3 className="text-2xl font-bold text-white">{say(['For parents and guardians', 'للوالدين وأولياء الأمور'])}</h3>
      <label className="text-[17px] text-[#E3E8EE]" htmlFor="kids-gate">
        {say(['To go on, answer this:', 'للمتابعة أجب عن هذا السؤال:'])} <strong dir="ltr" className="whitespace-nowrap text-[#FDE68A]">{digits(a)} × {digits(b)} = ?</strong>
      </label>
      <input id="kids-gate" inputMode="numeric" autoComplete="off" value={value} onChange={(e) => setValue(e.target.value)} className="h-12 w-32 rounded-xl border border-white/25 bg-[#0B1A26] text-center text-xl text-white outline-none focus:border-[#34D399]" />
      {wrong && <p role="alert" className="text-[15px] text-[#FDE68A]">{say(['Not right. Here is a new one.', 'إجابة غير صحيحة. إليك سؤالًا آخر.'])}</p>}
      <button type="submit" className={BIG}>{say(['Open', 'فتح'])}</button>
    </form>
  );
}

export function Parents({ kit, sum, child, set, back, backLabel }: Base & { sum: Summary; child: Child; set: (f: (c: Child) => Child) => void }) {
  const { say, digits, ar, nameOf } = kit;
  const [open, setOpen] = useState(false);
  const [reset, setReset] = useState(false);
  const daily: Two = ['New ayahs a day', 'آيات جديدة كل يوم'];
  const picture: Two = ['Picture', 'الصورة'];
  return (
    <Card title={say(['Parent Dashboard', 'لوحة الوالدين'])} sub={say(['Your child’s learning on this device', 'تعلّم طفلك على هذا الجهاز'])} back={back} backLabel={backLabel}>
      {!open ? (
        <Gate kit={kit} onPass={() => setOpen(true)} />
      ) : (
        <>
          <Week kit={kit} child={child} />
          <p className="mt-3 text-[15px] leading-relaxed text-[#E3E8EE]">
            {say(['Known by heart', 'المحفوظ'])}: {sum.surahs.length ? sum.surahs.map(nameOf).join(ar ? '، ' : ', ') : say(['no full surah yet', 'لا سورة كاملة بعد'])} · {say(['Ayahs', 'الآيات'])}: {digits(sum.ayahs)}
          </p>
          <div className="mt-4 grid gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
            <label className="text-[15px] text-[#C8D2DC]">
              {say(['Name shown to the child', 'الاسم الظاهر للطفل'])}
              <input value={child.name} maxLength={24} onChange={(e) => set((c) => ({ ...c, name: e.target.value }))} className="mt-1.5 h-11 w-full rounded-xl border border-white/20 bg-[#0B1A26] px-3 text-base text-white outline-none focus:border-[#34D399]" />
            </label>
            <div role="group" aria-label={say(picture)} className="text-[15px] text-[#C8D2DC]">
              {say(picture)}
              <div className="mt-1.5 flex gap-3">
                {[boy, girl].map((src, i) => {
                  const on = Boolean(child.girl) === Boolean(i);
                  return (
                    <button key={src} type="button" aria-pressed={on} aria-label={i ? say(['Girl', 'بنت']) : say(['Boy', 'ولد'])} onClick={() => set((c) => ({ ...c, girl: Boolean(i) }))} className={`rounded-full border-4 ${on ? 'border-[#22C55E]' : 'border-white/15 opacity-70'}`}>
                      <img src={src} alt="" className="h-14 w-14 rounded-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>
            <div role="group" aria-label={say(daily)} className="text-[15px] text-[#C8D2DC]">
              {say(daily)}
              <div className="mt-1.5 flex gap-2">
                {[1, 3, 5, 10].map((n) => (
                  <button key={n} type="button" aria-pressed={child.goal === n} onClick={() => set((c) => ({ ...c, goal: n }))} className={`h-11 min-w-12 rounded-xl border text-base font-semibold tabular-nums text-white ${child.goal === n ? GREEN : 'border-white/20 bg-white/5'}`}>
                    {digits(n)}
                  </button>
                ))}
              </div>
            </div>
            <button type="button" role="switch" aria-checked={Boolean(child.ordered)} onClick={() => set((c) => ({ ...c, ordered: !c.ordered }))} className="flex items-center gap-3 text-start text-[15px] text-[#E9EEF3]">
              <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 ${child.ordered ? 'justify-end bg-[#16A34A]' : 'justify-start bg-white/20'}`}>
                <span className="h-6 w-6 rounded-full bg-white" />
              </span>
              <span>{say(['Step by step: the next lesson opens when the one before it is finished', 'خطوة بخطوة: يُفتح الدرس التالي بعد إكمال ما قبله'])}</span>
            </button>
          </div>
          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-[#34D399]/35 bg-[#10B981]/10 p-4 text-[15px] leading-relaxed text-[#E3E8EE]">
            <ShieldCheck className="mt-0.5 h-6 w-6 shrink-0 text-[#34D399]" aria-hidden="true" />
            <p>{say(['No account, no messages, no public names. The name and progress stay in this browser and are not sent to us. If the browser’s data is cleared, the progress is gone.', 'لا حساب ولا رسائل ولا أسماء علنية. يبقى الاسم والتقدّم في هذا المتصفح ولا يُرسلان إلينا. وإذا مُسحت بيانات المتصفح ضاع التقدّم.'])}</p>
          </div>
          <div className="mt-auto flex flex-wrap items-center gap-3 pt-5">
            {reset ? (
              <>
                <p className="text-[15px] text-[#FDE68A]">{say(['Delete the name and all progress? This cannot be undone.', 'هل تريد حذف الاسم وكل التقدّم؟ لا يمكن التراجع.'])}</p>
                <button
                  type="button" className="min-h-11 rounded-full bg-[#B91C1C] px-5 font-semibold text-white hover:bg-[#DC2626]"
                  onClick={() => {
                    set(() => ({ ...NEW, moved: true }));
                    setReset(false);
                  }}
                >
                  {say(['Delete', 'حذف'])}
                </button>
                <button type="button" onClick={() => setReset(false)} className={SOFT}>{say(['Keep', 'إبقاء'])}</button>
              </>
            ) : (
              <button type="button" onClick={() => setReset(true)} className={SOFT}>{say(['Start again from the beginning', 'البدء من جديد'])}</button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
