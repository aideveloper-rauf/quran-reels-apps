/**
 * Hand-off from Discover (or any other page) into the reel wizard: a surah and ayah range carried
 * in the URL. The wizard pre-selects these ayahs from OUR canonical edition; the user still reviews
 * and confirms them in the "Select Verses" step.
 */
export interface ReelPrefill {
  surah: number;
  from: number;
  to: number;
}

/** Longest range accepted from a link; the wizard's own duration checks still apply afterwards. */
export const MAX_PREFILL_AYAHS = 40;

export function readReelPrefill(params: URLSearchParams): ReelPrefill | null {
  const surah = Number(params.get('surah'));
  const from = Number(params.get('from'));
  const to = Number(params.get('to') ?? params.get('from'));
  if (!Number.isInteger(surah) || surah < 1 || surah > 114) return null;
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > 286) return null;
  if (to - from + 1 > MAX_PREFILL_AYAHS) return null;
  return { surah, from, to };
}

export function reelPrefillQuery(p: ReelPrefill): string {
  return `surah=${p.surah}&from=${p.from}&to=${p.to}`;
}

export function createReelUrl(p: ReelPrefill): string {
  return `/app/studio/new?method=quran&${reelPrefillQuery(p)}`;
}

export function prefillLabel(p: ReelPrefill): string {
  return p.from === p.to ? `${p.surah}:${p.from}` : `${p.surah}:${p.from}–${p.to}`;
}

/** sessionStorage key: a Qurani.ai reciter chosen on the Recitation Library page, pre-selected in the Recitation step. */
export const PREFERRED_RECITER_KEY = 'studio-preferred-reciter';
