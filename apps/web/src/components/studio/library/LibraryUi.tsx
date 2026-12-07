import { useState, type ComponentType, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, LayoutGrid, List } from 'lucide-react';

/** Shared building blocks for the Templates, Media Library and My Exports pages. */

type IconType = ComponentType<{ className?: string }>;

export function LibraryHeader({ icon: Icon, title, subtitle, actions }: { icon: IconType; title: string; subtitle: string; actions?: ReactNode }) {
  return (
    <header className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-[#D4AF6A]/25 bg-gradient-to-r from-[#101C2C] via-[#0d1a2b] to-[#0b2421] px-4 py-3.5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10">
          <Icon className="h-6 w-6 text-[#D4AF6A]" />
        </span>
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F5F1E8]">{title}</h2>
          <p className="text-xs text-[#AAB5C3] sm:text-sm">{subtitle}</p>
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export interface CategoryTile {
  id: string;
  label: string;
  count: number;
  icon: IconType;
}

export function CategoryTiles({ tiles, active, onChange }: { tiles: CategoryTile[]; active: string; onChange: (id: string) => void }) {
  return (
    <div role="tablist" aria-label="Categories" className="flex gap-2 overflow-x-auto pb-1">
      {tiles.map(({ id, label, count, icon: Icon }) => {
        const on = id === active;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={on}
            onClick={() => onChange(id)}
            className={`flex min-w-[88px] shrink-0 flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-center transition ${
              on
                ? 'border-[#34D399] bg-gradient-to-b from-[#0D806A] to-[#0a5f50] text-white shadow-[0_0_18px_rgba(13,128,106,0.45)]'
                : 'border-[#D4AF6A]/20 bg-[#101C2C] text-[#D5DCE6] hover:border-[#D4AF6A]/55'
            }`}
          >
            <Icon className={`h-5 w-5 ${on ? 'text-white' : 'text-[#D4AF6A]'}`} />
            <span className="text-[11px] font-semibold leading-tight">{label}</span>
            <span className={`text-[10px] ${on ? 'text-white/85' : 'text-[#AAB5C3]'}`}>({count})</span>
          </button>
        );
      })}
    </div>
  );
}

export function FilterSelect<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<[T, string]>; onChange: (v: T) => void }) {
  return (
    <label className="flex items-center gap-1.5 rounded-xl border border-[#D4AF6A]/20 bg-[#101C2C] px-2.5 py-1.5 text-[11px] text-[#AAB5C3]">
      <span className="shrink-0">{label}:</span>
      <select value={value} onChange={(e) => onChange(e.target.value as T)} className="min-w-0 bg-transparent text-[11px] font-semibold text-[#F5F1E8] focus:outline-none">
        {options.map(([v, l]) => (
          <option key={v} value={v} className="bg-[#101C2C]">
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ViewToggle({ value, onChange }: { value: 'grid' | 'list'; onChange: (v: 'grid' | 'list') => void }) {
  return (
    <div className="flex overflow-hidden rounded-xl border border-[#D4AF6A]/20" role="group" aria-label="View mode">
      {(
        [
          ['grid', LayoutGrid],
          ['list', List],
        ] as const
      ).map(([v, Icon]) => (
        <button
          key={v}
          type="button"
          aria-label={`${v} view`}
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`p-2 ${value === v ? 'bg-[#0D806A] text-white' : 'bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'}`}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}

export function Pager({ page, totalPages, onPage, summary, right }: { page: number; totalPages: number; onPage: (p: number) => void; summary: string; right?: ReactNode }) {
  const pages: Array<number | '…'> = [];
  for (let p = 1; p <= totalPages; p += 1) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 2) pages.push(p);
    else if (pages[pages.length - 1] !== '…') pages.push('…');
  }
  const btn = 'flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs disabled:opacity-35';
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#D4AF6A]/20 bg-[#101C2C] px-3 py-2">
      <span className="text-xs text-[#AAB5C3]">{summary}</span>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="First page" disabled={page <= 1} onClick={() => onPage(1)} className={`${btn} border-[#D4AF6A]/20 text-[#D5DCE6]`}>
          <ChevronsLeft className="h-3.5 w-3.5" />
        </button>
        <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => onPage(page - 1)} className={`${btn} border-[#D4AF6A]/20 text-[#D5DCE6]`}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`e${i}`} className="px-1 text-xs text-[#AAB5C3]">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onPage(p)}
              className={`${btn} ${p === page ? 'border-[#34D399] bg-[#0D806A] font-bold text-white' : 'border-[#D4AF6A]/20 text-[#D5DCE6] hover:border-[#D4AF6A]'}`}
            >
              {p}
            </button>
          ),
        )}
        <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => onPage(page + 1)} className={`${btn} border-[#D4AF6A]/20 text-[#D5DCE6]`}>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        <button type="button" aria-label="Last page" disabled={page >= totalPages} onClick={() => onPage(totalPages)} className={`${btn} border-[#D4AF6A]/20 text-[#D5DCE6]`}>
          <ChevronsRight className="h-3.5 w-3.5" />
        </button>
      </div>
      {right ?? <span />}
    </div>
  );
}

export function DetailRow({ icon: Icon, label, value }: { icon: IconType; label: string; value: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-white/5 py-1.5 text-[11px] last:border-0">
      <span className="flex items-center gap-1.5 text-[#AAB5C3]">
        <Icon className="h-3.5 w-3.5 text-[#D4AF6A]/80" />
        {label}
      </span>
      <span className="text-right font-medium text-[#F5F1E8]">{value}</span>
    </div>
  );
}

export function Chip({ children, tone = 'muted' }: { children: ReactNode; tone?: 'muted' | 'green' | 'gold' | 'red' | 'blue' }) {
  const cls = {
    muted: 'border-white/15 bg-white/5 text-[#D5DCE6]',
    green: 'border-[#34D399]/50 bg-[#0D806A]/25 text-[#6ee7b7]',
    gold: 'border-[#D4AF6A]/55 bg-[#D4AF6A]/15 text-[#F2D899]',
    red: 'border-rose-400/50 bg-rose-500/15 text-rose-200',
    blue: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
  }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${cls}`}>{children}</span>;
}

export function formatBytes(bytes: number | null | undefined): string {
  if (!bytes || bytes <= 0) return '—';
  const u = ['B', 'KB', 'MB', 'GB', 'TB'];
  let i = 0;
  let v = bytes;
  while (v >= 1024 && i < u.length - 1) {
    v /= 1024;
    i += 1;
  }
  return `${v >= 10 || i === 0 ? v.toFixed(0) : v.toFixed(1)} ${u[i]}`;
}

export function formatDuration(ms: number | null | undefined): string {
  if (!ms || ms <= 0) return '—';
  const s = Math.round(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** Favourites stored per browser for things the server does not track (templates). */
export function useLocalFavorites(key: string): [Set<string>, (id: string) => void] {
  const [set, setSet] = useState<Set<string>>(() => {
    try {
      return new Set<string>(JSON.parse(window.localStorage.getItem(key) ?? '[]') as string[]);
    } catch {
      return new Set<string>();
    }
  });
  const toggle = (id: string) =>
    setSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      window.localStorage.setItem(key, JSON.stringify([...next]));
      return next;
    });
  return [set, toggle];
}
