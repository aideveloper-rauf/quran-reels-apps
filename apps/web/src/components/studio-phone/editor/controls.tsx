/** Small controls of the phone editor: slider, colours, chips, switches. */
import { useRef, type ReactNode } from 'react';
import { useLocal } from './stage.tsx';
import { BTN, ON_BTN } from './Pickers.tsx';

/** A slider of our own: the built-in one does not follow the finger in a turned screen on every phone. */
export function Slider({ label, value, min, max, step = 1, unit = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void }) {
  const local = useLocal();
  const bar = useRef<HTMLDivElement | null>(null);
  const on = useRef(false);
  const set = (e: { clientX: number; clientY: number }) => {
    if (!bar.current) return;
    const b = local.box(bar.current);
    const f = Math.max(0, Math.min(1, (local.point(e).x - b.left) / b.width));
    const v = Math.round((min + f * (max - min)) / step) * step;
    onChange(Number(Math.max(min, Math.min(max, v)).toFixed(3)));
  };
  const pct = ((Math.max(min, Math.min(max, value)) - min) / (max - min)) * 100;
  return (
    <div className="flex h-10 items-center gap-2.5">
      <span className="w-[92px] shrink-0 truncate text-[13px] text-white/85">{label}</span>
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onKeyDown={(e) => {
          const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? step : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -step : 0;
          if (d) onChange(Number(Math.max(min, Math.min(max, value + d)).toFixed(3)));
        }}
        onPointerDown={(e) => {
          on.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          set(e);
        }}
        onPointerMove={(e) => on.current && set(e)}
        onPointerUp={() => (on.current = false)}
        onPointerCancel={() => (on.current = false)}
        className="relative h-10 min-w-0 flex-1 outline-none"
        style={{ touchAction: 'none' }}
      >
        <span className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-white/20" />
        <span className="absolute left-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-[#F2C94C]" style={{ width: `${pct}%` }} />
        <span className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow" style={{ left: `${pct}%` }} />
      </div>
      <span className="w-11 shrink-0 text-end text-[12.5px] tabular-nums text-white/75">
        {Number(value.toFixed(2))}
        {unit}
      </span>
    </div>
  );
}

const SWATCHES = ['#F5F1E8', '#FFFFFF', '#F7E3A3', '#D4AF6A', '#FFD700', '#86EFAC', '#2DD4BF', '#7DD3FC', '#C4B5FD', '#FCA5A5', '#1A1405'];
export function Colours({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  const known = SWATCHES.some((c) => c.toLowerCase() === value.toLowerCase());
  return (
    <div className="flex h-10 items-center gap-2.5">
      <span className="w-[92px] shrink-0 truncate text-[13px] text-white/85">{label}</span>
      <div role="radiogroup" aria-label={label} className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-1 [scrollbar-width:none]">
        {SWATCHES.map((c) => (
          <button key={c} type="button" role="radio" aria-checked={c.toLowerCase() === value.toLowerCase()} aria-label={c} onClick={() => onChange(c)} className={`h-7 w-7 shrink-0 rounded-full border-2 ${c.toLowerCase() === value.toLowerCase() ? 'border-[#F2C94C] ring-2 ring-[#F2C94C]/50' : 'border-white/30'}`} style={{ background: c }} />
        ))}
        <label className={`relative h-7 w-7 shrink-0 overflow-hidden rounded-full border-2 ${known ? 'border-white/30' : 'border-[#F2C94C]'}`} style={{ background: known ? 'conic-gradient(red, yellow, lime, aqua, blue, magenta, red)' : value }}>
          <span className="sr-only">{label}: another colour</span>
          <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} onChange={(e) => onChange(e.target.value)} className="absolute -inset-2 h-12 w-12 cursor-pointer opacity-0" />
        </label>
      </div>
    </div>
  );
}

export function Chips<T extends string | number>({ label, value, items, onChange }: { label: string; value: T | null; items: Array<readonly [T, string]>; onChange: (v: T) => void }) {
  return (
    <div className="mb-1.5">
      <p className="mb-1 text-[12.5px] text-white/70">{label}</p>
      <div role="radiogroup" aria-label={label} className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
        {items.map(([k, text]) => (
          <button key={k} type="button" role="radio" aria-checked={k === value} onClick={() => onChange(k)} className={`${k === value ? ON_BTN : BTN} h-9 shrink-0 px-3 text-[13px]`}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex h-10 w-full items-center gap-2.5 text-start text-[13px]">
      <span className="min-w-0 flex-1 truncate text-white/85">{label}</span>
      <span aria-hidden="true" className={`relative h-6 w-11 shrink-0 rounded-full ${on ? 'bg-[#F2C94C]' : 'bg-white/20'}`}>
        <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
      </span>
    </button>
  );
}

export const Tabs = <T extends string>({ value, items, onChange, right }: { value: T; items: Array<readonly [T, string]>; onChange: (v: T) => void; right?: ReactNode }) => (
  <div className="mb-1.5 flex shrink-0 items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
    {items.map(([k, label]) => (
      <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={`${value === k ? ON_BTN : BTN} h-9 shrink-0 px-3 text-[13px] font-semibold`}>
        {label}
      </button>
    ))}
    {right}
  </div>
);
