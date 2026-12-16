/**
 * The three-column board of the designed section pages (Duas, Daily Adhkar, Manzil, Qira'at): on a computer the side
 * columns end level with the middle one. The left column follows the middle's height and its list scrolls inside;
 * the right column's last panel grows. On a phone the middle comes first.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Minus, Plus, Search, type LucideIcon } from 'lucide-react';
import { CONTAINER } from './PageKit.tsx';

export const SCROLL = '[scrollbar-color:rgba(233,196,106,0.45)_transparent] [scrollbar-width:thin]';

export const GREEN = 'bg-gradient-to-b from-[#10B981] to-[#047857] text-white border-[#6EE7B7]/70 shadow-[0_0_18px_rgba(16,185,129,0.4)] hover:shadow-[0_0_28px_rgba(16,185,129,0.7)]';
/** A one-line panel above or below the main card. */
export const BAR = 'flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95';

export function ProgressLine({ icon: Icon, title, value, of, children }: { icon: LucideIcon; title: string; value: number; of: number; children?: ReactNode }) {
  const percent = of ? Math.round((value / of) * 100) : 0;
  return (
    <div className="min-w-0 flex-1 basis-[240px]">
      <h2 className="flex items-center gap-2.5 text-[17px] font-semibold text-white">
        <Icon className="h-6 w-6 text-[#FACC15]" aria-hidden="true" /> <span>{title}</span>
      </h2>
      <div role="progressbar" aria-label={title} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2.5 h-4 overflow-hidden rounded-full border border-white/20 bg-white/10">
        <div className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#34D399] transition-[width]" style={{ width: `${percent}%` }} />
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-[#E3E8EE]">{children}</div>
    </div>
  );
}

export function Board({ left, right, foot, children, flow }: { /** The left column has its own height, instead of following the middle. */ flow?: boolean; left: ReactNode; right: ReactNode; foot?: ReactNode; children: ReactNode }) {
  return (
    <div className={`${CONTAINER} grid gap-4 py-4 lg:grid-cols-[290px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)_330px]`}>
      <div className="order-2 min-w-0 lg:relative lg:order-none">
        <div className={`flex flex-col gap-4 ${flow ? 'h-full' : 'lg:absolute lg:inset-0'}`}>{left}</div>
      </div>
      <div className="order-1 flex min-w-0 flex-col gap-4 lg:order-none lg:min-h-[720px]">{children}</div>
      <div className="order-3 flex min-w-0 flex-col gap-4 md:grid md:grid-cols-2 lg:order-none lg:col-span-2 xl:col-span-1 xl:flex xl:[&>*:last-child]:flex-1">{right}</div>
      {foot && <div className="order-4 text-xs leading-relaxed text-[#9FB0C2] lg:order-none lg:col-span-2 xl:col-span-3">{foot}</div>}
    </div>
  );
}

/** A panel of the left column whose list takes the height that is left and scrolls inside. */
export function ListPanel({ title, icon: Icon, right, top, children }: { title: string; icon: LucideIcon; right?: ReactNode; /** Stays in place above the list. */ top?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 pe-2 shadow-[0_10px_40px_rgba(0,0,0,0.35)] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
      <div className="mb-3 flex items-center gap-2.5 pe-2">
        <Icon className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />
        <h2 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-white">{title}</h2>
        {right}
      </div>
      {top && <div className="mb-2 pe-2">{top}</div>}
      <div className={`max-h-[70vh] overflow-y-auto pe-2 lg:max-h-none lg:min-h-0 lg:flex-1 ${SCROLL}`}>{children}</div>
    </section>
  );
}

export function SearchBox({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  return (
    <label className="flex h-10 items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 focus-within:border-[#34D399]">
      <Search className="h-4 w-4 shrink-0 text-[#9FB0C2]" aria-hidden="true" />
      <input type="search" value={value} placeholder={label} aria-label={label} onChange={(e) => onChange(e.target.value)} className="w-full min-w-0 bg-transparent text-sm text-white outline-none placeholder:text-[#9FB0C2]" />
    </label>
  );
}

export interface FoldGroup {
  key: string;
  label: string;
  icon: LucideIcon;
  count: number | string;
}
interface FoldProps<T> {
  groups: FoldGroup[];
  active: string;
  /** Opens the group on the page. */
  onPick: (key: string) => void;
  items: (key: string) => T[];
  row: (item: T) => ReactNode;
  keyOf: (item: T) => string | number;
  empty: string;
  /** Called when a group is folded out, to load what is in it. */
  onOpen?: (key: string) => void;
}
const STEP = 40;

/** Categories that fold out with a + to show what is in them; one is open at a time. */
export function FoldList<T>({ groups, active, onPick, items, row, keyOf, empty, onOpen }: FoldProps<T>) {
  const [open, setOpen] = useState<string | null>(null);
  const [count, setCount] = useState(STEP);
  const box = useRef<HTMLDivElement>(null);
  const toggle = (key: string) => {
    setCount(STEP);
    if (key !== open) onOpen?.(key);
    setOpen((o) => (o === key ? null : key));
  };
  // The opened category moves to the top of the list, so its contents are in sight.
  useEffect(() => {
    if (!open) return;
    const head = box.current?.querySelector<HTMLElement>(`[data-fold="${open}"]`);
    const list = box.current?.parentElement;
    if (head && list && list.scrollHeight > list.clientHeight) list.scrollTo({ top: head.offsetTop - list.offsetTop, behavior: 'smooth' });
  }, [open]);
  return (
    <div ref={box} className="flex flex-col gap-1">
      {groups.map((g) => {
        const on = g.key === active;
        const isOpen = g.key === open;
        const list = isOpen ? items(g.key) : [];
        const Sign = isOpen ? Minus : Plus;
        return (
          <div key={g.key} data-fold={g.key}>
            <div className={`flex items-center rounded-xl border transition ${on ? 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 shadow-[0_0_16px_rgba(16,185,129,0.3)]' : 'border-transparent hover:bg-white/5'}`}>
              <button
                type="button"
                aria-current={on || undefined}
                onClick={() => {
                  onPick(g.key);
                  if (!isOpen) toggle(g.key);
                }}
                className="flex min-w-0 flex-1 items-center gap-2.5 py-2 ps-3 text-start text-[15px] text-[#E9EEF3]"
              >
                <g.icon className={`h-5 w-5 shrink-0 ${on ? 'text-white' : 'text-[#E9C46A]'}`} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{g.label}</span>
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-xs tabular-nums text-[#C8D2DC]">{g.count}</span>
              </button>
              <button type="button" aria-expanded={isOpen} aria-label={isOpen ? 'Close the list' : 'Show the list'} title={isOpen ? 'Close the list' : 'Show the list'} onClick={() => toggle(g.key)} className="mx-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/20 text-[#6EE7B7] hover:border-[#34D399] hover:bg-[#10B981]/20">
                <Sign className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {isOpen && (
              <div className="my-1.5 ms-3 border-s border-[#34D399]/35 ps-2">
                {list.length === 0 && <p className="px-1 py-2 text-sm text-[#9FB0C2]">{empty}</p>}
                <ul>
                  {list.slice(0, count).map((item) => (
                    <li key={keyOf(item)}>{row(item)}</li>
                  ))}
                </ul>
                {list.length > count && (
                  <button type="button" onClick={() => setCount((n) => n + STEP)} className="mt-1 w-full rounded-lg border border-[#34D399]/35 py-1.5 text-sm text-white hover:border-[#34D399]">
                    <span>Show more</span> <span className="tabular-nums text-[#A7F3D0]">({list.length - count})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
