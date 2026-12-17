/**
 * Shared building blocks for the public section pages (designs 00, 02, 09, 10, 16, 29…):
 * hero banner with breadcrumb and Arabic title, a row of category tiles, glass panels, the gold
 * ornamental frame, source notes, and a small cached fetcher for /api/v1/content.
 */
import { SiteTabBar } from '../mobile/MobileTabBar.tsx';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, House, Loader2, RefreshCw, type LucideIcon } from 'lucide-react';
import { SiteHeader } from './SiteHeader.tsx';
import { FinalCtaAndFooter } from '../home/FinalCtaAndFooter.tsx';
import { useLang } from '../../site/lang.ts';

export const CONTAINER = 'mx-auto w-full max-w-[1680px] px-3 sm:px-5';

// ---------- data ----------
export interface Source {
  name: string;
  url: string;
}
const cache = new Map<string, { data: unknown; sources: Source[] }>();

export async function fetchContent<T>(path: string): Promise<{ data: T; sources: Source[] }> {
  const hit = cache.get(path);
  if (hit) return hit as { data: T; sources: Source[] };
  const res = await fetch(`/api/v1/content${path}`, { headers: { Accept: 'application/json' } });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error?.message ?? 'This content is not available right now.');
  cache.set(path, body);
  return body;
}

export function useContent<T>(path: string | null) {
  const [state, setState] = useState<{ data: T | null; sources: Source[]; error: string | null; loading: boolean }>({
    data: null,
    sources: [],
    error: null,
    loading: Boolean(path),
  });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: null }));
    fetchContent<T>(path)
      .then((r) => alive && setState({ data: r.data, sources: r.sources, error: null, loading: false }))
      .catch((e: Error) => alive && setState({ data: null, sources: [], error: e.message, loading: false }));
    return () => {
      alive = false;
    };
  }, [path, attempt]);
  const retry = useCallback(() => setAttempt((a) => a + 1), []);
  return { ...state, retry };
}

/** Small persistent store in localStorage, for favourites, progress and counters. */
export function useLocalState<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  // Written at once, not while React works out the new state: a sheet that closes in the same click would lose it.
  const now = useRef(value);
  now.current = value;
  const set = useCallback(
    (next: T | ((prev: T) => T)) => {
      const v = typeof next === 'function' ? (next as (p: T) => T)(now.current) : next;
      now.current = v;
      try {
        localStorage.setItem(key, JSON.stringify(v));
      } catch {
        /* storage full or blocked */
      }
      setValue(v);
      queueMicrotask(() => window.dispatchEvent(new CustomEvent('qs-local', { detail: key })));
    },
    [key],
  );
  useEffect(() => {
    const on = (e: Event) => {
      if ((e as CustomEvent<string>).detail !== key) return;
      try {
        const raw = localStorage.getItem(key);
        if (raw) setValue(JSON.parse(raw) as T);
      } catch {
        /* ignore */
      }
    };
    window.addEventListener('qs-local', on);
    return () => window.removeEventListener('qs-local', on);
  }, [key]);
  return [value, set] as const;
}

export const todayKey = () => new Date().toISOString().slice(0, 10);

// ---------- layout ----------
export function PageShell({ isAuthenticated, children }: { isAuthenticated: boolean; children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#06101C] pb-[76px] text-[#F5F1E8] md:pb-0">
      <SiteHeader isAuthenticated={isAuthenticated} />
      <main>{children}</main>
      <FinalCtaAndFooter showCta={false} />
      <SiteTabBar />
    </div>
  );
}

