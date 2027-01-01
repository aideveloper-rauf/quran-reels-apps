/**
 * The phone Studio is used sideways, like other video editors. When the phone is held upright the
 * whole screen is turned a quarter with CSS (Safari on iPhone cannot be told to turn by itself);
 * when the phone really is on its side nothing is turned.
 *
 * Inside a turned screen the finger's position must be turned too: use `useLocal()`.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';

export const PHONE_QUERY = '(pointer: coarse) and (max-height: 500px), (max-width: 767px)';

/** A phone, upright or on its side (a phone on its side is wider than the site's phone width). */
export function useIsPhone(): boolean {
  const [on, setOn] = useState(() => typeof window !== 'undefined' && window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY);
    const set = () => setOn(mq.matches);
    set();
    mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, []);
  return on;
}

export interface Point {
  x: number;
  y: number;
}
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** Screen positions as seen in the turned screen. Only differences between positions are meaningful. */
export const toLocal = (rotated: boolean, e: { clientX: number; clientY: number }): Point => (rotated ? { x: e.clientY, y: -e.clientX } : { x: e.clientX, y: e.clientY });
export const boxOf = (rotated: boolean, el: Element): Box => {
  const r = el.getBoundingClientRect();
  return rotated ? { left: r.top, top: -r.right, width: r.height, height: r.width } : { left: r.left, top: r.top, width: r.width, height: r.height };
};

const Rotated = createContext(false);
export const useRotated = () => useContext(Rotated);
export function useLocal() {
  const rotated = useRotated();
  return useMemo(() => ({ rotated, point: (e: { clientX: number; clientY: number }) => toLocal(rotated, e), box: (el: Element) => boxOf(rotated, el) }), [rotated]);
}

const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '');

/** The full screen of the phone Studio, always wider than high. */
export function LandscapeStage({ children }: { children: ReactNode }) {
  const [size, setSize] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const set = () => {
      // The keyboard makes the window low: that is not the phone being turned.
      if (!typing()) setSize({ w: window.innerWidth, h: window.innerHeight });
    };
    const late = () => window.setTimeout(set, 250);
    window.addEventListener('resize', set);
    window.addEventListener('orientationchange', late);
    window.addEventListener('focusout', late);
    const was = [document.documentElement.style.overflow, document.body.style.overflow, document.documentElement.style.overscrollBehavior];
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    return () => {
      window.removeEventListener('resize', set);
      window.removeEventListener('orientationchange', late);
      window.removeEventListener('focusout', late);
      [document.documentElement.style.overflow, document.body.style.overflow, document.documentElement.style.overscrollBehavior] = was;
    };
  }, []);
  const rotated = size.h > size.w;
  // Turned clockwise: the screen's top (camera, clock) is on the left, its bottom bar on the right.
  const safe = (side: 'top' | 'right' | 'bottom' | 'left') => `env(safe-area-inset-${side}, 0px)`;
  const edge = rotated ? { l: safe('top'), r: safe('bottom'), t: safe('right'), b: safe('left') } : { l: safe('left'), r: safe('right'), t: safe('top'), b: safe('bottom') };
  return (
    <Rotated.Provider value={rotated}>
      <div
        data-studio-stage={rotated ? 'turned' : 'plain'}
        className="fixed z-50 overflow-hidden bg-[#06100D] text-white"
        style={{
          top: 0,
          left: rotated ? size.w : 0,
          width: rotated ? size.h : size.w,
          height: rotated ? size.w : size.h,
          transform: rotated ? 'rotate(90deg)' : undefined,
          transformOrigin: '0 0',
          touchAction: 'manipulation',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          WebkitTouchCallout: 'none',
        }}
      >
        <div className="flex h-full w-full flex-col" style={{ paddingLeft: edge.l, paddingRight: edge.r, paddingTop: edge.t, paddingBottom: `calc(${edge.b} * 0.6)` }}>
          {children}
        </div>
      </div>
    </Rotated.Provider>
  );
}

/** The part of the window the keyboard leaves free. */
function useFreeArea() {
  const read = () => {
    const v = window.visualViewport;
    return { top: v?.offsetTop ?? 0, w: window.innerWidth, h: v?.height ?? window.innerHeight };
  };
  const [area, setArea] = useState(read);
  useEffect(() => {
    const v = window.visualViewport;
    const set = () => setArea(read());
    v?.addEventListener('resize', set);
    v?.addEventListener('scroll', set);
    window.addEventListener('resize', set);
    return () => {
      v?.removeEventListener('resize', set);
      v?.removeEventListener('scroll', set);
      window.removeEventListener('resize', set);
    };
  }, []);
  return area;
}

/**
 * Typing. The window lies the same way as the Studio. The phone's own keyboard follows the phone
 * and cannot be turned by a page, so the window fills exactly the room the keyboard leaves free.
 */
export function TypeSheet({ title, value, placeholder, maxLength = 120, multiline, onDone, onClose, done = 'Done' }: { title: string; value: string; placeholder?: string; maxLength?: number; multiline?: boolean; onDone: (v: string) => void; onClose: () => void; done?: string }) {
  const [v, setV] = useState(value);
  const rotated = useRotated();
  const area = useFreeArea();
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
  }, []);
  const field = 'w-full rounded-xl border border-white/20 bg-black/30 px-3.5 text-[17px] text-white outline-none focus:border-[#F2C94C]';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] bg-black/80" onClick={onClose}>
     <div className="fixed" style={rotated ? { top: area.top, left: area.w, width: area.h, height: area.w, transform: 'rotate(90deg)', transformOrigin: '0 0' } : { top: area.top, left: 0, width: area.w, height: area.h }}>
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onDone(v);
        }}
        className={rotated ? 'flex h-full flex-col bg-[#0B1F1A] pb-3 pe-4 pt-3 text-white' : 'mx-auto max-w-xl rounded-b-3xl border-b border-white/15 bg-[#0B1F1A] px-4 pb-4 text-white'}
        style={rotated ? { paddingLeft: 'calc(env(safe-area-inset-top, 0px) + 12px)' } : { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
      >
        <div className="mb-2.5 flex items-center gap-2">
          <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-full active:bg-white/10">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <h2 className="flex-1 truncate text-center text-[16px] font-semibold">{title}</h2>
          <button type="submit" className="flex h-11 items-center gap-1.5 rounded-full bg-[#F2C94C] px-4 text-[15px] font-bold text-[#1A1405]">
            <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> {done}
          </button>
        </div>
        {multiline ? (
          <textarea ref={ref} dir="auto" rows={3} value={v} maxLength={maxLength} placeholder={placeholder} aria-label={title} onChange={(e) => setV(e.target.value)} className={`${field} resize-none py-2.5 leading-relaxed ${rotated ? 'min-h-0 flex-1' : ''}`} />
        ) : (
          <input ref={ref} dir="auto" enterKeyHint="done" value={v} maxLength={maxLength} placeholder={placeholder} aria-label={title} onChange={(e) => setV(e.target.value)} className={`${field} h-12`} />
        )}
      </form>
     </div>
    </div>,
    document.body,
  );
}
