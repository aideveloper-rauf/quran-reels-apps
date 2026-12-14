/**
 * Quran Studio dropdown: a branded replacement for <select> (the browser's own list ignores our
 * colours). Opens as a floating list on larger screens and as a bottom sheet on phones, with a
 * search box for long lists, full keyboard support and the listbox ARIA pattern.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  /** Smaller second line, e.g. a language or an English name. */
  hint?: string;
}

interface BrandSelectProps {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  /** Trigger classes. Defaults to a dark pill matching the reader controls. */
  className?: string;
  /** Custom trigger content (the default shows the selected label and a chevron). */
  children?: ReactNode;
  /** Show the search box. Defaults to lists longer than 10. */
  searchable?: boolean;
  placeholder?: string;
  /** Opens immediately (e.g. "Add surah"), and onClose fires when it closes. */
  autoOpen?: boolean;
  onClose?: () => void;
  disabled?: boolean;
}

const DEFAULT_TRIGGER =
  'flex w-full min-w-0 items-center gap-2 rounded-xl border border-slate-600/80 bg-[#06141A] px-3 py-2 text-start text-sm text-[#F5F1E8] transition hover:border-[#D4AF6A]/70 focus:outline-none focus-visible:border-[#D4AF6A] focus-visible:ring-2 focus-visible:ring-[#D4AF6A]/40 disabled:opacity-50';