export function PageHero({ crumb, title, gold, arabic, subtitle, icon: Icon }: { crumb: string; title: string; gold?: string; arabic?: string; subtitle: string; icon: LucideIcon }) {
  const { lang } = useLang();
  return (
    <section className="relative overflow-hidden border-b border-[#D4AF6A]/20 bg-[#07111F]">
      <img src="/images/home/hero.webp" alt="" aria-hidden="true" className="absolute inset-y-0 right-0 h-full w-full object-cover brightness-110 saturate-[1.15] sm:w-[62%] rtl:left-0 rtl:right-auto" />
      <div className="absolute inset-0 bg-gradient-to-r rtl:bg-gradient-to-l from-[#06101C] via-[#06101C]/92 to-[#06101C]/10" />
      <div className={`${CONTAINER} relative flex items-center gap-5 py-6 sm:py-8`}>
        <div className="hidden h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[#D4AF6A]/40 bg-[radial-gradient(circle,rgba(233,196,106,0.28),rgba(233,196,106,0.03)_70%)] shadow-[0_0_40px_rgba(233,196,106,0.25)] md:flex">
          <Icon className="h-11 w-11 text-[#F5D27A]" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <nav aria-label="Breadcrumb" className="mb-1.5 flex items-center gap-1.5 text-sm text-[#C8D2DC]">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-white">
              <House className="h-3.5 w-3.5" aria-hidden="true" /> Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="text-[#F5D27A]">{crumb}</span>
          </nav>
          {lang === 'ar' && arabic ? (
            <h1 data-no-translate className="bg-gradient-to-b from-[#FDE68A] to-[#C9962E] bg-clip-text py-1 font-quran text-[34px] font-bold leading-snug text-transparent sm:text-[48px]">
              {arabic}
            </h1>
          ) : (
          <h1 className="font-serif text-[30px] font-bold leading-tight text-white sm:text-[44px]">
            {title} {gold && <span className="bg-gradient-to-b from-[#FDE68A] to-[#C9962E] bg-clip-text text-transparent">{gold}</span>}{' '}
            {arabic && (
              <span lang="ar" dir="rtl" className="font-quran text-[0.7em] font-normal text-[#F5D27A]">
                ({arabic})
              </span>
            )}
          </h1>
          )}
          <p className="mt-1.5 max-w-xl text-[15px] text-[#D5DCE6] sm:text-base">{subtitle}</p>
        </div>
      </div>
    </section>
  );
}

