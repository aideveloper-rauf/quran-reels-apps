/**
 * Shows the site's interface in Arabic when Arabic is the chosen language.
 *
 * The pages are written in English; this replaces each piece of interface text (and the placeholder,
 * aria-label, title and alt attributes) with its Arabic from i18n-ar.ts as it appears on the page,
 * including menus and drawers opened later, and puts the English back when the language changes.
 * Only exact, known phrases are replaced, so content (the Quran, hadith, names) is never altered;
 * numbers in Arabic text are shown in Arabic-Indic digits.
 * Text inside [data-no-translate] (the Creator Studio, the Quran viewport) is left alone.
 *
 * React does not read text back from the page, so it keeps working: when it changes a text node we
 * see the change and translate the new English.
 */
import { getLang, subscribeLang, type Lang } from './lang.ts';

interface Dict {
  phrases: Map<string, string>;
  patterns: { re: RegExp; out: string }[];
}
const ATTRS = ['placeholder', 'aria-label', 'title', 'alt'] as const;
const SKIP = 'script,style,textarea,code,[data-no-translate],[contenteditable="true"]';
const SKIP_TEXT = 'svg';

let dict: Dict | null = null;
let observer: MutationObserver | null = null;
const original = new WeakMap<Text, string>();
const written = new WeakMap<Text, string>();
const attrState = new WeakMap<Element, Map<string, { original: string; written: string }>>();

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function load(lang: Lang): Promise<Dict | null> {
  if (lang !== 'ar') return null;
  const { PHRASES, PATTERNS } = await import('./i18n-ar.ts');
  return {
    phrases: new Map(Object.entries(PHRASES)),
    // Longer patterns first, so "Surah {x} ({x}:{x})" wins over "Surah {x}".
    patterns: [...PATTERNS]
      .sort((a, b) => b[0].length - a[0].length)
      .map(([en, out]) => ({ re: new RegExp(`^${en.split('{x}').map((p) => escape(p)).join('(.+?)')}$`), out })),
  };
}

function plain(key: string, depth: number): string | null {
  if (!dict || !key || !/[A-Za-z]/.test(key)) return null;
  const hit = dict.phrases.get(key);
  if (hit !== undefined) return hit;
  if (depth > 1) return null;
  for (const p of dict.patterns) {
    const m = key.match(p.re);
    if (m) return p.out.replace(/\{(\d)\}/g, (_, i: string) => plain(norm(m[Number(i)] ?? ''), depth + 1) ?? m[Number(i)] ?? '');
  }
  return null;
}
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
/** Western digits as Arabic-Indic ones, only in text with no Latin letters (so "MP4" or "H.264" stay as they are). */
function arabicDigits(s: string): string {
  return /[0-9]/.test(s) && !/[A-Za-z@]/.test(s) ? s.replace(/[0-9]/g, (d) => AR_DIGITS[Number(d)]) : s;
}
/** Arabic for a piece of text, keeping its surrounding spaces; null when there is nothing to change. */
function translate(src: string): string | null {
  const t = plain(norm(src), 0);
  if (t === null) {
    const digits = arabicDigits(src);
    return digits === src ? null : digits;
  }
  const lead = /^\s/.test(src) ? ' ' : '';
  const trail = /\s$/.test(src) ? ' ' : '';
  return arabicDigits(lead + t + trail);
}

const sourceOf = (n: Text) => {
  const v = n.nodeValue ?? '';
  return written.get(n) === v ? (original.get(n) ?? v) : v;
};
function put(n: Text, src: string, value: string | null) {
  if (value === null) {
    if (written.has(n) && n.nodeValue === written.get(n)) n.nodeValue = src;
    written.delete(n);
    original.delete(n);
    return;
  }
  original.set(n, src);
  written.set(n, value);
  if (n.nodeValue !== value) n.nodeValue = value;
}

function processElement(el: Element) {
  if (el.closest(SKIP)) return;
  const inSvg = el.closest(SKIP_TEXT) !== null;
  const texts = inSvg ? [] : [...el.childNodes].filter((c): c is Text => c.nodeType === Node.TEXT_NODE);
  if (texts.length) {
    const srcs = texts.map(sourceOf);
    // Text split by {expressions} in one element ("Page ", "2", " of ", "9") is translated as a whole.
    const whole = texts.length > 1 && texts.length === el.childNodes.length && dict ? translate(srcs.join('')) : null;
    if (whole !== null) texts.forEach((t, i) => put(t, srcs[i], i === 0 ? whole : ''));
    else texts.forEach((t, i) => put(t, srcs[i], dict ? translate(srcs[i]) : null));
  }
  for (const a of ATTRS) {
    if (inSvg && el.tagName.toLowerCase() !== 'svg') break;
    const v = el.getAttribute(a);
    if (v === null) continue;
    let state = attrState.get(el);
    const rec = state?.get(a);
    const src = rec && rec.written === v ? rec.original : v;
    const t = dict ? translate(src) : null;
    if (t !== null) {
      if (!state) attrState.set(el, (state = new Map()));
      state.set(a, { original: src, written: t });
      if (v !== t) el.setAttribute(a, t);
    } else if (rec) {
      if (rec.written === v) el.setAttribute(a, rec.original);
      state!.delete(a);
    }
  }
}

function processTree(root: Element) {
  processElement(root);
  root.querySelectorAll('*').forEach(processElement);
}

function onMutations(list: MutationRecord[]) {
  const seen = new Set<Element>();
  for (const m of list) {
    if (m.type === 'characterData') {
      if (m.target.parentElement) seen.add(m.target.parentElement);
    } else if (m.type === 'attributes') {
      seen.add(m.target as Element);
    } else {
      if (m.target.nodeType === Node.ELEMENT_NODE) seen.add(m.target as Element);
      m.addedNodes.forEach((n) => {
        if (n.nodeType === Node.ELEMENT_NODE) processTree(n as Element);
      });
    }
  }
  seen.forEach(processElement);
}

async function apply(lang: Lang) {
  const next = await load(lang);
  if (getLang() !== lang) return; // changed again while loading
  dict = next;
  processTree(document.documentElement); // translates, or puts the English back when dict is null
  if (dict && !observer) {
    observer = new MutationObserver(onMutations);
    observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
  } else if (!dict && observer) {
    observer.disconnect();
    observer = null;
  }
}

/** Start following the site language. Resolves once the dictionary for the current language is ready. */
export function startAutoTranslate() {
  subscribeLang(() => void apply(getLang()));
  return apply(getLang());
}
