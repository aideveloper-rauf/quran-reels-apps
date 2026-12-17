/** The tasbih with golden beads (app designs 16 and 17). Same count as the counter on the computer; the day's total goes to the worship tracker. */
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { PHRASES } from '../../pages/DuasPages.tsx';
import { useLocalState } from '../site/PageKit.tsx';
import { dayKey } from './activity.ts';
import { NO_DAY, useWorship } from './prayer.ts';
import { Bar, CARD, GOLD_CARD, ON, useSay } from './ui.tsx';

const BEADS = 33;
export const DHIKR_GOAL = 100;

export function Tasbih({ choose = true }: { /** With the words to choose from. */ choose?: boolean }) {
  const { say, ar } = useSay();
  const [state, setState] = useLocalState('qs.tasbeeh', { phrase: 0, count: 0, target: 33 });
  const [log, setLog] = useWorship();
  const day = dayKey();
  const today = log[day]?.dhikr ?? 0;
  const add = (n: 1 | -1) => {
    if (n < 0 && !state.count) return;
    setState((s) => ({ ...s, count: s.count + n }));
    setLog((l) => ({ ...l, [day]: { ...(l[day] ?? NO_DAY), dhikr: Math.max(0, (l[day]?.dhikr ?? 0) + n) } }));
    if (n > 0) navigator.vibrate?.((state.count + 1) % state.target === 0 ? 120 : 12);
  };
  const phrase = PHRASES[state.phrase] ?? PHRASES[0];
  const round = state.count % state.target;
  const full = state.count > 0 && round === 0;
  const lit = full ? BEADS : Math.ceil((round / state.target) * BEADS);
  const side = 'flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full border border-[#B8923F] bg-black/25 text-white active:scale-95';
  return (
    <section className={`${GOLD_CARD} mb-3 px-4 pb-4 pt-3`}>
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-white">{say(['Tasbih Counter', 'عدّاد التسبيح'])}</h2>
        <button type="button" onClick={() => setState((s) => ({ ...s, count: 0 }))} className="flex min-h-10 items-center gap-1.5 text-[15px] text-[#FDE68A]">
          <RotateCcw className="h-4 w-4" aria-hidden="true" /> {say(['Reset', 'تصفير'])}
        </button>
      </div>
      <div className="flex items-center justify-between gap-1.5">
        <button type="button" onClick={() => add(-1)} aria-label={say(['One less', 'أنقص واحدة'])} className={side}>
          <Minus className="h-6 w-6" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => add(1)} aria-label={say([`Count. ${state.count}`, `عُدّ. ${state.count}`])} className="relative aspect-square min-w-0 max-w-[212px] flex-1 rounded-full active:scale-[0.98]">
          <svg viewBox="0 0 220 220" className="absolute inset-0 h-full w-full" aria-hidden="true">
            <defs>
              <radialGradient id="bead" cx="35%" cy="30%">
                <stop offset="0" stopColor="#FFF3B8" />
                <stop offset="0.45" stopColor="#F2B632" />
                <stop offset="1" stopColor="#8A5A0C" />
              </radialGradient>
              <radialGradient id="bead-lit" cx="35%" cy="30%">
                <stop offset="0" stopColor="#EAFFEF" />
                <stop offset="0.5" stopColor="#34D96B" />
                <stop offset="1" stopColor="#0B6B35" />
              </radialGradient>
            </defs>
            <circle cx="110" cy="106" r="88" fill="none" stroke="#9A6A14" strokeWidth="1.5" />
            {Array.from({ length: BEADS }, (_, i) => {
              const a = ((i + 0.5) / BEADS) * 2 * Math.PI + Math.PI / 2;
              return <circle key={i} cx={110 + 88 * Math.cos(a)} cy={106 + 88 * Math.sin(a)} r="7.6" fill={i < lit ? 'url(#bead-lit)' : 'url(#bead)'} />;
            })}
            <path d="M110 198v7" stroke="#F2B632" strokeWidth="3" />
            <path d="M104 204h12l3 14h-18z" fill="#F2B632" />
          </svg>
          <span className="absolute inset-0 flex flex-col items-center justify-center pb-2">
            <bdi dir="ltr" aria-live="polite" className="text-white">
              <strong className="text-[42px] leading-none tabular-nums">{full ? state.target : round}</strong>
              <span className="text-[20px] text-[#D5E2DE]"> / {state.target}</span>
            </bdi>
            <span lang="ar" dir="rtl" className="font-quran mt-2 max-w-[140px] text-[20px] leading-[1.7] text-[#FDE68A]">{phrase.a}</span>
            {!ar && <span className="text-[14px] text-[#E3ECE9]">{phrase.t}</span>}
          </span>
        </button>
        <button type="button" onClick={() => add(1)} aria-label={say(['One more', 'زد واحدة'])} className={side}>
          <Plus className="h-6 w-6" aria-hidden="true" />
        </button>
      </div>
      {choose && (
        <>
          <div role="group" aria-label={say(['Count to', 'العدد'])} className="mb-2.5 mt-1 flex justify-center gap-2">
            {[33, 99, 100].map((n) => (
              <button key={n} type="button" aria-pressed={state.target === n} onClick={() => setState((s) => ({ ...s, target: n, count: 0 }))} className={`h-10 min-w-16 rounded-full border text-[15px] font-semibold text-white ${state.target === n ? ON : 'border-white/20'}`}>
                {n}
              </button>
            ))}
          </div>
          <div role="group" aria-label={say(['Words', 'الذكر'])} className="grid grid-cols-2 gap-2">
            {PHRASES.map((p, i) => (
              <button key={p.t} type="button" aria-pressed={state.phrase === i} onClick={() => setState((s) => ({ ...s, phrase: i, count: 0 }))} className={`rounded-xl border px-2 pb-2 pt-1 text-center ${state.phrase === i ? ON : 'border-white/15 text-white'}`}>
                <span lang="ar" dir="rtl" className="font-quran block text-[18px] leading-[1.9] text-[#FDE68A]">{p.a}</span>
                {!ar && <span className="text-[13px]">{p.t}</span>}
              </button>
            ))}
          </div>
        </>
      )}
      <div className={choose ? `${CARD} mt-3 px-3.5 py-3` : 'mt-1'}>
        <p className="mb-1.5 flex justify-between text-[14.5px] text-white">
          {say(['Counted today', 'ذكر اليوم'])}
          <bdi dir="ltr">
            {today} / {DHIKR_GOAL}
          </bdi>
        </p>
        <Bar share={today / DHIKR_GOAL} label={say(['Counted today', 'ذكر اليوم'])} />
      </div>
    </section>
  );
}
