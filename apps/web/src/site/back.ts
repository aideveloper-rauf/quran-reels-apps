/**
 * One Back for the whole app. The browser's own list of visited addresses is not enough: closing an opened item adds its
 * list once more, so "one step back" from the list opened the item again. Here every address is kept by its place in that
 * list, and Back leaves the screen: tabs, filters and the next surah of the same screen are not steps of their own.
 */
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom';

/** `from`: this entry was made by closing an item, and Back continues from that earlier place. */
interface Step {
  at: string;
  from?: number;
}
const KEY = 'qs.steps';
let steps: Record<number, Step> = {};
try {
  steps = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Record<number, Step>;
} catch {
  /* private window: starts empty */
}
let closedAt: number | null = null;

const here = () => (window.history.state as { idx?: number } | null)?.idx ?? 0;
const pathOf = (at: string) => at.split('?')[0].replace(/\/+$/, '') || '/';
/** /quran/2 and /quran/3 are one screen. */
export const screenOf = (at: string) => pathOf(at).replace(/\/\d+(?=\/|$)/g, '/#');
const viewOf = (at: string) => new URLSearchParams(at.split('?')[1] ?? '').get('view') ?? '';
const ACCOUNT = /^\/(login|register|forgot-password|reset-password|verify-email)$/;

/** How many steps Back goes from entry `now` (0: there is nowhere to go, use the parent address). Exported for the test. */
export function stepsBack(all: Record<number, Step>, now: number, parent?: string): number {
  const at = all[now]?.at;
  if (!at) return 0;
  // A view inside a page (/quran/2?view=word) closes to that page.
  if (parent && pathOf(parent) === pathOf(at) && viewOf(parent) !== viewOf(at)) {
    for (let j = now - 1; all[j] && screenOf(all[j].at) === screenOf(at); j -= 1) if (pathOf(all[j].at) === pathOf(at) && viewOf(all[j].at) === viewOf(parent)) return j - now;
    return 0;
  }
  let i = now;
  while (i >= 0 && all[i]) {
    const from = all[i].from;
    const prev = from !== undefined ? from : i - 1;
    if (!all[prev]) return 0;
    const p = all[prev].at;
    if (from === undefined && screenOf(p) !== screenOf(at) && (!ACCOUNT.test(pathOf(p)) || ACCOUNT.test(pathOf(at)))) return prev - now;
    i = prev;
  }
  return 0;
}

/** Keeps the list. Once, inside the router. */
export function BackSteps() {
  const { pathname, search } = useLocation();
  const type = useNavigationType();
  useEffect(() => {
    const now = here();
    const at = pathname + search;
    const old = steps[now];
    if (type === 'PUSH') {
      for (const k of Object.keys(steps)) if (Number(k) > now) delete steps[Number(k)];
      let from: number | undefined;
      if (closedAt !== null && closedAt === now - 1) {
        // Where the same list stood before the item was opened; if it never did, the item's own place.
        from = closedAt;
        for (let j = closedAt - 1; steps[j]; j -= 1)
          if (screenOf(steps[j].at) === screenOf(at)) {
            from = j;
            break;
          }
      }
      steps[now] = { at, from };
    } else steps[now] = { at, from: old?.from };
    closedAt = null;
    try {
      sessionStorage.setItem(KEY, JSON.stringify(steps));
    } catch {
      /* private window */
    }
  }, [pathname, search, type]);
  return null;
}

/** `close` closes something opened inside the screen; `parent` is where Back leads when the screen was opened by its address. */
export function useBack(parent = '/', close?: () => void) {
  const navigate = useNavigate();
  return useCallback(() => {
    if (close) {
      closedAt = here();
      window.setTimeout(() => (closedAt = null), 1500);
      close();
      return;
    }
    const n = stepsBack(steps, here(), parent);
    if (n) navigate(n);
    else navigate(parent, { replace: true });
  }, [navigate, parent, close]);
}

/** True once the page has been scrolled: a bar that stays at the top then gets its own background. */
export function useScrolled() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const see = () => setOn(window.scrollY > 4);
    see();
    window.addEventListener('scroll', see, { passive: true });
    return () => window.removeEventListener('scroll', see);
  }, []);
  return on;
}
/** The top bar of a phone screen: always in view, below the phone's clock. */
export const TOP_BAR = 'max-md:sticky max-md:top-0 z-30';
export const TOP_BAR_ON = 'max-md:bg-[var(--ap-bg,#06101C)] max-md:shadow-[0_1px_0_rgba(212,175,106,0.3),0_10px_24px_rgba(0,0,0,0.45)]';
