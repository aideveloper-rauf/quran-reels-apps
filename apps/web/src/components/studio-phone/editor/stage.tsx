/**
 * The phone Studio is used sideways, like other video editors. When the phone is held upright the
 * whole screen is turned a quarter with CSS (Safari on iPhone cannot be told to turn by itself);
 * when the phone really is on its side nothing is turned.
 *
 * Inside a turned screen the finger's position must be turned too: use `useLocal()`.
 */
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { Check, ClipboardPaste, Keyboard as KeyboardIcon, Smartphone, X } from 'lucide-react';
import { beforeCursor, Keyboard, type KeyPage } from './Keyboard';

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

/** The phone's keyboard may be open (never for a box that uses our own keys). */
const typing = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? '') && (document.activeElement as HTMLElement).inputMode !== 'none';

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

/** Which keyboard was used last: our own sideways one (English or Arabic) or the phone's. */
const KEYS = 'qs.studio.keyboard';
const lastKeys = (): 'en' | 'ar' | 'phone' => {
  try {
    const k = localStorage.getItem(KEYS);
    if (k === 'en' || k === 'ar' || k === 'phone') return k;
  } catch {
    /* private mode */
  }
  return document.documentElement.lang === 'ar' ? 'ar' : 'en';
};
const keepKeys = (k: string) => {
  try {
    localStorage.setItem(KEYS, k);
  } catch {
    /* private mode */
  }
};

/**
 * Typing. The phone's own keyboard follows the phone and cannot be turned by a page, so text and keys
 * always lie the same way: sideways with the Studio's own keyboard, or both upright with the phone's.
 */