export interface Tile {
  key: string;
  label: string;
  arabic?: string;
  icon: LucideIcon;
}
export function TileRow({ tiles, value, onChange, label, wide = false, tight = false }: { tiles: Tile[]; value: string; onChange: (k: string) => void; label: string; /** Icon beside the text. */ wide?: boolean; /** Many tiles: a small icon beside the text. */ tight?: boolean }) {
  // On the Arabic site the tile's Arabic name is its label, not a second line under it.
  const ar = useLang().lang === 'ar';
  return (
    <div className={`${CONTAINER} pt-4`}>
      <div role="tablist" aria-label={label} className="flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] xl:grid xl:overflow-visible" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }}>
        {tiles.map((t) => {
          const on = t.key === value;
          const Icon = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => onChange(t.key)}
              className={`flex shrink-0 items-center rounded-2xl border transition xl:min-w-0 ${tight ? 'min-w-[132px] justify-center gap-2 px-2.5 py-3 text-start' : wide ? 'min-w-[170px] justify-center gap-2.5 px-2 py-2.5' : 'min-w-[118px] flex-col gap-1 px-2 py-3 text-center'} ${
                on
                  ? 'border-[#34D399]/80 bg-gradient-to-b from-[#10B981]/45 to-[#065F46]/40 text-white shadow-[0_0_22px_rgba(16,185,129,0.35)]'
                  : 'border-white/10 bg-[#0B1A26]/80 text-[#E3E8EE] hover:border-[#D4AF6A]/50'
              }`}
            >
              <Icon className={`${wide ? 'h-8 w-8 shrink-0' : 'h-6 w-6'} ${on ? 'text-white' : 'text-[#E9C46A]'}`} aria-hidden="true" />
              <span className={tight ? '[&>span]:block' : wide ? 'flex flex-col items-center gap-0.5' : 'contents'}>
                <span className={`${wide ? 'text-[15px] xl:text-[14px] 2xl:text-[15px] xl:whitespace-nowrap' : 'text-[13px]'} font-semibold leading-tight`}>{(ar && t.arabic) || t.label}</span>
                {t.arabic && !ar && !tight && (
                  <span lang="ar" dir="rtl" className={`font-quran leading-tight ${wide ? 'text-[15px] text-[#E3E8EE]' : 'text-[13px] text-[#E9C46A]/90'}`}>
                    {t.arabic}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Panel({ title, icon: Icon, right, children, className = '' }: { title: string; icon?: LucideIcon; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/10 bg-gradient-to-b from-[#0C1C28]/95 to-[#08141E]/95 p-4 shadow-[0_10px_40px_rgba(0,0,0,0.35)] ${className}`}>
      <div className="mb-3 flex items-center gap-2.5">
        {Icon && <Icon className="h-5 w-5 shrink-0 text-[#E9C46A]" aria-hidden="true" />}
        <h2 className="min-w-0 flex-1 truncate text-[17px] font-semibold text-white">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

export function ListButton({ active, onClick, icon: Icon, label, count, sub }: { active?: boolean; onClick: () => void; icon?: LucideIcon; label: string; count?: number | string; sub?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'true' : undefined}
      className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm transition ${
        active ? 'border border-[#34D399]/70 bg-[#10B981]/20 text-white shadow-[0_0_14px_rgba(16,185,129,0.25)]' : 'border border-transparent text-[#D5DCE6] hover:bg-white/5'
      }`}
    >
      {Icon && <Icon className={`h-4.5 w-4.5 shrink-0 ${active ? 'text-[#6EE7B7]' : 'text-[#E9C46A]'}`} aria-hidden="true" />}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {sub && <span className="block truncate text-xs text-[#9FB0C2]">{sub}</span>}
      </span>
      {count !== undefined && <span className="shrink-0 rounded-full bg-white/8 px-2 py-0.5 text-xs tabular-nums text-[#C8D2DC]">{count}</span>}
    </button>
  );
}

/** The gold ornamental frame around featured text (designs 00, 09, 10). */
export function GoldFrame({ children, className = '' }: { children: ReactNode; className?: string }) {
  const corner = 'pointer-events-none absolute h-7 w-7 border-[#E9C46A]';
  return (
    <div className={`relative rounded-2xl border-2 border-[#D4AF6A]/70 bg-[#040B10] p-4 shadow-[inset_0_0_40px_rgba(0,0,0,0.6),0_0_24px_rgba(233,196,106,0.12)] sm:p-6 ${className}`}>
      <div className="pointer-events-none absolute inset-1.5 rounded-xl border border-[#D4AF6A]/25" />
      <span className={`${corner} left-1 top-1 rounded-tl-xl border-l-2 border-t-2`} />
      <span className={`${corner} right-1 top-1 rounded-tr-xl border-r-2 border-t-2`} />
      <span className={`${corner} bottom-1 left-1 rounded-bl-xl border-b-2 border-l-2`} />
      <span className={`${corner} bottom-1 right-1 rounded-br-xl border-b-2 border-r-2`} />
      <div className="relative">{children}</div>
    </div>
  );
}

export function SourceNote({ sources, extra }: { sources: Source[]; extra?: string }) {
  if (!sources.length && !extra) return null;
  return (
    <p className="text-xs text-[#9FB0C2]">
      {extra && <span>{extra} </span>}
      {sources.length > 0 && (
        <>
          Content provided by{' '}
          {sources.map((s, i) => (
            <span key={s.name}>
              {i > 0 && ', '}
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[#E9C46A] hover:underline">
                {s.name}
              </a>
            </span>
          ))}
          . <Link to="/content-sources" className="underline decoration-dotted hover:text-white">How we check content</Link>
        </>
      )}
    </p>
  );
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-10 text-sm text-[#9FB0C2]">
      <Loader2 className="h-5 w-5 animate-spin text-[#E9C46A]" aria-hidden="true" /> {label}
    </div>
  );
}

export function Failed({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-rose-400/30 bg-rose-950/20 px-4 py-8 text-center text-sm text-rose-100">
      {message}
      {retry && (
        <button type="button" onClick={retry} className="inline-flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-white hover:bg-white/10">
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> Try again
        </button>
      )}
    </div>
  );
}

export function MoreLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-sm font-semibold text-[#E9C46A] hover:text-[#FDE68A]">
      {children} <ChevronRight className="h-4 w-4" aria-hidden="true" />
    </Link>
  );
}

export const arabicCls = 'font-quran leading-[2] text-[#F5F1E8]';
