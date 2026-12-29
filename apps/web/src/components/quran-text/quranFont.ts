/**
 * The typefaces a reader can choose for the Quran, and the box that lights the recited word.
 *
 * Only fonts that draw every mark of our verified text are offered. Each was shaped with all 18,994
 * different words of the Quran, and its rare marks were looked at: Cairo, Tajawal, Reem Kufi and
 * others lack marks, Noto Kufi swallows the dot of 41:44, and the King Fahd Complex font expects
 * its own spelling codes (it draws a black disc in كَفَرُوا۟). Do not add a font without that check.
 */
import type { CSSProperties } from 'react';
import { glyphNow, setMushafFont } from './mushafFont.ts';

export interface QuranFont {
  id: string;
  /** Family in index.css or the shared fonts.css. */
  family: string;
  label: string;
  note: [en: string, ar: string];
}

export const QURAN_FONTS: QuranFont[] = [
  // Drawn word by word (mushafFont.ts); its family is what stands in for a page that has not arrived yet.
  { id: 'madinah', family: 'QS Quran Text', label: 'Madinah Mushaf', note: ['As printed in Madinah', 'كما في مصحف المدينة المنورة'] },
  { id: 'amiri-mushaf', family: 'QS Quran Text', label: 'Amiri Quran', note: ['Classic mushaf style', 'نسخ المصحف الكلاسيكي'] },
  { id: 'scheherazade', family: 'Scheherazade New', label: 'Scheherazade New', note: ['Open and easy to read', 'واضح وسهل القراءة'] },
  { id: 'noto-naskh', family: 'Noto Naskh Arabic', label: 'Noto Naskh', note: ['Clear on small screens', 'واضح على الشاشات الصغيرة'] },
  { id: 'amiri', family: 'Amiri', label: 'Amiri', note: ['Traditional book naskh', 'نسخ الكتب التقليدي'] },
  { id: 'noto-sans', family: 'QS Noto Sans Arabic', label: 'Noto Sans Arabic', note: ['Modern, even strokes', 'حديث بخطوط متساوية'] },
  { id: 'harmattan', family: 'QS Harmattan', label: 'Harmattan', note: ['Simple and bold', 'بسيط وعريض'] },
  { id: 'lateef', family: 'QS Lateef', label: 'Lateef', note: ['Compact, light naskh', 'نسخ خفيف متقارب'] },
];
export const DEFAULT_QURAN_FONT = 'madinah';
export const quranFontOf = (id: string | undefined) => QURAN_FONTS.find((f) => f.id === id) ?? QURAN_FONTS[0];
export const fontStack = (f: QuranFont) => `'${f.family}','Amiri Quran','Amiri',serif`;

/** Use as fontFamily: follows the reader's choice everywhere at once. */
export const QURAN_FONT = "var(--quran-font,'QS Quran Text','Amiri Quran','Amiri',serif)";

let current = QURAN_FONTS[0];
export function applyQuranFont(id: string | undefined) {
  current = quranFontOf(id);
  setMushafFont(current.id === 'madinah');
  document.documentElement.style.setProperty('--quran-font', fontStack(current));
}

export const MIN_SCALE = 0.7;
export const MAX_SCALE = 1.8;
export const stepScale = (scale: number, by: number) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(scale + by).toFixed(2)));

/* ---------------- the lit word ---------------- */

const PAD = 0.12;
const seen = new Map<string, CSSProperties>();
let ctx: CanvasRenderingContext2D | null = null;

/**
 * Where the letters and marks of a word really are, for the box behind it (.q-lit in index.css).
 * A line of Arabic is not filled evenly, so a plain background sits off centre and cuts marks and
 * tails; this one is drawn around the ink, whatever the font and size.
 */
export function litBox(words: string | { id: number; tokenCanonical: string }[]): CSSProperties | undefined {
  const drawn = typeof words === 'string' ? [] : words.map((w) => glyphNow(w.id));
  // Words of one ayah are on one page, so they share its font.
  const page = drawn.length && drawn.every(Boolean) ? drawn[0]! : null;
  const text = page ? drawn.map((g) => g!.g).join(' ') : typeof words === 'string' ? words : words.map((w) => w.tokenCanonical).join(' ');
  const family = page ? page.family : current.family;
  const key = `${family}|${text}`;
  const known = seen.get(key);
  if (known) return known;
  ctx ??= document.createElement('canvas').getContext('2d');
  if (!ctx || !document.fonts?.check(`100px "${family}"`, text)) return undefined;
  ctx.font = `100px "${family}"`;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  const m = ctx.measureText(text);
  if (m.fontBoundingBoxAscent === undefined) return undefined;
  // From the middle of the line to the baseline, then to the ink (never flatter than a plain word).
  const base = (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200;
  const up = Math.max(m.actualBoundingBoxAscent / 100, 0.9);
  const down = Math.max(m.actualBoundingBoxDescent / 100, 0.35);
  const em = (n: number) => `${n.toFixed(3)}em`;
  const box = {
    // The box is measured from the middle of this font's line.
    ...(page && { fontFamily: `'${family}'` }),
    '--q-top': em(up - base + PAD),
    '--q-h': em(up + down + PAD * 2),
    '--q-l': em(Math.max(0, (m.actualBoundingBoxLeft - m.width) / 100) + PAD),
    '--q-r': em(Math.max(0, m.actualBoundingBoxRight / 100) + PAD),
  } as CSSProperties;
  seen.set(key, box);
  return box;
}
