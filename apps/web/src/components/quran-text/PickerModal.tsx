/** A dialog for choosing: in the middle of a computer screen, a sheet from the bottom on phones. */
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { X, type LucideIcon } from 'lucide-react';

export function PickerModal({ title, sub, icon: Icon, close, onClose, wide = false, children }: { title: string; sub?: string; icon: LucideIcon; close: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onClose);
  done.current = onClose;
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    box.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        done.current();
      }
      if (e.key !== 'Tab' || !box.current) return;
      const all = [...box.current.querySelectorAll<HTMLElement>('button:not(:disabled),input,[tabindex="0"]')].filter((x) => x.offsetParent);
      const [first, last] = [all[0], all[all.length - 1]];
      const at = document.activeElement;
      if (e.shiftKey ? at === first || at === box.current : at === last) {
        e.preventDefault();
        (e.shiftKey ? last : first)?.focus();
      }
    };
    window.addEventListener('keydown', key, true);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener('keydown', key, true);
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  return createPortal(
    <div data-no-translate role="presentation" onClick={onClose} className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-6">
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#D4AF6A]/40 bg-gradient-to-b from-[#0C2622] to-[#06130F] text-[#F5F1E8] shadow-[0_30px_90px_rgba(0,0,0,0.7)] outline-none sm:max-h-[min(82dvh,720px)] sm:rounded-3xl ${wide ? 'sm:max-w-[820px]' : 'sm:max-w-[620px]'}`}
      >
        <span className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-white/25 sm:hidden" aria-hidden="true" />
        <div className="flex shrink-0 items-center gap-3 px-4 pb-3 pt-3 sm:px-5 sm:pt-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4AF6A]/40 bg-[#D4AF6A]/10 text-[#F5D27A]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-bold leading-tight text-white">{title}</h2>
            {sub && <p className="truncate text-[13px] text-[#A9BDB6]">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label={close} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 text-[#E5ECEA] hover:bg-white/10">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    // In full screen only what is inside the full-screen element is drawn.
    document.fullscreenElement ?? document.body,
  );
}