export function TypeSheet({ title, value, placeholder, maxLength = 120, multiline, link, number, onDone, onClose, done = 'Done' }: { title: string; value: string; placeholder?: string; maxLength?: number; multiline?: boolean; /** An address or a name: no capital letter at the start. */ link?: boolean; /** Opens with the digits. */ number?: boolean; onDone: (v: string) => void; onClose: () => void; done?: string }) {
  const [v, setV] = useState(value);
  const turned = useRotated();
  const area = useFreeArea();
  const [phoneKeys, setPhoneKeys] = useState(() => lastKeys() === 'phone');
  const [page, setPageNow] = useState<KeyPage>(() => (number ? 'num' : !link && lastKeys() === 'ar' ? 'ar' : 'en'));
  const [note, setNote] = useState('');
  const own = turned && !phoneKeys;
  const ref = useRef<HTMLTextAreaElement>(null);
  const cursor = useRef<number | null>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.select();
  }, []);
  // After a key of ours the cursor stands behind the new letter.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || cursor.current === null) return;
    if (document.activeElement !== el) el.focus({ preventScroll: true });
    el.setSelectionRange(cursor.current, cursor.current);
    if (cursor.current === v.length) el.scrollTop = el.scrollHeight;
    cursor.current = null;
  }, [v]);
  const clean = (t: string) => (multiline ? t : t.replace(/\s*\n\s*/g, ' '));
  const put = (from: number, to: number, text: string) => {
    const now = ref.current!.value;
    const add = text.slice(0, Math.max(0, maxLength - (now.length - (to - from))));
    cursor.current = from + add.length;
    setV(now.slice(0, from) + add + now.slice(to));
  };
  const onKey = (k: string) => {
    const el = ref.current;
    if (!el) return;
    setNote('');
    const [a, b] = [el.selectionStart, el.selectionEnd];
    if (k === 'back') {
      const n = a === b ? beforeCursor(el.value.slice(0, a)) : 0;
      if (a !== b || n) put(a - n, b, '');
    } else if (k === 'enter') {
      if (multiline) put(a, b, '\n');
      else onDone(el.value);
    } else put(a, b, k);
  };
  const setPage = (p: KeyPage) => {
    setPageNow(p);
    if (p === 'en' || p === 'ar') keepKeys(p);
  };
  const paste = async () => {
    const el = ref.current!;
    const [a, b] = [el.selectionStart, el.selectionEnd];
    try {
      const t = clean(await navigator.clipboard.readText());
      if (t) put(a, b, t);
      else setNote('Nothing is copied yet');
    } catch {
      setNote('Hold your finger on the text box and choose Paste');
    }
  };
  const swap = () => {
    const phone = !phoneKeys;
    keepKeys(phone ? 'phone' : page === 'ar' ? 'ar' : 'en');
    // The phone opens its keyboard only for a box that gets the cursor during the tap itself.
    const place = ref.current?.selectionStart ?? v.length;
    flushSync(() => setPhoneKeys(phone));
    ref.current?.focus({ preventScroll: true });
    ref.current?.setSelectionRange(place, place);
  };
  const at = ref.current && document.activeElement === ref.current ? ref.current.selectionStart : v.length;
  const before = (cursor.current ?? at) >= v.length ? v : v.slice(0, at);
  const capital = !link && (!before || /([.!?]\s|\n)$/.test(before));
  const tool = 'flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3.5 text-[14px] font-semibold active:bg-white/20';
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={title} className="fixed inset-0 z-[80] bg-black/80" onClick={onClose}>
      <div className="fixed" style={own ? { top: area.top, left: area.w, width: area.h, height: area.w, transform: 'rotate(90deg)', transformOrigin: '0 0' } : { top: area.top, left: 0, width: area.w, height: area.h }}>
        <form
          onClick={(e) => e.stopPropagation()}
          onSubmit={(e) => {
            e.preventDefault();
            onDone(v);
          }}
          className={own ? 'flex h-full flex-col bg-[#0B1F1A] pb-2.5 pt-2 text-white' : 'mx-auto max-w-xl rounded-b-3xl border-b border-white/15 bg-[#0B1F1A] px-4 pb-4 text-white'}
          style={own ? { paddingLeft: 'calc(env(safe-area-inset-top, 0px) + 10px)', paddingRight: 'calc(env(safe-area-inset-bottom, 0px) + 10px)' } : { paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
        >
          <div className="mb-2 flex items-center gap-2">
            <button type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full active:bg-white/10">
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
            <h2 aria-live="polite" className={`min-w-0 flex-1 truncate text-[16px] font-semibold ${own ? '' : 'text-center'} ${note ? 'text-[#F2C94C]' : ''}`}>{note || title}</h2>
            {own && (
              <button type="button" onClick={paste} className={tool}>
                <ClipboardPaste className="h-4 w-4" aria-hidden="true" /> Paste
              </button>
            )}
            {own && (
              <button type="button" onClick={swap} className={tool}>
                <Smartphone className="h-4 w-4" aria-hidden="true" /> Phone keyboard
              </button>
            )}
            <button type="submit" className="flex h-11 shrink-0 items-center gap-1.5 rounded-full bg-[#F2C94C] px-4 text-[15px] font-bold text-[#1A1405]">
              <Check className="h-4 w-4" strokeWidth={3} aria-hidden="true" /> {done}
            </button>
          </div>
          <textarea
            key={own ? 'own' : 'phone'}
            ref={ref}
            dir="auto"
            rows={multiline ? 3 : 1}
            inputMode={own ? 'none' : number ? 'decimal' : undefined}
            enterKeyHint={multiline ? undefined : 'done'}
            autoCapitalize={link ? 'none' : undefined}
            value={v}
            maxLength={maxLength}
            placeholder={placeholder}
            aria-label={title}
            onChange={(e) => setV(clean(e.target.value))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || multiline || e.nativeEvent.isComposing) return;
              e.preventDefault();
              onDone(v);
            }}
            className={`w-full resize-none rounded-xl border border-white/20 bg-black/30 px-3.5 py-2.5 text-[17px] leading-relaxed text-white outline-none focus:border-[#F2C94C] ${own ? 'min-h-0 flex-1 select-text' : ''}`}
          />
          {own ? (
            <div className="mt-2 h-[58%] shrink-0">
              <Keyboard page={page} setPage={setPage} capital={capital} enter={multiline ? 'line' : 'done'} onKey={onKey} />
            </div>
          ) : (
            turned && (
              <button type="button" onClick={swap} className={`${tool} mt-2`}>
                <KeyboardIcon className="h-4 w-4" aria-hidden="true" /> Sideways keyboard
              </button>
            )
          )}
        </form>
      </div>
    </div>,
    document.body,
  );
}