export function BrandSelect({
  value,
  options,
  onChange,
  ariaLabel,
  className,
  children,
  searchable,
  placeholder = 'Search…',
  autoOpen = false,
  onClose,
  disabled,
}: BrandSelectProps) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState<{ left: number; top: number; width: number; maxHeight: number; above: boolean } | null>(null);
  const [sheet, setSheet] = useState(false);

  const selected = options.find((o) => o.value === value);
  const showSearch = searchable ?? options.length > 10;
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(q));
  }, [options, query]);

  const close = (focusTrigger = true) => {
    setOpen(false);
    setQuery('');
    onClose?.();
    if (focusTrigger) triggerRef.current?.focus();
  };

  const place = () => {
    const el = triggerRef.current;
    if (!el) return;
    const phone = window.innerWidth < 640;
    setSheet(phone);
    if (phone) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(Math.max(r.width, 280), window.innerWidth - 16);
    // A trigger on the right half opens towards the left (right edges aligned), so the menu stays
    // inside the panel it belongs to instead of running past it.
    const preferred = r.left + r.width / 2 > window.innerWidth / 2 ? r.right - width : r.left;
    const left = Math.min(Math.max(8, preferred), window.innerWidth - width - 8);
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12 > below && below < 260;
    const maxHeight = Math.min(380, Math.max(180, above ? r.top - 16 : below));
    setPos({ left, top: above ? r.top - 6 : r.bottom + 6, width, maxHeight, above });
  };

  const openMenu = () => {
    if (disabled) return;
    place();
    const i = options.findIndex((o) => o.value === value);
    setActive(Math.max(0, i));
    setOpen(true);
  };

  useEffect(() => {
    if (autoOpen) openMenu();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    if (showSearch && !sheet) searchRef.current?.focus();
    else listRef.current?.focus();
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'center' });
  }, [open, showSearch, sheet]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || document.getElementById(`${id}-menu`)?.contains(t)) return;
      close(false);
    };
    // Follow the trigger when the page (or a box containing it) scrolls. Scrolls elsewhere, such as
    // the menu's own list or the verse box following the recitation, must not touch the menu.
    const onMove = (e: Event) => {
      if (sheet) return;
      const t = e.target;
      if (e.type === 'scroll' && t !== document && t !== window && !(t instanceof Node && t.contains(triggerRef.current))) return;
      const r = triggerRef.current?.getBoundingClientRect();
      if (!r || r.bottom < 0 || r.top > window.innerHeight) close(false);
      else place();
    };
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sheet]);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (v: string) => {
    if (v !== value) onChange(v);
    close();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(filtered.length - 1, a + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActive(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setActive(filtered.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const o = filtered[active];
      if (o) choose(o.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  const list = (
    <ul
      ref={listRef}
      id={`${id}-list`}
      role="listbox"
      aria-label={ariaLabel}
      tabIndex={-1}
      aria-activedescendant={filtered[active] ? `${id}-opt-${active}` : undefined}
      onKeyDown={onKey}
      className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5 focus:outline-none [scrollbar-color:#D4AF6A55_transparent]"
    >
      {filtered.length === 0 && <li className="px-3 py-6 text-center text-sm text-[#8FA0B5]">No matches</li>}
      {filtered.map((o, i) => {
        const isSel = o.value === value;
        return (
          <li
            key={o.value}
            id={`${id}-opt-${i}`}
            data-index={i}
            role="option"
            aria-selected={isSel}
            onPointerMove={() => setActive(i)}
            onClick={() => choose(o.value)}
            className={`flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-sm transition ${
              i === active ? 'bg-[#10B981]/15 text-white' : 'text-[#E2E8F0]'
            } ${isSel ? 'font-semibold text-[#FDE68A]' : ''}`}
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate">{o.label}</span>
              {o.hint && <span className="block truncate text-xs font-normal text-[#8FA0B5]">{o.hint}</span>}
            </span>
            {isSel && <Check className="h-4 w-4 shrink-0 text-[#34D399]" />}
          </li>
        );
      })}
    </ul>
  );

  const searchBox = showSearch && (
    <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
      <Search className="h-4 w-4 shrink-0 text-[#8FA0B5]" />
      <input
        ref={searchRef}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={onKey}
        placeholder={placeholder}
        aria-label={`Search ${ariaLabel.toLowerCase()}`}
        aria-controls={`${id}-list`}
        className="min-w-0 flex-1 bg-transparent py-1 text-sm text-[#F5F1E8] placeholder:text-[#7E8EA1] focus:outline-none"
      />
    </div>
  );

  const menu = !open
    ? null
    : sheet
      ? createPortal(
          <div className="fixed inset-0 z-[80] flex items-end bg-black/60 backdrop-blur-sm" onClick={() => close(false)}>
            <div
              id={`${id}-menu`}
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[75vh] w-full flex-col rounded-t-3xl border-t border-[#10B981]/30 bg-gradient-to-b from-[#0C2226] to-[#07141A] pb-[env(safe-area-inset-bottom)] shadow-2xl"
            >
              <div className="flex items-center justify-between px-4 pb-2 pt-3">
                <span className="mx-auto h-1 w-10 rounded-full bg-white/20" aria-hidden="true" />
              </div>
              <div className="flex items-center justify-between px-4 pb-2">
                <p className="text-base font-bold text-[#F5F1E8]">{ariaLabel}</p>
                <button type="button" onClick={() => close()} aria-label="Close" className="rounded-full p-1.5 text-[#CBD5E1] hover:bg-white/10">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {searchBox}
              {list}
            </div>
          </div>,
          document.body,
        )
      : pos &&
        createPortal(
          <div
            id={`${id}-menu`}
            style={{ left: pos.left, width: pos.width, maxHeight: pos.maxHeight, ...(pos.above ? { bottom: window.innerHeight - pos.top } : { top: pos.top }) }}
            className="fixed z-[80] flex flex-col overflow-hidden rounded-2xl border border-[#10B981]/35 bg-[#081A1F]/98 shadow-[0_20px_60px_rgba(0,0,0,0.6)] backdrop-blur"
          >
            {searchBox}
            {list}
          </div>,
          document.body,
        );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? `${id}-list` : undefined}
        aria-label={ariaLabel}
        onClick={() => (open ? close() : openMenu())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            openMenu();
          }
        }}
        className={className ?? DEFAULT_TRIGGER}
      >
        {children ?? (
          <>
            <span className="min-w-0 flex-1 truncate">{selected?.label ?? placeholder}</span>
            <ChevronDown className={`h-4 w-4 shrink-0 text-[#CBD5E1] transition ${open ? 'rotate-180' : ''}`} />
          </>
        )}
      </button>
      {menu}
    </>
  );
}
