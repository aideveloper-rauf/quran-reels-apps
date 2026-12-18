/** Building blocks of the admin panel, in the look of the admin designs (deep navy, neon accents). */
import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUp, ArrowDown, LoaderCircle, type LucideIcon } from 'lucide-react';
import banner from '../assets/profile-banner.webp';

export const PANEL = 'rounded-2xl border border-[#33407A]/55 bg-gradient-to-b from-[#0E1631] to-[#0A1026] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.35)]';

export function Panel({ icon: Icon, title, note, more, right, children, className = '' }: { icon?: LucideIcon; title?: ReactNode; note?: string; more?: { to: string; label: string }; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`${PANEL} min-w-0 ${className}`}>
      {title && (
        <header className="mb-3 flex min-h-8 flex-wrap items-center gap-x-2.5 gap-y-2">
          {Icon && <Icon className="h-5 w-5 shrink-0 text-[#FACC15]" aria-hidden="true" />}
          <h2 className="min-w-0 truncate text-[17px] font-bold text-white">
            {title} {note && <span className="text-[13px] font-normal text-[#9AA8C7]">({note})</span>}
          </h2>
          <span className="flex-1" />
          {right}
          {more && (
            <Link to={more.to} className="flex shrink-0 items-center gap-1 text-[13.5px] text-[#D6DEF0] hover:text-[#F5D27A]">
              {more.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </header>
      )}
      {children}
    </section>
  );
}

export const TONES = {
  blue: 'from-[#2563EB] to-[#1E3A8A] text-[#BFDBFE]',
  violet: 'from-[#7C3AED] to-[#4C1D95] text-[#E9D5FF]',
  teal: 'from-[#0D9488] to-[#134E4A] text-[#99F6E4]',
  rose: 'from-[#BE123C] to-[#4C0519] text-[#FECDD3]',
  sky: 'from-[#0284C7] to-[#0C4A6E] text-[#BAE6FD]',
  amber: 'from-[#D97706] to-[#78350F] text-[#FDE68A]',
  green: 'from-[#16A34A] to-[#14532D] text-[#BBF7D0]',
  slate: 'from-[#475569] to-[#1E293B] text-[#E2E8F0]',
} as const;
export type Tone = keyof typeof TONES;

export function Stat({ icon: Icon, label, value, sub, trend, tone }: { icon: LucideIcon; label: string; value: ReactNode; sub?: string; trend?: { text: string; up: boolean; good?: boolean } | null; tone: Tone }) {
  return (
    <div className={`${PANEL} flex items-center gap-3.5 !p-3.5`}>
      <span className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gradient-to-b ${TONES[tone]} shadow-[0_0_18px_rgba(99,102,241,0.25)]`}>
        <Icon className="h-7 w-7" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-[14px] text-[#C9D3EA]">{label}</p>
        <p className="text-[26px] font-bold leading-tight tabular-nums text-white">{value}</p>
        {trend ? (
          <p className={`flex items-center gap-1 text-[13px] font-semibold ${(trend.good ?? trend.up) ? 'text-[#4ADE80]' : 'text-[#FB7185]'}`}>
            {trend.up ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />} {trend.text}{' '}
            <span className="font-normal text-[#8E9BBB]">vs previous 30 days</span>
          </p>
        ) : (
          sub && <p className="truncate text-[13px] text-[#8E9BBB]">{sub}</p>
        )}
      </div>
    </div>
  );
}

export function Banner({ icon: Icon, title, gold, sub, right }: { icon: LucideIcon; title: string; gold?: string; sub: string; right?: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#33407A]/55 bg-[#0A1026]">
      <img src={banner} alt="" className="absolute inset-0 h-full w-full object-cover object-right opacity-90" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0A1026] via-[#0A1026]/85 to-transparent" />
      <div className="relative flex min-h-[112px] flex-wrap items-center gap-4 px-5 py-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#FACC15]/50 bg-gradient-to-b from-[#3B2F0B] to-[#1A1405] text-[#FACC15] shadow-[0_0_22px_rgba(250,204,21,0.25)]">
          <Icon className="h-9 w-9" aria-hidden="true" />
        </span>
        <div className="min-w-[200px] flex-1 basis-[260px]">
          <h1 className="font-serif text-[26px] font-bold leading-tight text-white sm:text-[34px]">
            {title} {gold && <span className="text-[#F5C842]">{gold}</span>}
          </h1>
          <p className="text-[14px] text-[#E2E8F5] sm:text-[15px]">{sub}</p>
        </div>
        {right && <div className="w-full lg:w-auto">{right}</div>}
      </div>
    </div>
  );
}

export function Loading({ error, onRetry }: { error?: string | null; onRetry?: () => void }) {
  return (
    <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 text-[15px] text-[#C9D3EA]">
      {error ? (
        <>
          <p role="alert">{error}</p>
          {onRetry && (
            <button type="button" onClick={onRetry} className="rounded-full border border-white/25 px-4 py-1.5 text-white hover:border-[#F5D27A]">
              Try again
            </button>
          )}
        </>
      ) : (
        <LoaderCircle className="h-7 w-7 animate-spin text-[#A78BFA]" aria-label="Loading" />
      )}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-[14.5px] text-[#9AA8C7]">{children}</p>;
}

export function Pill({ on, children, onClick }: { on?: boolean; children: ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-9 shrink-0 rounded-full border px-4 text-[14px] font-medium ${on ? 'border-[#4ADE80]/80 bg-gradient-to-b from-[#16A34A] to-[#166534] text-white shadow-[0_0_14px_rgba(34,197,94,0.35)]' : 'border-white/15 bg-white/[0.03] text-[#D6DEF0] hover:border-white/35'}`}
    >
      {children}
    </button>
  );
}

export const BTN = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl border px-4 text-[14.5px] font-semibold text-white disabled:opacity-50';
export const BTN_VIOLET = `${BTN} border-[#A78BFA]/60 bg-gradient-to-b from-[#7C3AED] to-[#5B21B6] hover:brightness-110`;
export const BTN_GHOST = `${BTN} border-white/20 bg-white/[0.03] hover:border-white/40`;
export const INPUT = 'h-10 rounded-xl border border-white/15 bg-[#0B1330] px-3 text-[14.5px] text-white placeholder:text-[#7F8CAD] focus:border-[#A78BFA] focus:outline-none';

/** A ring of parts (donut), with the total in the middle. */
export function Ring({ parts, center, sub }: { parts: { value: number; color: string }[]; center: ReactNode; sub: string }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 52;
  const c = 2 * Math.PI * r;
  let at = 0;
  return (
    <div className="relative h-[150px] w-[150px] shrink-0">
      <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="65" cy="65" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="16" />
        {total > 0 &&
          parts.map((p, i) => {
            const len = (p.value / total) * c;
            const el = <circle key={i} cx="65" cy="65" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 1.5)} ${c}`} strokeDashoffset={-at} />;
            at += len;
            return el;
          })}
      </svg>
      <span className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[24px] font-bold text-white">{center}</span>
        <span className="text-[12.5px] text-[#C9D3EA]">{sub}</span>
      </span>
    </div>
  );
}

/** Smooth area lines for a few day-by-day series. */
export function Lines({ labels, series, height = 210 }: { labels: string[]; series: { name: string; color: string; values: number[] }[]; height?: number }) {
  const W = 760;
  const H = height;
  const pad = { l: 34, r: 10, t: 12, b: 26 };
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const top = max <= 4 ? 4 : Math.ceil(max / 4) * 4;
  const x = (i: number) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, labels.length - 1);
  const y = (v: number) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
  const step = Math.ceil(labels.length / 8);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={series.map((s) => s.name).join(', ')}>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <line x1={pad.l} x2={W - pad.r} y1={y((top * k) / 4)} y2={y((top * k) / 4)} stroke="rgba(255,255,255,0.07)" />
          <text x={pad.l - 6} y={y((top * k) / 4) + 4} textAnchor="end" fontSize="11" fill="#8E9BBB">
            {Math.round((top * k) / 4)}
          </text>
        </g>
      ))}
      {labels.map((l, i) =>
        (i % step === 0 && labels.length - 1 - i >= step / 2) || i === labels.length - 1 ? (
          <text key={l} x={x(i)} y={H - 6} textAnchor={i === labels.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'} fontSize="11" fill="#8E9BBB">
            {l}
          </text>
        ) : null,
      )}
      {series.map((s) => {
        const pts = s.values.map((v, i) => `${x(i)},${y(v)}`).join(' ');
        return (
          <g key={s.name}>
            <polygon points={`${x(0)},${y(0)} ${pts} ${x(s.values.length - 1)},${y(0)}`} fill={s.color} opacity="0.14" />
            <polyline points={pts} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
            {s.values.map((v, i) => (
              <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="#0A1026" stroke={s.color} strokeWidth="2">
                <title>{`${labels[i]}: ${v} ${s.name.toLowerCase()}`}</title>
              </circle>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export function Bar({ value, max, color }: { value: number; max: number; color: string }) {
  return (
    <span className="block h-2.5 w-full overflow-hidden rounded-full bg-white/8">
      <span className={`block h-full rounded-full ${color}`} style={{ width: `${max > 0 ? Math.max(value > 0 ? 3 : 0, (value / max) * 100) : 0}%` }} />
    </span>
  );
}

export function Initials({ name, className = 'h-9 w-9 text-[14px]' }: { name: string; className?: string }) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
  return <span className={`flex shrink-0 items-center justify-center rounded-full bg-gradient-to-b from-[#334155] to-[#1E293B] font-bold text-[#F5D27A] ring-2 ring-[#F5C842]/40 ${className}`}>{letters || '?'}</span>;
}
