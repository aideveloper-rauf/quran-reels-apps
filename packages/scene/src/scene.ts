/**
 * Quran Reels scene engine.
 *
 * A single, deterministic HTML/CSS renderer used by BOTH the Studio editor preview and the
 * MP4 render worker (headless Chrome). All geometry is expressed in "design units" where the
 * canvas short side is 288 units, and every position is a percentage of the canvas, so the
 * same scene renders identically at 248px (editor), 1080p or 4K.
 *
 * The output of `renderSceneFrame(scene, t, size)` is a pure function of its inputs: animation
 * and transition states are computed from the timestamp (no CSS keyframes, no timers), which is
 * what lets the renderer reproduce the editor frame-for-frame.
 */
import {
  type AnimationId,
  type FilterPreset,
  FILTER_PRESETS,
  getLibraryElement,
  isKnownFont,
  TEXT_STYLE_PRESETS,
  TRANSITION_PRESETS,
  type TransitionId,
} from './catalog.js';
import { buildStage, FX_PRESETS, gradeOf, type FxPreset, type Stage } from './media.js';

export const REFERENCE_UNITS = 288;

/** Pixels per design unit for a canvas of the given size. */
export function unitPx(width: number, height: number): number {
  return Math.min(width, height) / REFERENCE_UNITS;
}

// ---------------------------------------------------------------------------
// Sanitizers: scene data is user-editable JSON that ends up in HTML/CSS.
// ---------------------------------------------------------------------------

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  if (/^rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+%?\s*)?\)$/.test(v)) return v;
  if (/^hsla?\(\s*[\d.]+(deg)?\s*,\s*[\d.]+%\s*,\s*[\d.]+%\s*(,\s*[\d.]+%?\s*)?\)$/.test(v)) return v;
  if (/^[a-zA-Z]{3,20}$/.test(v)) return v;
  return fallback;
}

export function num(value: unknown, fallback: number, min = -1e6, max = 1e6): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function safeFont(value: unknown, fallback: string): string {
  return isKnownFont(value) ? value : fallback;
}

function safeImageSrc(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value)) return value;
  if (/^https:\/\/[^\s"'<>]+$/.test(value)) return escapeHtml(value);
  return null;
}

function hexToRgba(color: string, alpha: number): string {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color);
  if (!m) return color;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

// ---------------------------------------------------------------------------
// Scene model
// ---------------------------------------------------------------------------

export interface SceneWord {
  wordId: number;
  ayahNumber: number;
  token: string;
  startMs: number;
  endMs: number;
}

export interface TextStyle {
  fontFamily: string;
  fontSize: number; // design units
  fontWeight: number;
  italic: boolean;
  color: string;
  lineHeight: number;
  letterSpacing: number; // design units
  strokeWidth: number; // design units
  strokeColor: string;
  shadow: boolean;
  shadowColor: string;
  glow: number; // design units blur radius, 0 = off
  glowColor: string;
  gradient: [string, string] | null;
  panel: { color: string; opacity: number; radius: number; padding: number } | null;
  opacity: number;
  rotation: number; // degrees
  widthPct: number; // text box width, % of canvas width
  align: 'left' | 'center' | 'right';
}

export interface TextLayer {
  x: number; // % of canvas
  y: number;
  style: TextStyle;
  visible: boolean;
}

export interface SceneElement {
  id: string;
  type: string; // legacy element type or 'library'
  assetKey?: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  color: string;
  flipX: boolean;
  z: number;
  stretchX: number;
  stretchY: number;
  locked: boolean;
  /** type 'text' */
  text?: { content: string; style: TextStyle };
  /** type 'timer' and 'link' */
  variant?: string;
  startMs: number | null;
  endMs: number | null;
  animIn: AnimationId;
  animOut: AnimationId;
  /** type 'media', 'doodle' and 'link' */
  media?: { kind: 'image' | 'video'; src: string | null; url?: string; mediaId?: string; shape: 'none' | 'rounded' | 'circle'; outline: string | null; trimMs: number };
  aspect: number;
  baseWidth: number;
  strokes?: Array<{ d: string; c: string; w: number; k: string }>;
  qr?: { path: string; size: number };
}

export interface SceneCaptions {
  x: number;
  y: number;
  style: TextStyle;
  cues: Array<{ id: string; startMs: number; endMs: number; words: string[] }>;
  activeColor: string | null;
  upper: boolean;
  anim: AnimationId;
}

/** A few words of an ayah shown together, and when (a phrase said again shows again). */
export interface ScenePhrase {
  ayahNumber: number;
  words: SceneWord[];
  /** The ayah ends with it: its number stands here. */
  last: boolean;
}

export interface SceneCustomText {
  id: string;
  text: string;
  startMs: number;
  endMs: number;
  x: number;
  y: number;
  style: TextStyle;
  animIn: AnimationId;
  animOut: AnimationId;
}

export interface Scene {
  durationMs: number;
  words: SceneWord[];
  /** Words said again by the reciter: only the highlight uses these, never the text. */
  repeats: SceneWord[];
  ayahOrder: number[];
  ayahStartMs: Map<number, number>;
  ayahEndMs: Map<number, number>;
  translations: Map<number, string>;
  arabic: TextLayer & { highlightEffect: string; highlightColor: string; autoWordHighlight: boolean };
  translation: TextLayer;
  ayahBadge: { visible: boolean; x: number; y: number; scale: number; color: string; textColor: string };
  elements: SceneElement[];
  elementsVisible: boolean;
  customTexts: SceneCustomText[];
  /** Shrink long Ayahs / translations so they never overlap each other or the badge. */
  autoFitText: boolean;
  /** Built-in layer ids locked in the Layers panel. */
  lockedLayers: string[];
  /** Every layer id, bottom → top. Drives z-index so the Layers panel order is what renders. */
  layerStack: string[];
  frameBorder: string;
  textMode: 'ayah' | 'phrase' | 'page';
  phrases: ScenePhrase[];
  phraseWindows: Array<{ phrase: number; start: number; end: number }>;
  /** The ayah number at the end of the ayah's text. */
  inlineNumber: boolean;
  textBlock: 'apart' | 'card';
  showReference: boolean;
  pointer: boolean;
  captions: SceneCaptions | null;
  /** Background clips; null = one background for the whole video. */
  stage: Stage | null;
  fx: (FxPreset & { strength: number }) | null;
  /** Videos laid over the background: the tint and dark edges are then drawn below them, apart from the texts. */
  videoOverlays: SceneElement[];
  particles: boolean;
  accent: string;
  vignette: number; // 0..100
  transition: { inAnim: AnimationId; outAnim: AnimationId; durationMs: number; id: TransitionId };
  filter: FilterPreset;
  backgroundBlur: number; // design units
  branding: {
    watermarkText: string;
    logoUrl: string | null;
    position: string;
    logoScale: number;
    logoShape: 'circle' | 'rounded' | 'square' | 'original';
    logoOpacity: number;
    opacity: number;
  };
  /** Frame style overrides (null = style default). */
  frame: { color: string | null; width: number | null; radius: number | null; inset: number };
  /** Colour tint over the background. */
  overlay: { color: string; opacity: number } | null;
  /** Word highlight shift in ms (negative = earlier). */
  highlightOffsetMs: number;
  /** Intro text shown from 0 until the first Ayah starts. */
  intro: { text: string; end: number } | null;
  meta: { surahName: string; surahNumber: number; reciterName: string };
}

/** Loose input: mirrors ProjectDesignConfig + editor clips, but never trusted. */
export interface SceneInput {
  design: Record<string, unknown> | null | undefined;
  words: SceneWord[];
  /** Times at which the reciter says a word again (wordId from `words`). */
  repeats?: Array<{ wordId: number; startMs: number; endMs: number }>;
  translations: Record<number, string> | Map<number, string>;
  customTextClips?: Array<{
    id: string;
    startMs: number;
    endMs: number;
    properties: Record<string, unknown>;
  }>;
  visibility?: { arabic?: boolean; translation?: boolean; ayahBadge?: boolean; elements?: boolean };
  durationMs: number;
  meta?: { surahName?: string; surahNumber?: number; reciterName?: string };
  /** Addresses of uploaded files (by media id) and, where they differ, of site files (by address). */
  mediaUrls?: Record<string, string>;
  /** Text shown before Ayah 1 (the Isti'adha). Not an Ayah: no badge, no word highlight. */
  intro?: { text: string } | null;
}

/** The Isti'adha as said before recitation (not part of the Mushaf text). */
export const ISTIADHA_TEXT = 'أَعُوذُ بِٱللَّهِ مِنَ ٱلشَّيْطَٰنِ ٱلرَّجِيمِ';

const THEME_ACCENTS: Record<string, string> = {
  gold: '#D4AF6A',
  emerald: '#0D806A',
  teal: '#14B8A6',
  sapphire: '#3B82F6',
  ruby: '#E11D48',
  amethyst: '#8B5CF6',
};

const OWN_PICTURE = /^\/(?:images|templates|studio)\/(?!.*\.\.)[\w./-]+$/;
function mediaOf(e: Record<string, unknown>, urls: Record<string, string>): NonNullable<SceneElement['media']> {
  const mediaId = typeof e.mediaId === 'string' ? e.mediaId : undefined;
  const url = !mediaId && typeof e.url === 'string' && (OWN_PICTURE.test(e.url) || /^https:\/\/audio\.quranstudio\.org\/backgrounds\/[a-z0-9-]+\.mp4$/.test(e.url)) ? e.url : undefined;
  return {
    kind: e.mediaKind === 'video' ? 'video' : 'image',
    // Only addresses handed in by our own code, or files of our own site.
    src: mediaId ? (urls[mediaId] ?? null) : url ? (urls[url] ?? url) : null,
    url,
    mediaId,
    shape: e.shape === 'rounded' || e.shape === 'circle' ? e.shape : 'none',
    outline: typeof e.outline === 'string' ? safeColor(e.outline, '#FFFFFF') : null,
    trimMs: num(e.trimMs, 0, 0, 3_600_000),
  };
}

const ANIMS: AnimationId[] = ['none', 'fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'zoom-in', 'zoom-out', 'pop', 'blur', 'rise-glow'];
function anim(value: unknown, fallback: AnimationId): AnimationId {
  return ANIMS.includes(value as AnimationId) ? (value as AnimationId) : fallback;
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function buildTextStyle(src: Record<string, unknown>, d: Partial<TextStyle>): TextStyle {
  const preset = TEXT_STYLE_PRESETS.find((p) => p.id === src.stylePreset);
  const pick = <T>(key: string, presetVal: T | undefined, def: T): unknown =>
    src[key] !== undefined ? src[key] : presetVal !== undefined ? presetVal : def;
  const gradientRaw = pick('gradient', preset?.gradient, d.gradient ?? null);
  const panelRaw = pick('panel', preset?.panel, d.panel ?? null);
  const panelObj = panelRaw && typeof panelRaw === 'object' ? (panelRaw as Record<string, unknown>) : null;
  return {
    fontFamily: safeFont(src.fontFamily, d.fontFamily ?? 'Amiri'),
    fontSize: num(src.fontSize, d.fontSize ?? 16, 4, 200),
    fontWeight: num(src.fontWeight, d.fontWeight ?? 400, 100, 900) >= 600 ? 700 : 400,
    italic: Boolean(src.italic ?? d.italic ?? false),
    color: safeColor(pick('color', preset?.color, d.color ?? '#F5F1E8'), d.color ?? '#F5F1E8'),
    lineHeight: num(src.lineHeight, d.lineHeight ?? 1.4, 0.8, 4),
    letterSpacing: num(src.letterSpacing, d.letterSpacing ?? 0, -5, 20),
    strokeWidth: num(pick('strokeWidth', preset?.strokeWidth, d.strokeWidth ?? 0), 0, 0, 6),
    strokeColor: safeColor(pick('strokeColor', preset?.strokeColor, d.strokeColor ?? '#000000'), '#000000'),
    shadow: Boolean(pick('shadow', preset?.shadow, d.shadow ?? true)),
    shadowColor: safeColor(pick('shadowColor', preset?.shadowColor, d.shadowColor ?? 'rgba(0,0,0,0.85)'), 'rgba(0,0,0,0.85)'),
    glow: num(pick('glow', preset?.glow, d.glow ?? 0), 0, 0, 60),
    glowColor: safeColor(pick('glowColor', preset?.glowColor, d.glowColor ?? '#D4AF6A'), '#D4AF6A'),
    gradient:
      Array.isArray(gradientRaw) && gradientRaw.length === 2
        ? [safeColor(gradientRaw[0], '#FFFFFF'), safeColor(gradientRaw[1], '#D4AF6A')]
        : null,
    panel: panelObj
      ? {
          color: safeColor(panelObj.color, '#07111F'),
          opacity: num(panelObj.opacity, 0.5, 0, 1),
          radius: num(panelObj.radius, 8, 0, 80),
          padding: num(panelObj.padding, 6, 0, 60),
        }
      : null,
    opacity: num(src.opacity, d.opacity ?? 1, 0, 1),
    rotation: num(src.rotation, d.rotation ?? 0, -360, 360),
    widthPct: num(src.widthPct, d.widthPct ?? 88, 10, 100),
    align: src.align === 'left' || src.align === 'right' ? src.align : (d.align ?? 'center'),
  };
}

const PAUSE_MARK = /[\u06D6-\u06DB]/;
/** Letters only, without signs, so that the same word is known in every script edition. */
const letters = (t: string) => t.normalize('NFD').replace(/[^\u0621-\u064A\u0671]/g, '').replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627').replace(/\u0640/g, '');
/** The Basmala before the first ayah of a Surah (4 words, and the ayah goes on after it). */
const startsWithBasmala = (w: SceneWord[]) => w.length > 4 && letters(w[0].token) === 'بسم' && letters(w[1].token) === 'الله' && /^الرحم/.test(letters(w[2].token)) && letters(w[3].token) === 'الرحيم';
/** Cuts an ayah into phrases: where the reciter pauses or the text has a pause sign, else by length. */
function splitPhrases(words: SceneWord[], max: number): SceneWord[][] {
  const out: SceneWord[][] = [];
  let cur: SceneWord[] = [];
  const basmala = startsWithBasmala(words);
  words.forEach((w, i) => {
    cur.push(w);
    const next = words[i + 1];
    if (!next) return;
    if (basmala && i === 3) {
      out.push(cur);
      cur = [];
      return;
    }
    const gap = next.startMs - w.endMs;
    const stop = cur.length >= Math.min(2, max) && (gap >= 350 || PAUSE_MARK.test(w.token));
    // One word alone at the end of an ayah joins the phrase before it.
    const lonely = i === words.length - 2 && gap < 350 && max > 2;
    if (stop || (cur.length >= max && !lonely)) {
      out.push(cur);
      cur = [];
    }
  });
  if (cur.length) out.push(cur);
  return out;
}

/** Normalizes stored project data (old and new fields) into a complete, safe scene. */
export function buildScene(input: SceneInput): Scene {
  const design = obj(input.design);
  const typo = obj(design.typography);
  const layout = obj(design.layout);
  const branding = obj(design.branding);
  const vis = input.visibility ?? {};
  const accent = THEME_ACCENTS[String(design.themeColor)] ?? '#D4AF6A';

  const words = [...input.words].sort((a, b) => a.startMs - b.startMs);
  const ayahOrder: number[] = [];
  const ayahStartMs = new Map<number, number>();
  const ayahEndMs = new Map<number, number>();
  for (const w of words) {
    if (!ayahStartMs.has(w.ayahNumber)) {
      ayahOrder.push(w.ayahNumber);
      ayahStartMs.set(w.ayahNumber, w.startMs);
    }
    ayahEndMs.set(w.ayahNumber, Math.max(ayahEndMs.get(w.ayahNumber) ?? 0, w.endMs));
  }
  const byWordId = new Map(words.map((w) => [w.wordId, w]));
  const repeats = (input.repeats ?? []).flatMap((r): SceneWord[] => {
    const w = byWordId.get(r.wordId);
    return w && r.endMs > r.startMs ? [{ ...w, startMs: r.startMs, endMs: r.endMs }] : [];
  });
  for (const r of repeats) {
    // A repeat of the last words keeps the ayah "being recited" until it is over.
    const next = ayahOrder[ayahOrder.indexOf(r.ayahNumber) + 1];
    if (next === undefined || r.startMs < (ayahStartMs.get(next) ?? 0)) ayahEndMs.set(r.ayahNumber, Math.max(ayahEndMs.get(r.ayahNumber) ?? 0, r.endMs));
  }
  const translations =
    input.translations instanceof Map
      ? input.translations
      : new Map(Object.entries(input.translations).map(([k, v]) => [Number(k), String(v)]));

  const legacyBold = design.quranTextStyle === 'uthmani-bold';
  const arabicStyle = buildTextStyle(
    {
      fontFamily: typo.arabicFontFamily,
      fontSize: typo.arabicFontSize,
      fontWeight: typo.arabicFontWeight ?? (legacyBold ? 700 : 400),
      color: typo.arabicColor,
      lineHeight: typo.arabicLineHeight,
      letterSpacing: typo.arabicLetterSpacing,
      strokeWidth: typo.arabicStrokeWidth,
      strokeColor: typo.arabicStrokeColor,
      shadow: typo.arabicShadow,
      glow: typo.arabicGlow,
      glowColor: typo.arabicGlowColor,
      gradient: typo.arabicGradient,
      panel: typo.arabicPanel,
      opacity: typo.arabicOpacity,
      rotation: typo.arabicRotation,
      widthPct: typo.arabicWidthPct,
      stylePreset: typo.arabicStylePreset,
    },
    { fontFamily: 'Amiri', fontSize: 28, lineHeight: 1.85, color: '#F5F1E8', widthPct: 88, shadow: true },
  );
  const translationStyle = buildTextStyle(
    {
      fontFamily: typo.translationFontFamily,
      fontSize: typo.translationFontSize,
      fontWeight: typo.translationFontWeight,
      italic: typo.translationItalic ?? design.translationStyle === 'italic-serif',
      color: typo.translationColor,
      lineHeight: typo.translationLineHeight,
      letterSpacing: typo.translationLetterSpacing,
      strokeWidth: typo.translationStrokeWidth,
      strokeColor: typo.translationStrokeColor,
      shadow: typo.translationShadow,
      glow: typo.translationGlow,
      glowColor: typo.translationGlowColor,
      gradient: typo.translationGradient,
      panel: typo.translationPanel,
      opacity: typo.translationOpacity ?? (design.translationStyle === 'minimal-subtle' ? 0.8 : undefined),
      rotation: typo.translationRotation,
      widthPct: typo.translationWidthPct,
      align: typo.translationAlign,
      stylePreset: typo.translationStylePreset,
    },
    {
      fontFamily: design.translationStyle === 'italic-serif' ? 'Playfair Display' : 'Inter',
      fontSize: 13,
      lineHeight: 1.4,
      color: '#D5DCE6',
      widthPct: 86,
      shadow: true,
    },
  );

  const transitionId = (TRANSITION_PRESETS.find((t) => t.id === design.transition)?.id ??
    (design.animation === 'none' ? 'cut' : design.animation === 'gentle-slide' ? 'slide-up' : design.animation === 'subtle-scale' ? 'zoom' : 'crossfade')) as TransitionId;
  const transitionPreset = TRANSITION_PRESETS.find((t) => t.id === transitionId)!;

  const elements: SceneElement[] = (Array.isArray(design.elements) ? design.elements : [])
    .map((raw) => obj(raw))
    .filter((e) => e.enabled !== false && typeof e.id === 'string')
    .map((e, idx) => ({
      id: String(e.id).slice(0, 64),
      type: String(e.type ?? 'library'),
      assetKey: typeof e.assetKey === 'string' ? e.assetKey : undefined,
      x: num(e.xPct, 50, -20, 120),
      y: num(e.yPct, 20, -20, 120),
      scale: num(e.scale, 1, 0.05, 12),
      rotation: num(e.rotation, 0, -360, 360),
      opacity: num(e.opacity, 0.95, 0, 1),
      color: safeColor(e.color, accent),
      flipX: Boolean(e.flipX),
      z: num(e.z, idx, -100, 1000),
      stretchX: num(e.stretchX, 1, 0.1, 10),
      stretchY: num(e.stretchY, 1, 0.1, 10),
      locked: e.locked === true,
      ...(e.type === 'text'
        ? {
            text: {
              content: typeof e.text === 'string' ? e.text.slice(0, 500) : '',
              style: buildTextStyle(obj(e.textStyle), { fontFamily: 'Inter', fontSize: 16, color: '#F5F1E8', lineHeight: 1.35, widthPct: 80, shadow: true }),
            },
          }
        : {}),
      ...(e.type === 'timer' ? { variant: typeof e.variant === 'string' ? e.variant : 'elapsed' } : {}),
      startMs: e.startMs === undefined || e.startMs === null ? null : num(e.startMs, 0, 0, 1e8),
      endMs: e.endMs === undefined || e.endMs === null ? null : num(e.endMs, 0, 0, 1e8),
      animIn: anim(e.animIn, 'none'),
      animOut: anim(e.animOut, 'none'),
      aspect: num(e.aspect, 1, 0.02, 50),
      baseWidth: num(e.baseWidth, 110, 1, 600),
      ...(e.type === 'surah_header' && e.variant === 'title' ? { variant: 'title' } : {}),
      ...(e.type === 'media' ? { media: mediaOf(e, input.mediaUrls ?? {}) } : {}),
      ...(e.type === 'doodle'
        ? {
            strokes: (Array.isArray(e.strokes) ? e.strokes : [])
              .slice(0, 120)
              .map((x) => obj(x))
              .filter((x) => typeof x.d === 'string' && /^[MLQ0-9 .,-]+$/.test(x.d))
              .map((x) => ({ d: String(x.d), c: safeColor(x.c, '#FFFFFF'), w: num(x.w, 1.5, 0.1, 60), k: String(x.k ?? 'pen') })),
          }
        : {}),
      ...(e.type === 'link'
        ? {
            variant: typeof e.variant === 'string' ? e.variant : 'pill',
            text: { content: typeof e.text === 'string' ? e.text.slice(0, 200) : '', style: buildTextStyle({}, { fontFamily: 'Inter', fontSize: 11 }) },
            ...(typeof e.qrPath === 'string' && /^[Mhvz0-9 .,-]+$/.test(e.qrPath) ? { qr: { path: e.qrPath, size: num(e.qrSize, 25, 10, 200) } } : {}),
          }
        : {}),
    }))
    .sort((a, b) => a.z - b.z);

  const customTexts: SceneCustomText[] = (input.customTextClips ?? [])
    .map((c) => ({ c, p: obj(c.properties) }))
    .filter(({ p }) => typeof p.customText === 'string' && String(p.customText).trim() && p.hidden !== true)
    .map(({ c, p }) => ({
      id: String(c.id),
      text: String(p.customText).slice(0, 500),
      startMs: num(c.startMs, 0, 0, 1e8),
      endMs: num(c.endMs, input.durationMs, 0, 1e8),
      x: num(p.xPct, 50, -20, 120),
      y: num(p.yPct, 82, -20, 120),
      style: buildTextStyle(p, {
        fontFamily: 'Inter',
        fontSize: 16,
        color: '#F5F1E8',
        lineHeight: 1.3,
        widthPct: 80,
        shadow: true,
      }),
      animIn: anim(p.animIn, 'fade'),
      animOut: anim(p.animOut, 'fade'),
    }));

  const inlineNumber = design.ayahNumberStyle !== 'badge';
  const textMode = design.textMode === 'phrase' || design.textMode === 'page' ? design.textMode : 'ayah';
  const phrases: ScenePhrase[] = [];
  const phraseWindows: Scene['phraseWindows'] = [];
  if (textMode === 'phrase') {
    const at = new Map<number, number>();
    for (const ayah of ayahOrder) {
      const parts = splitPhrases(words.filter((w) => w.ayahNumber === ayah), Math.round(num(design.phraseWords, 4, 1, 12)));
      parts.forEach((list, i) => {
        for (const w of list) at.set(w.wordId, phrases.length);
        phrases.push({ ayahNumber: ayah, words: list, last: i === parts.length - 1 });
      });
    }
    const said = [...words, ...repeats].filter((w) => w.endMs - w.startMs > UNSAID_MS).sort((a, b) => a.startMs - b.startMs);
    for (const w of said) {
      const phrase = at.get(w.wordId);
      const prev = phraseWindows[phraseWindows.length - 1];
      if (phrase === undefined || prev?.phrase === phrase) continue;
      if (prev) prev.end = w.startMs;
      phraseWindows.push({ phrase, start: phraseWindows.length ? w.startMs : 0, end: input.durationMs });
    }
  }

  const cap = obj(design.captions);
  const cues = (Array.isArray(cap.cues) ? cap.cues : [])
    .map((c) => obj(c))
    .map((c) => ({ id: String(c.id ?? ''), startMs: num(c.startMs, 0, 0, 1e8), endMs: num(c.endMs, 0, 0, 1e8), words: String(c.text ?? '').slice(0, 300).split(/\s+/).filter(Boolean) }))
    .filter((c) => c.words.length && c.endMs > c.startMs)
    .sort((a, b) => a.startMs - b.startMs);
  const captions: SceneCaptions | null =
    cues.length && cap.enabled !== false
      ? {
          x: num(layout.captionsX, 50, -20, 120),
          y: num(layout.captionsY, 74, -20, 120),
          style: buildTextStyle(obj(cap.style), { fontFamily: 'Montserrat', fontSize: 17, fontWeight: 700, color: '#FFFFFF', lineHeight: 1.25, widthPct: 84, shadow: true }),
          cues,
          activeColor: typeof cap.activeColor === 'string' ? safeColor(cap.activeColor, '#FACC15') : null,
          upper: cap.upper === true,
          anim: anim(cap.anim, 'fade'),
        }
      : null;
  const elementsShown = vis.elements !== false;
  const videoOverlays = elementsShown ? elements.filter((e) => e.media?.kind === 'video') : [];
  const fxPreset = FX_PRESETS.find((f) => f.id === obj(design.fx).id);

  // Layer stack: stored order first, then any layer not in it yet (new layers land on top).
  const defaultStack = [
    ...elements.map((e) => `el:${e.id}`),
    'ayahBadge',
    'translation',
    'arabic',
    ...(captions ? ['captions'] : []),
    ...customTexts.map((c) => `clip:${c.id}`),
  ];
  const known = new Set(defaultStack);
  const stored = Array.isArray(layout.layerOrder)
    ? layout.layerOrder.filter((x): x is string => typeof x === 'string' && known.has(x))
    : [];
  const storedSet = new Set(stored);
  const layerStack = [...new Set([...stored, ...defaultStack.filter((id) => !storedSet.has(id))])];

  return {
    durationMs: Math.max(1, num(input.durationMs, 60000, 1, 1e8)),
    words,
    repeats,
    ayahOrder,
    ayahStartMs,
    ayahEndMs,
    translations,
    arabic: {
      x: num(layout.arabicX, 50, -20, 120),
      y: num(layout.arabicY, 46, -20, 120),
      style: arabicStyle,
      visible: vis.arabic !== false,
      highlightEffect: String(design.highlightEffect ?? 'glow'),
      highlightColor: safeColor(typo.highlightColor, accent),
      autoWordHighlight: design.autoWordHighlight !== false,
    },
    translation: {
      x: num(layout.translationX, 50, -20, 120),
      y: num(layout.translationY, 70, -20, 120),
      style: translationStyle,
      visible: vis.translation !== false,
    },
    ayahBadge: {
      visible: vis.ayahBadge !== false && design.showAyahNumber !== false,
      x: num(layout.ayahBadgeX, 50, -20, 120),
      y: num(layout.ayahBadgeY, 20, -20, 120),
      scale: num(layout.ayahBadgeScale, 1, 0.2, 6),
      color: safeColor(typo.ayahBadgeColor, safeColor(typo.highlightColor, accent)),
      textColor: safeColor(typo.ayahBadgeTextColor, safeColor(typo.ayahBadgeColor, safeColor(typo.highlightColor, accent))),
    },
    elements,
    elementsVisible: elementsShown,
    customTexts,
    autoFitText: layout.autoFitText !== false,
    layerStack,
    lockedLayers: Array.isArray(layout.lockedLayers) ? layout.lockedLayers.filter((x): x is string => typeof x === 'string').slice(0, 200) : [],
    frameBorder: typeof layout.frameBorder === 'string' ? layout.frameBorder : 'none',
    textMode,
    phrases,
    phraseWindows,
    inlineNumber,
    textBlock: layout.textBlock === 'card' ? 'card' : 'apart',
    showReference: design.showReference === true,
    pointer: design.pointer === true,
    captions,
    stage: buildStage(design.clips, input.durationMs),
    fx: fxPreset ? { ...fxPreset, strength: num(obj(design.fx).strength, 0.7, 0, 1) } : null,
    videoOverlays,
    particles: design.particlesEnabled === true,
    accent,
    vignette: num(layout.vignetteIntensity, 45, 0, 100),
    transition: {
      id: transitionId,
      // Animations tab can override how the Ayah text enters / leaves; Transitions sets the default.
      inAnim: anim(design.textAnimIn, transitionPreset.in),
      outAnim: anim(design.textAnimOut, transitionPreset.out),
      durationMs: num(design.transitionMs, 450, 0, 3000),
    },
    filter: gradeOf(FILTER_PRESETS.find((f) => f.id === design.filter) ?? FILTER_PRESETS[0], design.adjust),
    backgroundBlur: num(layout.backgroundBlur, 0, 0, 40),
    branding: {
      watermarkText: typeof branding.watermarkText === 'string' ? branding.watermarkText.slice(0, 64) : '',
      logoUrl: safeImageSrc(branding.logoUrl),
      position: typeof branding.watermarkPosition === 'string' ? branding.watermarkPosition : 'bottom-center',
      logoScale: num(branding.logoScale, 1, 0.3, 6),
      logoShape: (['circle', 'rounded', 'square', 'original'] as const).find((x) => x === branding.logoShape) ?? 'circle',
      logoOpacity: num(branding.logoOpacity, 1, 0, 1),
      opacity: num(branding.watermarkOpacity, 1, 0, 1),
    },
    frame: {
      color: layout.frameColor ? safeColor(layout.frameColor, '#D4AF6A') : null,
      width: layout.frameWidth === undefined || layout.frameWidth === null ? null : num(layout.frameWidth, 1, 0, 20),
      radius: layout.frameRadius === undefined || layout.frameRadius === null ? null : num(layout.frameRadius, 16, 0, 200),
      inset: num(layout.frameInset, 9, 0, 60),
    },
    overlay:
      layout.overlayColor && num(layout.overlayOpacity, 0, 0, 1) > 0
        ? { color: safeColor(layout.overlayColor, '#000000'), opacity: num(layout.overlayOpacity, 0, 0, 1) }
        : null,
    highlightOffsetMs: num(design.highlightOffsetMs, 0, -1000, 1000),
    intro:
      input.intro && typeof input.intro.text === 'string' && input.intro.text.trim() && ayahOrder.length && (ayahStartMs.get(ayahOrder[0]) ?? 0) > 300
        ? { text: input.intro.text.slice(0, 200), end: ayahStartMs.get(ayahOrder[0]) ?? 0 }
        : null,
    meta: {
      surahName: input.meta?.surahName ?? '',
      surahNumber: input.meta?.surahNumber ?? 0,
      reciterName: input.meta?.reciterName ?? '',
    },
  };
}

// ---------------------------------------------------------------------------
// Deterministic animation math
// ---------------------------------------------------------------------------

interface AnimState {
  opacity: number;
  tx: number; // design units
  ty: number;
  scale: number;
  blur: number; // design units
}

const IDENTITY: AnimState = { opacity: 1, tx: 0, ty: 0, scale: 1, blur: 0 };
const easeOutCubic = (p: number) => 1 - Math.pow(1 - p, 3);
const easeOutBack = (p: number) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2);
};

/**
 * @param p progress 0..1 where 1 = fully settled (for "out", pass the remaining fraction)
 */
export function animationState(id: AnimationId, p: number, phase: 'in' | 'out'): AnimState {
  if (id === 'none' || p >= 1) return IDENTITY;
  const q = Math.max(0, Math.min(1, p));
  const e = easeOutCubic(q);
  const dir = phase === 'in' ? 1 : -1; // out keeps moving in the same direction
  const D = 22; // travel distance in design units
  switch (id) {
    case 'fade':
      return { ...IDENTITY, opacity: e };
    case 'slide-up':
      return { ...IDENTITY, opacity: e, ty: dir * (1 - e) * D };
    case 'slide-down':
      return { ...IDENTITY, opacity: e, ty: -dir * (1 - e) * D };
    case 'slide-left':
      return { ...IDENTITY, opacity: e, tx: dir * (1 - e) * D * 1.6 };
    case 'slide-right':
      return { ...IDENTITY, opacity: e, tx: -dir * (1 - e) * D * 1.6 };
    case 'zoom-in':
      return { ...IDENTITY, opacity: e, scale: 0.82 + 0.18 * e };
    case 'zoom-out':
      return { ...IDENTITY, opacity: e, scale: 1 + 0.16 * (1 - e) };
    case 'pop':
      return { ...IDENTITY, opacity: Math.min(1, q * 2), scale: phase === 'in' ? 0.6 + 0.4 * easeOutBack(q) : 0.85 + 0.15 * e };
    case 'blur':
      return { ...IDENTITY, opacity: e, blur: (1 - e) * 8 };
    case 'rise-glow':
      return { ...IDENTITY, opacity: e, ty: dir * (1 - e) * 14, blur: (1 - e) * 3 };
    default:
      return IDENTITY;
  }
}

function windowAnim(
  t: number,
  start: number,
  end: number,
  inAnim: AnimationId,
  outAnim: AnimationId,
  durMs: number,
): AnimState {
  if (durMs <= 0) return IDENTITY;
  const dur = Math.min(durMs, Math.max(1, (end - start) / 2));
  if (t < start + dur && inAnim !== 'none') return animationState(inAnim, (t - start) / dur, 'in');
  if (t > end - dur && outAnim !== 'none') return animationState(outAnim, (end - t) / dur, 'out');
  return IDENTITY;
}

// ---------------------------------------------------------------------------
// Timeline queries
// ---------------------------------------------------------------------------

/** The Ayah displayed at time t: shown from its start until the next Ayah starts. */
export function activeAyahAt(scene: Scene, t: number): { ayah: number; start: number; end: number } | null {
  if (scene.ayahOrder.length === 0) return null;
  // During the intro (Isti'adha) no Ayah is on screen yet.
  if (scene.intro && t < scene.intro.end) return null;
  let idx = 0;
  for (let i = 0; i < scene.ayahOrder.length; i += 1) {
    if ((scene.ayahStartMs.get(scene.ayahOrder[i]) ?? 0) <= t) idx = i;
  }
  const ayah = scene.ayahOrder[idx];
  const start = idx === 0 ? (scene.intro ? scene.intro.end : 0) : (scene.ayahStartMs.get(ayah) ?? 0);
  const next = scene.ayahOrder[idx + 1];
  const end = next !== undefined ? (scene.ayahStartMs.get(next) ?? scene.durationMs) : scene.durationMs;
  return { ayah, start, end };
}

/** The phrase on screen at time t (only when the text is shown phrase by phrase). */
export function activePhraseAt(scene: Scene, t: number): { phrase: ScenePhrase; start: number; end: number } | null {
  let w: Scene['phraseWindows'][number] | null = null;
  for (const x of scene.phraseWindows) if (x.start <= t) w = x;
  return w ? { phrase: scene.phrases[w.phrase], start: w.start, end: w.end } : null;
}

/** Words this short are in the text but not in the voice (a Bismillah the reciter leaves out). */
const UNSAID_MS = 20;

function activeWordId(scene: Scene, ayah: number, t: number): number | null {
  const ayahEnd = scene.ayahEndMs.get(ayah) ?? 0;
  if (t > ayahEnd) return null;
  let id: number | null = null;
  let at = -1;
  for (const list of [scene.words, scene.repeats]) {
    for (const w of list) {
      if (w.ayahNumber !== ayah || w.startMs > t || w.startMs < at || w.endMs - w.startMs <= UNSAID_MS) continue;
      id = w.wordId;
      at = w.startMs;
    }
  }
  return id;
}

const CUE_ANIM_MS = 180;
/** When each word of a caption lights up: its time is shared out by the length of the words. */
function cueWordStarts(c: SceneCaptions['cues'][number]): number[] {
  const size = c.words.map((w) => w.length + 2);
  const all = size.reduce((a, b) => a + b, 0);
  let at = c.startMs;
  return size.map((n) => {
    const from = at;
    at += ((c.endMs - c.startMs) * n) / all;
    return Math.round(from);
  });
}

/**
 * Times at which the rendered frame changes. Between two consecutive key times the frame is
 * constant, so the renderer only needs one screenshot per key time. Animation windows are
 * sampled at `fps` so motion is as smooth as the output video.
 */
export function sceneKeyTimes(scene: Scene, fps: number, maxFrames = 6000): number[] {
  const set = new Set<number>([0]);
  const add = (t: number) => {
    if (t >= 0 && t < scene.durationMs) set.add(Math.round(t));
  };
  const sample = (from: number, to: number, step: number) => {
    for (let t = from; t < to; t += step) add(t);
    add(to);
  };
  let step = 1000 / Math.max(1, fps);

  const build = () => {
    set.clear();
    set.add(0);
    for (const w of [...scene.words, ...scene.repeats]) {
      add(w.startMs);
      add(w.endMs);
    }
    const tDur = scene.transition.durationMs;
    if (scene.intro) {
      add(scene.intro.end);
      if (tDur > 0 && scene.transition.outAnim !== 'none') sample(Math.max(0, scene.intro.end - Math.min(tDur, scene.intro.end / 2)), scene.intro.end, step);
    }
    for (const w of scene.phraseWindows) {
      add(w.start);
      const d = Math.min(tDur, (w.end - w.start) / 2);
      if (d <= 0) continue;
      if (w.start > 0 && scene.transition.inAnim !== 'none') sample(w.start, w.start + d, step);
      if (scene.transition.outAnim !== 'none') sample(w.end - d, w.end, step);
    }
    for (const c of scene.captions?.cues ?? []) {
      add(c.startMs);
      add(c.endMs);
      if (scene.captions!.activeColor) for (const at of cueWordStarts(c)) add(at);
      const d = Math.min(CUE_ANIM_MS, (c.endMs - c.startMs) / 3);
      if (scene.captions!.anim !== 'none') {
        sample(c.startMs, c.startMs + d, step);
        sample(c.endMs - d, c.endMs, step);
      }
    }
    for (const ayah of scene.ayahOrder) {
      const win = activeAyahAt(scene, scene.ayahStartMs.get(ayah) ?? 0);
      if (!win) continue;
      add(win.start);
      add(scene.ayahEndMs.get(ayah) ?? win.end);
      if (tDur > 0) {
        const d = Math.min(tDur, (win.end - win.start) / 2);
        if (scene.transition.inAnim !== 'none') sample(win.start, win.start + d, step);
        if (scene.transition.outAnim !== 'none') sample(win.end - d, win.end, step);
      }
    }
    for (const c of scene.customTexts) {
      add(c.startMs);
      add(c.endMs);
      const d = Math.min(400, (c.endMs - c.startMs) / 2);
      if (c.animIn !== 'none') sample(c.startMs, c.startMs + d, step);
      if (c.animOut !== 'none') sample(c.endMs - d, c.endMs, step);
    }
    for (const e of scene.elements) {
      const s = e.startMs ?? 0;
      add(s);
      if (e.endMs !== null) add(e.endMs);
      if (e.animIn !== 'none') sample(s, s + 400, step);
      if (e.animOut !== 'none') sample((e.endMs ?? scene.durationMs) - 400, e.endMs ?? scene.durationMs, step);
      if (e.type === 'progress_bar' || (e.type === 'timer' && (e.variant === 'bar' || e.variant === 'ring'))) sample(0, scene.durationMs, Math.max(step, 250));
      else if (e.type === 'timer') sample(0, scene.durationMs, 1000);
    }
  };

  build();
  // Keep render cost bounded on very long or very busy timelines.
  while (set.size > maxFrames && step < 200) {
    step *= 2;
    build();
  }
  return Array.from(set).sort((a, b) => a - b);
}

// ---------------------------------------------------------------------------
// HTML rendering
// ---------------------------------------------------------------------------

export interface RenderSize {
  width: number;
  height: number;
}

function textCss(s: TextStyle, u: number, extra: AnimState): string {
  const shadows: string[] = [];
  if (s.shadow) shadows.push(`0 ${(1.2 * u).toFixed(2)}px ${(5 * u).toFixed(2)}px ${s.shadowColor}`);
  if (s.glow > 0) shadows.push(`0 0 ${(s.glow * u).toFixed(2)}px ${s.glowColor}`);
  const parts = [
    `font-family:'${s.fontFamily}',serif`,
    `font-size:${(s.fontSize * u).toFixed(2)}px`,
    `font-weight:${s.fontWeight}`,
    `font-style:${s.italic ? 'italic' : 'normal'}`,
    `line-height:${s.lineHeight}`,
    `letter-spacing:${(s.letterSpacing * u).toFixed(2)}px`,
    `color:${s.color}`,
    `text-align:${s.align}`,
    `opacity:${(s.opacity * extra.opacity).toFixed(3)}`,
  ];
  if (shadows.length) parts.push(`text-shadow:${shadows.join(',')}`);
  if (s.strokeWidth > 0) {
    parts.push(`-webkit-text-stroke:${(s.strokeWidth * u).toFixed(2)}px ${s.strokeColor}`, 'paint-order:stroke fill');
  }
  if (s.panel) {
    parts.push(
      `background:${hexToRgba(s.panel.color, s.panel.opacity)}`,
      `border-radius:${(s.panel.radius * u).toFixed(2)}px`,
      `padding:${(s.panel.padding * u).toFixed(2)}px ${(s.panel.padding * 1.4 * u).toFixed(2)}px`,
    );
  }
  if (extra.blur > 0) parts.push(`filter:blur(${(extra.blur * u).toFixed(2)}px)`);
  return parts.join(';');
}

function gradientCss(s: TextStyle): string {
  if (!s.gradient) return '';
  return `background-image:linear-gradient(180deg,${s.gradient[0]},${s.gradient[1]});-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent`;
}

function placeCss(x: number, y: number, rotation: number, a: AnimState, u: number, z: number, sx = 1, sy = 1): string {
  const scale = sx === 1 && sy === 1 ? a.scale.toFixed(4) : `${(a.scale * sx).toFixed(4)},${(a.scale * sy).toFixed(4)}`;
  return [
    'position:absolute',
    `left:${x}%`,
    `top:${y}%`,
    `z-index:${z}`,
    `transform:translate(-50%,-50%) translate(${(a.tx * u).toFixed(2)}px,${(a.ty * u).toFixed(2)}px) rotate(${rotation}deg) scale(${scale})`,
    'transform-origin:50% 50%',
  ].join(';');
}

/** CSS for a frame style (also used for the Design panel's frame thumbnails). */
export function frameBorderCss(border: string, u: number, f?: Scene['frame']): string {
  const css = frameBaseCss(border, u, f?.inset ?? 9);
  if (!css || !f) return css;
  const px = (v: number) => `${(v * u).toFixed(2)}px`;
  // Later declarations override the style's own border colour / width / radius.
  return (
    css +
    (f.color ? `;border-color:${f.color}` : '') +
    (f.width !== null ? `;border-width:${px(f.width)}` : '') +
    (f.radius !== null ? `;border-radius:${px(f.radius)}` : '')
  );
}

function frameBaseCss(border: string, u: number, inset: number): string {
  const px = (v: number) => `${(v * u).toFixed(2)}px`;
  const gold = (a: number) => `rgba(212,175,106,${a})`;
  const base = `position:absolute;left:${px(inset)};right:${px(inset)};top:${px(inset)};bottom:${px(inset)};pointer-events:none;z-index:1;`;
  const r = (v: string) => `border-radius:${v};`;
  switch (border) {
    case 'none':
      return '';
    case 'islamic-arch':
      return base + r(`999px 999px ${px(4)} ${px(4)}`) + `border:${px(1)} solid ${gold(0.55)}`;
    case 'double-line':
      return base + r(px(16)) + `border:${px(2.4)} double ${gold(0.65)}`;
    case 'ornate-corner':
      return base + r(px(12)) + `border:${px(2)} solid ${gold(0.5)};box-shadow:inset 0 0 0 ${px(1)} ${gold(0.3)}`;
    case 'classic-frame':
      return base + r(px(8)) + `border:${px(3.5)} double ${gold(0.7)};box-shadow:inset 0 0 ${px(16)} ${gold(0.2)}`;
    case 'modern-minimal':
      return base + r(px(16)) + `border:${px(1)} solid rgba(255,255,255,0.25)`;
    case 'glass-bezel':
      return base + r(px(24)) + `border:${px(2)} solid rgba(255,255,255,0.3);box-shadow:inset 0 0 ${px(24)} rgba(255,255,255,0.12)`;
    case 'arabesque-gold':
      return base + r(px(16)) + `border:${px(3)} solid ${gold(0.75)};box-shadow:0 0 ${px(20)} ${gold(0.25)}`;
    case 'emerald-glow':
      return base + r(px(16)) + `border:${px(2)} solid rgba(13,128,106,0.8);box-shadow:0 0 ${px(22)} rgba(13,128,106,0.45)`;
    case 'royal-double':
      return base + r(`999px 999px ${px(4)} ${px(4)}`) + `border:${px(3.5)} double ${gold(0.7)}`;
    case 'calligraphy-arch':
      return base + r(`${px(120)} ${px(120)} ${px(12)} ${px(12)}`) + `border:${px(2)} solid ${gold(0.6)}`;
    case 'mihrab-dome':
      return base + r(`999px 999px ${px(16)} ${px(16)}`) + `border:${px(2)} solid ${gold(0.65)};box-shadow:inset 0 0 ${px(20)} ${gold(0.18)}`;
    case 'octagon-star':
      return base + r(px(24)) + `border:${px(2)} solid ${gold(0.55)};box-shadow:inset 0 0 0 ${px(2)} rgba(13,128,106,0.4)`;
    case 'crescent-crest':
      return base + r(px(16)) + `border:${px(1)} solid ${gold(0.6)};box-shadow:inset 0 0 ${px(30)} ${gold(0.18)}`;
    case 'vintage-parchment':
      return base + r(px(8)) + `border:${px(2)} solid rgba(253,230,138,0.45);box-shadow:inset 0 0 ${px(24)} rgba(245,158,11,0.15)`;
    case 'neon-teal':
      return base + r(px(16)) + `border:${px(2)} solid rgba(45,212,191,0.75);box-shadow:0 0 ${px(20)} rgba(45,212,191,0.4)`;
    case 'sapphire-edge':
      return base + r(px(16)) + `border:${px(2)} solid rgba(56,189,248,0.7);box-shadow:0 0 ${px(18)} rgba(56,189,248,0.35)`;
    case 'ruby-velvet':
      return base + r(px(16)) + `border:${px(2)} solid rgba(251,113,133,0.7);box-shadow:0 0 ${px(18)} rgba(244,63,94,0.35)`;
    case 'amethyst-royal':
      return base + r(px(16)) + `border:${px(2)} solid rgba(167,139,250,0.7);box-shadow:0 0 ${px(18)} rgba(167,139,250,0.35)`;
    case 'dotted-gold':
      return base + r(px(16)) + `border:${px(2)} dotted ${gold(0.7)}`;
    case 'dashed-safe':
      return base + r(px(16)) + `border:${px(1)} dashed ${gold(0.6)}`;
    case 'gold-thin':
    default:
      return base + r(px(16)) + `border:${px(1)} solid ${gold(0.35)}`;
  }
}

let uidCounter = 0;
function svgMarkup(key: string, color: string, widthPx: number, flipX: boolean): string {
  const lib = getLibraryElement(key);
  if (!lib) return '';
  const uid = `qr${(uidCounter = (uidCounter + 1) % 1e9)}`;
  const inner = lib.svg.replace(/id="g"/g, `id="${uid}"`).replace(/url\(#g\)/g, `url(#${uid})`);
  const h = widthPx * lib.aspect;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 ${(100 * lib.aspect).toFixed(2)}" width="${widthPx.toFixed(2)}" height="${h.toFixed(2)}" style="display:block;color:${color};overflow:visible${flipX ? ';transform:scaleX(-1)' : ''}">${inner}</svg>`;
}

function fmtClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function elementInner(scene: Scene, e: SceneElement, u: number, t: number, canvasW = 288 * u): string {
  const w = (base: number) => base * e.scale * u;
  switch (e.type) {
    case 'text': {
      if (!e.text || !e.text.content.trim()) return '';
      const st = { ...e.text.style, fontSize: e.text.style.fontSize * e.scale };
      return `<div dir="auto" style="width:${((st.widthPct / 100) * canvasW).toFixed(2)}px;max-width:none;${textCss(st, u, IDENTITY)};white-space:pre-wrap"><span style="${gradientCss(st)}">${escapeHtml(e.text.content)}</span></div>`;
    }
    case 'timer': {
      const font = `font-family:'Inter',sans-serif;font-weight:700;color:${e.color};text-shadow:0 ${(1 * u).toFixed(2)}px ${(4 * u).toFixed(2)}px rgba(0,0,0,0.7);white-space:nowrap`;
      const pct = Math.max(0, Math.min(1, t / scene.durationMs));
      switch (e.variant) {
        case 'remaining':
          return `<div style="${font};font-size:${w(14).toFixed(2)}px">-${fmtClock(scene.durationMs - t)}</div>`;
        case 'ring': {
          const r = 42;
          const c = 2 * Math.PI * r;
          const size = w(40);
          return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size.toFixed(2)}" height="${size.toFixed(2)}" style="display:block;color:${e.color}"><circle cx="50" cy="50" r="${r}" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="8"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(c * pct).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 50 50)"/><text x="50" y="58" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="22" fill="currentColor">${fmtClock(t)}</text></svg>`;
        }
        case 'ayah-counter': {
          const active = activeAyahAt(scene, t);
          const idx = active ? scene.ayahOrder.indexOf(active.ayah) + 1 : 1;
          return `<div style="${font};font-size:${w(11).toFixed(2)}px;background:rgba(7,17,31,0.55);border:${(0.8 * u).toFixed(2)}px solid ${hexToRgba(e.color, 0.5)};border-radius:999px;padding:${w(2.5).toFixed(2)}px ${w(8).toFixed(2)}px">Ayah ${idx} / ${Math.max(1, scene.ayahOrder.length)}</div>`;
        }
        case 'bar':
          return `<div style="width:${w(150).toFixed(2)}px;height:${w(3).toFixed(2)}px;border-radius:999px;background:rgba(255,255,255,0.2);overflow:hidden"><div style="height:100%;width:${(pct * 100).toFixed(2)}%;background:${e.color}"></div></div>`;
        case 'elapsed':
        default:
          return `<div style="${font};font-size:${w(14).toFixed(2)}px">${fmtClock(t)} / ${fmtClock(scene.durationMs)}</div>`;
      }
    }
    case 'library':
      return svgMarkup(e.assetKey ?? '', e.color, w(getLibraryElement(e.assetKey)?.baseWidth ?? 60), e.flipX);
    case 'media': {
      if (!e.media) return '';
      const mw = w(e.baseWidth);
      const round = e.media.shape === 'circle' ? '50%' : e.media.shape === 'rounded' ? `${(mw * 0.06).toFixed(2)}px` : '0';
      const line = e.media.outline ? `;box-shadow:0 0 0 ${(1.6 * u).toFixed(2)}px ${e.media.outline}` : '';
      const box = `width:${mw.toFixed(2)}px;height:${(mw * e.aspect).toFixed(2)}px;border-radius:${round};overflow:hidden${line}`;
      // A video is drawn below this layer (by the editor and by FFmpeg); this box only marks its place.
      if (e.media.kind === 'video') return `<div data-video-box="1" style="${box}"></div>`;
      if (!e.media.src) return `<div style="${box};background:rgba(255,255,255,0.12)"></div>`;
      return `<div style="${box}"><img src="${escapeHtml(e.media.src)}" alt="" draggable="false" style="display:block;width:100%;height:100%;object-fit:${e.media.shape === 'none' ? 'contain' : 'cover'}${e.flipX ? ';transform:scaleX(-1)' : ''}" /></div>`;
    }
    case 'doodle': {
      const dw = w(e.baseWidth);
      const lines = (e.strokes ?? [])
        .map((x) => {
          const line = (c: string, width: number, extra = '') => `<path d="${x.d}" fill="none" stroke="${c}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
          if (x.k === 'neon') return line(x.c, x.w * 3.2, ' stroke-opacity="0.25"') + line(x.c, x.w * 1.9, ' stroke-opacity="0.55"') + line('#FFFFFF', x.w * 0.8);
          if (x.k === 'highlighter') return line(x.c, x.w, ' stroke-opacity="0.42"');
          return line(x.c, x.w);
        })
        .join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 ${(100 * e.aspect).toFixed(2)}" width="${dw.toFixed(2)}" height="${(dw * e.aspect).toFixed(2)}" style="display:block;overflow:visible${e.flipX ? ';transform:scaleX(-1)' : ''}">${lines}</svg>`;
    }
    case 'link':
      return linkMarkup(e, u, w);
    case 'bismillah_banner':
      return `<div dir="rtl" lang="ar" style="font-family:'Amiri Quran','Amiri',serif;font-size:${w(13).toFixed(2)}px;color:${e.color};white-space:nowrap;text-shadow:0 ${(1 * u).toFixed(2)}px ${(4 * u).toFixed(2)}px rgba(0,0,0,0.8)">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`;
    case 'surah_header': {
      // 'title': the name alone, as large plain writing.
      if (e.variant === 'title') return `<div style="font-family:'Playfair Display',serif;font-weight:700;font-size:${w(19).toFixed(2)}px;line-height:1.2;color:${e.color};white-space:nowrap;text-shadow:0 ${(1 * u).toFixed(2)}px ${(5 * u).toFixed(2)}px rgba(0,0,0,0.6)">${escapeHtml(`Surah ${scene.meta.surahName || ''}`.trim())}</div>`;
      const label = escapeHtml(`${scene.meta.surahName || 'Surah'} • ${scene.meta.surahNumber || ''}`.trim());
      return `<div style="font-family:'Inter',sans-serif;font-weight:700;font-size:${w(8.5).toFixed(2)}px;color:${e.color};white-space:nowrap;border:${(0.8 * u).toFixed(2)}px solid ${hexToRgba(e.color, 0.45)};background:rgba(7,17,31,0.7);border-radius:999px;padding:${w(2.5).toFixed(2)}px ${w(9).toFixed(2)}px">${label}</div>`;
    }
    case 'reciter_badge': {
      const label = escapeHtml(scene.meta.reciterName || 'Reciter');
      return `<div style="font-family:'Inter',sans-serif;font-weight:600;font-size:${w(8).toFixed(2)}px;color:#F5F1E8;white-space:nowrap;background:${hexToRgba(e.color, 0.25)};border:${(0.8 * u).toFixed(2)}px solid ${hexToRgba(e.color, 0.6)};border-radius:999px;padding:${w(2.5).toFixed(2)}px ${w(8).toFixed(2)}px">${label}</div>`;
    }
    case 'gold_divider':
      return svgMarkup('divider-fade', e.color, w(96), false);
    case 'arch_frame':
      return svgMarkup('frame-arch', e.color, w(200), false);
    case 'crescent_stars':
      return svgMarkup('crescent', e.color, w(34), false);
    case 'progress_bar': {
      const pct = Math.max(0, Math.min(100, (t / scene.durationMs) * 100));
      return `<div style="width:${w(112).toFixed(2)}px;height:${w(4).toFixed(2)}px;border-radius:999px;background:rgba(255,255,255,0.2);overflow:hidden"><div style="height:100%;width:${pct.toFixed(2)}%;background:${e.color}"></div></div>`;
    }
    case 'waveform_viz': {
      const bars = [0.4, 0.75, 0.55, 1, 0.65, 0.85, 0.45, 0.7, 0.5, 0.9, 0.6, 0.35];
      return `<div style="display:flex;align-items:center;gap:${w(1.6).toFixed(2)}px;height:${w(20).toFixed(2)}px">${bars
        .map((b) => `<span style="display:block;width:${w(2.4).toFixed(2)}px;height:${(b * w(20)).toFixed(2)}px;border-radius:999px;background:${e.color}"></span>`)
        .join('')}</div>`;
    }
    default:
      return '';
  }
}

/** A link, a phone number or a @name as a sticker, with a QR code when it has one. */
function linkMarkup(e: SceneElement, u: number, w: (n: number) => number): string {
  const text = e.text?.content.trim() ?? '';
  if (!text) return '';
  if (e.variant === 'qr' && e.qr) {
    const side = w(64).toFixed(2);
    return (
      `<div style="background:#FFFFFF;border-radius:${w(7).toFixed(2)}px;padding:${w(5).toFixed(2)}px;text-align:center;box-shadow:0 ${(2 * u).toFixed(2)}px ${(8 * u).toFixed(2)}px rgba(0,0,0,0.35)">` +
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${e.qr.size} ${e.qr.size}" width="${side}" height="${side}" shape-rendering="crispEdges" style="display:block"><path d="${e.qr.path}" fill="#07111F"/></svg>` +
      `<div style="max-width:${side}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:700 ${w(6).toFixed(2)}px 'Inter',sans-serif;color:#07111F;margin-top:${w(3).toFixed(2)}px">${escapeHtml(text)}</div></div>`
    );
  }
  const s = w(11);
  const icon = text.startsWith('@')
    ? '<circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/>'
    : /^[+\d][\d\s()-]{5,}$/.test(text)
      ? '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>'
      : '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>';
  const look =
    e.variant === 'glass'
      ? `background:rgba(7,17,31,0.55);color:${e.color};border:${(0.8 * u).toFixed(2)}px solid ${hexToRgba(e.color, 0.55)}`
      : e.variant === 'plain'
        ? `color:${e.color};text-shadow:0 ${(1 * u).toFixed(2)}px ${(4 * u).toFixed(2)}px rgba(0,0,0,0.8)`
        : `background:${e.color};color:${isLight(e.color) ? '#07111F' : '#FFFFFF'};box-shadow:0 ${(1.5 * u).toFixed(2)}px ${(6 * u).toFixed(2)}px rgba(0,0,0,0.35)`;
  return (
    `<div style="display:flex;align-items:center;gap:${(s * 0.4).toFixed(2)}px;white-space:nowrap;border-radius:${w(6).toFixed(2)}px;padding:${w(4).toFixed(2)}px ${w(8).toFixed(2)}px;font:700 ${s.toFixed(2)}px 'Inter',sans-serif;${look}">` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${s.toFixed(2)}" height="${s.toFixed(2)}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="flex:none">${icon}</svg>${escapeHtml(text)}</div>`
  );
}
function isLight(color: string): boolean {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (!m) return true;
  return parseInt(m[1], 16) * 0.3 + parseInt(m[2], 16) * 0.59 + parseInt(m[3], 16) * 0.11 > 150;
}

/** The hand that points at a word (stands below it). */
const HAND =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 92" style="display:block;width:100%;overflow:visible"><path d="M24 90 C18 78 9 68 6 58 c-2-6 4-10 8-5 l7 9 V13 c0-10 13-10 13 0 v25 c1-7 12-7 12 1 v4 c1-6 11-5 11 2 v5 c2-5 9-3 9 3 v16 c0 9-5 14-7 21 z" fill="#F6CFA8" stroke="#7A4A25" stroke-width="2.4" stroke-linejoin="round"/><path d="M24 12 c0-5 7-5 7 0 v5 h-7 z" fill="#FDEBDD"/><path d="M34 40v14M46 44v11M57 48v9" stroke="#B9825A" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';

const arabicDigits = (n: number) => String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
/** The sign at the end of an ayah with its number, as large as the text around it. */
function ayahSign(scene: Scene, ayah: number, s: TextStyle, u: number): string {
  const px = s.fontSize * u * 1.12;
  const c = scene.ayahBadge.color;
  const n = arabicDigits(ayah);
  return (
    `<span data-ayah-sign="${ayah}" style="position:relative;display:inline-flex;flex:none;align-items:center;justify-content:center;width:${px.toFixed(2)}px;height:${px.toFixed(2)}px;margin:0 0.12em;-webkit-text-stroke:0;letter-spacing:0">` +
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${px.toFixed(2)}" height="${px.toFixed(2)}" style="position:absolute;inset:0;overflow:visible;color:${c}"><g fill="none" stroke="currentColor"><rect x="19" y="19" width="62" height="62" rx="5" stroke-width="4.5"/><rect x="19" y="19" width="62" height="62" rx="5" stroke-width="4.5" transform="rotate(45 50 50)"/><circle cx="50" cy="50" r="29" stroke-width="2.5"/></g></svg>` +
    `<span style="position:relative;font-family:'Amiri',serif;font-weight:700;line-height:1;font-size:${(px * (n.length > 2 ? 0.3 : 0.4)).toFixed(2)}px;color:${scene.ayahBadge.textColor};-webkit-text-fill-color:${scene.ayahBadge.textColor};text-shadow:none">${n}</span></span>`
  );
}

interface TextRun {
  words: SceneWord[];
  /** Number shown after the last word. */
  sign: number | null;
}
/** The Quran words of one block: canonical tokens verbatim, one span per word. */
function arabicWords(scene: Scene, run: TextRun, s: TextStyle, u: number, hlId: number | null): string {
  const effect = scene.arabic.highlightEffect;
  const spans = run.words.map((w) => {
    const isActive = w.wordId === hlId;
    let st = `display:inline-block;padding:0.06em 0.22em;${gradientCss(s)}`;
    if (isActive && scene.arabic.autoWordHighlight) st += `;${highlightCss(effect, scene.arabic.highlightColor, u)}`;
    else if (effect === 'fade' && hlId !== null && scene.arabic.autoWordHighlight) st += ';opacity:0.45';
    const word = `<span style="${st}">${escapeHtml(w.token)}</span>`;
    // The hand stands beside the word in the layout, so it takes no room and never moves the text.
    return isActive && scene.pointer ? `<span style="position:relative;display:inline-block;z-index:3">${word}<span data-hand="1" style="position:absolute;left:50%;top:78%;width:0.95em;transform:translateX(-36%);-webkit-text-stroke:0;filter:drop-shadow(0 ${(1.5 * u).toFixed(2)}px ${(2 * u).toFixed(2)}px rgba(0,0,0,0.45))">${HAND}</span></span>` : word;
  });
  // The number never stands alone on a line: it is tied to the last word.
  if (run.sign !== null && spans.length) spans[spans.length - 1] = `<span style="display:inline-flex;align-items:center;white-space:nowrap">${spans[spans.length - 1]}${ayahSign(scene, run.sign, s, u)}</span>`;
  return `<div style="display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:0.1em 0.05em">${spans.join(' ')}</div>`;
}

function highlightCss(effect: string, color: string, u: number): string {
  switch (effect) {
    case 'fill':
      return `background:${color};color:#07111F;-webkit-text-fill-color:#07111F;border-radius:0.3em`;
    case 'underline':
      return `color:${color};-webkit-text-fill-color:${color};box-shadow:inset 0 -${(2.5 * u).toFixed(2)}px 0 ${color}`;
    case 'box':
      return `color:${color};-webkit-text-fill-color:${color};box-shadow:inset 0 0 0 ${(1 * u).toFixed(2)}px ${color};background:rgba(7,17,31,0.55);border-radius:0.3em`;
    case 'scale':
      return `color:${color};-webkit-text-fill-color:${color};transform:scale(1.12);text-shadow:0 0 ${(8 * u).toFixed(2)}px ${color}`;
    case 'fade':
      return `color:${color};-webkit-text-fill-color:${color}`;
    case 'glow':
    default:
      return `color:${color};-webkit-text-fill-color:${color};text-shadow:0 0 ${(9 * u).toFixed(2)}px ${color},0 0 ${(18 * u).toFixed(2)}px ${color}`;
  }
}

/** z-index of a layer from the shared stack (10 = bottom). Unknown ids fall back to `fallback`. */
function zOf(scene: Scene, id: string, fallback: number): number {
  const i = scene.layerStack.indexOf(id);
  return i === -1 ? fallback : 10 + i;
}

function lockAttr(scene: Scene, id: string): string {
  return scene.lockedLayers.includes(id) ? ' data-locked="1"' : '';
}

// ---------------------------------------------------------------------------
// Auto-fit: keep long Ayahs from overlapping the translation / Ayah badge.
// Pure estimate from the text and style (no DOM), so the editor and the renderer agree exactly.
// ---------------------------------------------------------------------------

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF]/g;

/** Estimated rendered height (px) of a wrapped text block. */
function estimateTextHeight(words: string[], s: TextStyle, boxPx: number, u: number, arabic: boolean): number {
  const fontPx = s.fontSize * u;
  const charEm = arabic ? 0.5 : 0.52;
  const wordExtraEm = arabic ? 0.44 + 0.3 : 0.28;
  const usable = Math.max(fontPx * 2, boxPx - (s.panel ? s.panel.padding * 2.8 * u : 0));
  let lines = 1;
  let cur = 0;
  for (const w of words) {
    const len = arabic ? w.replace(ARABIC_MARKS, '').length : w.length;
    const wpx = (len * charEm + wordExtraEm) * fontPx + Math.max(0, s.letterSpacing) * u * len;
    if (cur > 0 && cur + wpx > usable) {
      lines += 1;
      cur = wpx;
    } else {
      cur += wpx;
    }
  }
  const lineH = fontPx * s.lineHeight + (arabic ? fontPx * 0.12 : 0);
  return lines * lineH + (s.panel ? s.panel.padding * 2 * u : 0);
}

interface Extent {
  top: number;
  bottom: number;
}

/** Largest font scale (0.45..1) whose block fits between the obstacles above and below its centre. */
function fitScale(words: string[], s: TextStyle, cyPx: number, boxPx: number, u: number, arabic: boolean, obstacles: Extent[], H: number): number {
  const gap = 4 * u;
  let top = H * 0.03;
  let bottom = H * 0.97;
  for (const o of obstacles) {
    if (o.bottom <= cyPx) top = Math.max(top, o.bottom + gap);
    else if (o.top >= cyPx) bottom = Math.min(bottom, o.top - gap);
  }
  const half = Math.max(0, Math.min(cyPx - top, bottom - cyPx));
  let scale = 1;
  for (let i = 0; i < 14; i += 1) {
    const h = estimateTextHeight(words, { ...s, fontSize: s.fontSize * scale }, boxPx, u, arabic);
    if (h / 2 <= half || scale <= 0.45) break;
    scale *= 0.94;
  }
  return Math.max(0.45, scale);
}

/** What is measured for the number at the end of an ayah. */
const SIGN_ROOM = 'ممم';
function fitTextLayers(scene: Scene, ayah: number, run: TextRun, size: RenderSize, u: number): { arabic: TextStyle; translation: TextStyle } {
  const ar = scene.arabic.style;
  const tr = scene.translation.style;
  if (!scene.autoFitText) return { arabic: ar, translation: tr };
  const H = size.height;
  const W = size.width;
  const arWords = [...run.words.map((w) => w.token), ...(run.sign !== null ? [SIGN_ROOM] : [])];
  const trText = scene.translations.get(ayah) ?? '';
  const trWords = trText.split(/\s+/).filter(Boolean);
  const arCy = (scene.arabic.y / 100) * H;
  const trCy = (scene.translation.y / 100) * H;
  const arBox = (ar.widthPct / 100) * W;
  const trBox = (tr.widthPct / 100) * W;

  const badge: Extent[] = [];
  if (scene.ayahBadge.visible && !scene.inlineNumber) {
    const half = (34 * scene.ayahBadge.scale * u) / 2;
    const by = (scene.ayahBadge.y / 100) * H;
    badge.push({ top: by - half, bottom: by + half });
  }
  const showTr = scene.translation.visible && trWords.length > 0;

  // 1) translation at its own size (it is usually short) is an obstacle for the Arabic.
  const trH0 = showTr ? estimateTextHeight(trWords, tr, trBox, u, false) : 0;
  const trExtent0: Extent[] = showTr ? [{ top: trCy - trH0 / 2, bottom: trCy + trH0 / 2 }] : [];
  const arScale = scene.arabic.visible && arWords.length
    ? fitScale(arWords, ar, arCy, arBox, u, true, [...badge, ...trExtent0], H)
    : 1;
  const arabic = arScale < 1 ? { ...ar, fontSize: ar.fontSize * arScale } : ar;

  // 2) then the translation fits around the (fitted) Arabic block.
  let translation = tr;
  if (showTr) {
    const arH = scene.arabic.visible && arWords.length ? estimateTextHeight(arWords, arabic, arBox, u, true) : 0;
    const arExtent: Extent[] = arH ? [{ top: arCy - arH / 2, bottom: arCy + arH / 2 }] : [];
    const trScale = fitScale(trWords, tr, trCy, trBox, u, false, [...badge, ...arExtent], H);
    if (trScale < 1) translation = { ...tr, fontSize: tr.fontSize * trScale };
  }
  return { arabic, translation };
}

interface CardBlock extends TextRun {
  translation: string;
}
/** Arabic and translation together in one card; on a page, every ayah below the other. */
function cardMarkup(scene: Scene, blocks: CardBlock[], a: AnimState, hlId: number | null, size: RenderSize, u: number): string {
  const ar = scene.arabic.style;
  const tr = scene.translation.style;
  const panel = ar.panel;
  const pad = panel ? panel.padding * u : 0;
  const box = (ar.widthPct / 100) * size.width;
  const inner = box - pad * 2.8;
  const gap = 7 * u;
  const tall = (k: number) =>
    blocks.reduce((sum, b) => {
      const arH = scene.arabic.visible ? estimateTextHeight([...b.words.map((w) => w.token), ...(b.sign !== null ? [SIGN_ROOM] : [])], { ...ar, panel: null, fontSize: ar.fontSize * k }, inner, u, true) : 0;
      const trH = b.translation ? estimateTextHeight(b.translation.split(/\s+/), { ...tr, panel: null, fontSize: tr.fontSize * k }, inner, u, false) + gap : 0;
      return sum + arH + trH;
    }, pad * 2 + (blocks.length - 1) * gap * 2.6);
  const cy = (scene.arabic.y / 100) * size.height;
  const room = Math.max(size.height * 0.2, 2 * Math.min(cy, size.height - cy) - size.height * 0.06);
  let k = 1;
  if (scene.autoFitText) while (k > 0.3 && tall(k) > room) k *= 0.95;
  const arS = { ...ar, panel: null, fontSize: ar.fontSize * k };
  const trS = { ...tr, panel: null, fontSize: tr.fontSize * k };
  const body = blocks
    .map((b) => {
      const text = scene.arabic.visible ? `<div dir="rtl" lang="ar" style="${textCss(arS, u, IDENTITY)}">${arabicWords(scene, b, arS, u, hlId)}</div>` : '';
      const low = b.translation ? `<div dir="auto" style="${textCss(trS, u, IDENTITY)};margin-top:${(gap * k).toFixed(2)}px"><span style="${gradientCss(trS)}">${escapeHtml(b.translation)}</span></div>` : '';
      return text + low;
    })
    .join(`<div style="height:${(0.8 * u).toFixed(2)}px;width:42%;margin:${(gap * 1.3 * k).toFixed(2)}px auto;background:${hexToRgba(scene.ayahBadge.color, 0.5)}"></div>`);
  const skin = panel ? `background:${hexToRgba(panel.color, panel.opacity)};border-radius:${(panel.radius * u).toFixed(2)}px;padding:${pad.toFixed(2)}px ${(pad * 1.4).toFixed(2)}px;` : '';
  return (
    `<div data-layer="arabic"${lockAttr(scene, 'arabic')} style="${placeCss(scene.arabic.x, scene.arabic.y, ar.rotation, a, u, zOf(scene, 'arabic', 70))};width:${ar.widthPct}%;${skin}opacity:${a.opacity.toFixed(3)}${a.blur > 0 ? `;filter:blur(${(a.blur * u).toFixed(2)}px)` : ''}">${body}</div>`
  );
}

/** Ids used in `data-layer` attributes (the editor uses them for selection and transforms). */
export const LAYER_IDS = { arabic: 'arabic', translation: 'translation', ayahBadge: 'ayahBadge', captions: 'captions' } as const;

/**
 * Tint, dark edges and light points over the background. With videos laid over the background they
 * are drawn apart, below those videos (`renderSceneFrame` then leaves them out).
 */
export function renderSceneShade(scene: Scene, size: RenderSize): string {
  return `<div style="position:relative;width:${size.width}px;height:${size.height}px;overflow:hidden;pointer-events:none">${shadeMarkup(scene, unitPx(size.width, size.height))}</div>`;
}

function shadeMarkup(scene: Scene, u: number): string {
  const out: string[] = [];
  // Colour tint over the background (under everything else)
  if (scene.overlay) {
    out.push(`<div style="position:absolute;inset:0;z-index:0;background:${hexToRgba(scene.overlay.color, scene.overlay.opacity)}"></div>`);
  }

  // Vignette (part of the overlay so editor and render match exactly)
  if (scene.vignette > 0) {
    const inner = Math.max(0.15, scene.vignette / 140);
    const outer = Math.min(0.92, scene.vignette / 100 + 0.25);
    out.push(
      `<div style="position:absolute;inset:0;z-index:0;background:radial-gradient(circle,rgba(7,17,31,${inner.toFixed(3)}) 20%,rgba(7,17,31,${outer.toFixed(3)}) 100%)"></div>`,
    );
  }

  if (scene.particles) {
    const cell = (42 * u).toFixed(2);
    out.push(
      `<div style="position:absolute;inset:0;z-index:0;opacity:0.45;background-image:radial-gradient(circle at 20% 25%,rgba(212,175,106,0.45) ${(0.6 * u).toFixed(2)}px,transparent ${(0.6 * u).toFixed(2)}px),radial-gradient(circle at 75% 40%,rgba(255,255,255,0.4) ${(0.6 * u).toFixed(2)}px,transparent ${(0.6 * u).toFixed(2)}px);background-size:${cell}px ${cell}px"></div>`,
    );
  }
  return out.join('');
}

/** Where a laid-over element stands at time t, or null when it is not on screen. For the videos below the texts. */
export function elementBoxAt(e: SceneElement, t: number, durationMs: number): { x: number; y: number; width: number; height: number; rotation: number; opacity: number } | null {
  const start = e.startMs ?? 0;
  const end = e.endMs ?? durationMs;
  if (t < start || t > end) return null;
  const w = e.baseWidth * e.scale;
  return { x: e.x, y: e.y, width: w * e.stretchX, height: w * e.aspect * e.stretchY, rotation: e.rotation, opacity: e.opacity };
}

/**
 * Renders the overlay (everything except the background media) for time `t`.
 * Returns a self-contained HTML fragment sized `width x height`.
 */
export function renderSceneFrame(scene: Scene, t: number, size: RenderSize): string {
  return wrapSceneLayers(renderSceneLayers(scene, t, size), size);
}

/** Layers of `renderSceneLayers` as one picture. */
export const wrapSceneLayers = (layers: string[], size: RenderSize): string =>
  `<div class="qr-scene" style="position:relative;width:${size.width}px;height:${size.height}px;overflow:hidden;pointer-events:none">${layers.join('')}</div>`;

/**
 * The same picture as separate layers. The video maker draws those that never change only once.
 * The shade (tint, dark edges) is always the first one, empty when there is none or when videos
 * lie between it and the rest.
 */
export function renderSceneLayers(scene: Scene, t: number, size: RenderSize): string[] {
  const u = unitPx(size.width, size.height);
  const out: string[] = [];

  out.push(scene.videoOverlays.length ? '' : shadeMarkup(scene, u));

  const border = frameBorderCss(scene.frameBorder, u, scene.frame);
  if (border) out.push(`<div style="${border}"></div>`);

  // Decorative elements
  if (scene.elementsVisible) {
    for (const e of scene.elements) {
      const start = e.startMs ?? 0;
      const end = e.endMs ?? scene.durationMs;
      if (t < start || t > end) continue;
      const a = e.media?.kind === 'video' ? IDENTITY : windowAnim(t, start, end, start > 0 ? e.animIn : 'none', e.animOut, 400);
      const inner = elementInner(scene, e, u, t, size.width);
      if (!inner) continue;
      out.push(
        `<div data-layer="el:${escapeHtml(e.id)}"${e.locked ? ' data-locked="1"' : ''} style="${placeCss(e.x, e.y, e.rotation, a, u, zOf(scene, `el:${e.id}`, 10), e.stretchX, e.stretchY)};opacity:${(e.opacity * a.opacity).toFixed(3)}">${inner}</div>`,
      );
    }
  }

  // Intro (Isti'adha): drawn in the Arabic text's place and style, before Ayah 1.
  if (scene.intro && t < scene.intro.end && scene.arabic.visible) {
    const tr = scene.transition;
    const a = windowAnim(t, 0, scene.intro.end, 'none', tr.outAnim, tr.durationMs);
    const s = scene.arabic.style;
    out.push(
      `<div data-intro="istiadha" dir="rtl" lang="ar" style="${placeCss(scene.arabic.x, scene.arabic.y, s.rotation, a, u, zOf(scene, 'arabic', 70))};width:${s.widthPct}%;${textCss(s, u, a)}">` +
        `<span style="${gradientCss(s)}">${escapeHtml(scene.intro.text)}</span></div>`,
    );
  }

  const active = activeAyahAt(scene, t);
  const tr = scene.transition;
  const number = (ayah: number) => (scene.ayahBadge.visible && scene.inlineNumber ? ayah : null);
  const translationOf = (ayah: number) => {
    const text = scene.translation.visible ? (scene.translations.get(ayah) ?? '') : '';
    return text && scene.showReference && scene.meta.surahNumber ? `${text} (${scene.meta.surahNumber}:${ayah})` : text;
  };
  const wordsOf = (ayah: number) => scene.words.filter((w) => w.ayahNumber === ayah);
  const spoken = active && (scene.arabic.autoWordHighlight || scene.pointer) ? activeWordId(scene, active.ayah, t + scene.highlightOffsetMs) : null;

  if (scene.textMode === 'page' && scene.ayahOrder.length && !(scene.intro && t < scene.intro.end)) {
    out.push(cardMarkup(scene, scene.ayahOrder.map((ayah) => ({ words: wordsOf(ayah), sign: number(ayah), translation: translationOf(ayah) })), IDENTITY, spoken, size, u));
  } else if (active) {
    // Content on screen at t=0 is fully visible on frame 0 (it is the reel's thumbnail).
    const a = windowAnim(t, active.start, active.end, active.start === 0 ? 'none' : tr.inAnim, tr.outAnim, tr.durationMs);
    const ph = scene.textMode === 'phrase' ? activePhraseAt(scene, t) : null;
    const pa = ph ? windowAnim(t, ph.start, ph.end, ph.start === 0 ? 'none' : tr.inAnim, tr.outAnim, tr.durationMs) : a;
    const run: TextRun = ph ? { words: ph.phrase.words, sign: ph.phrase.last ? number(ph.phrase.ayahNumber) : null } : { words: wordsOf(active.ayah), sign: number(active.ayah) };

    // Ayah number medallion, where it is wanted as a sign of its own
    if (scene.ayahBadge.visible && !scene.inlineNumber) {
      const b = scene.ayahBadge;
      const sz = 34 * b.scale * u;
      out.push(
        `<div data-layer="ayahBadge"${lockAttr(scene, 'ayahBadge')} style="${placeCss(b.x, b.y, 0, a, u, zOf(scene, 'ayahBadge', 60))};opacity:${a.opacity.toFixed(3)};width:${sz.toFixed(2)}px;height:${sz.toFixed(2)}px">` +
          svgMarkup('medallion', b.color, sz, false) +
          `<span style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:'Amiri',serif;font-weight:700;font-size:${(13 * b.scale * u).toFixed(2)}px;color:${b.textColor}">${active.ayah}</span></div>`,
      );
    }

    if (scene.textBlock === 'card' && (scene.arabic.visible || scene.translation.visible)) {
      out.push(cardMarkup(scene, [{ ...run, translation: translationOf(active.ayah) }], ph ? pa : a, spoken, size, u));
    } else {
      const fitted = fitTextLayers(scene, active.ayah, run, size, u);
      if (scene.arabic.visible) {
        const s = fitted.arabic;
        out.push(
          `<div data-layer="arabic"${lockAttr(scene, 'arabic')} dir="rtl" lang="ar" style="${placeCss(scene.arabic.x, scene.arabic.y, s.rotation, pa, u, zOf(scene, 'arabic', 70))};width:${s.widthPct}%;${textCss(s, u, pa)}">${arabicWords(scene, run, s, u, spoken)}</div>`,
        );
      }
      const trText = translationOf(active.ayah);
      if (trText) {
        const s = fitted.translation;
        out.push(
          `<div data-layer="translation"${lockAttr(scene, 'translation')} dir="auto" style="${placeCss(scene.translation.x, scene.translation.y, s.rotation, a, u, zOf(scene, 'translation', 65))};width:${s.widthPct}%;${textCss(s, u, a)}"><span style="${gradientCss(s)}">${escapeHtml(trText)}</span></div>`,
        );
      }
    }
  }

  // Captions
  const cap = scene.captions;
  const cue = cap?.cues.find((c) => t >= c.startMs && t < c.endMs);
  if (cap && cue) {
    const s = cap.style;
    const a = windowAnim(t, cue.startMs, cue.endMs, cue.startMs === 0 ? 'none' : cap.anim, cap.anim, Math.min(CUE_ANIM_MS, (cue.endMs - cue.startMs) / 3));
    const starts = cap.activeColor ? cueWordStarts(cue) : [];
    let on = -1;
    starts.forEach((x, i) => x <= t && (on = i));
    const text = cue.words
      .map((w, i) => {
        const word = escapeHtml(cap.upper ? w.toUpperCase() : w);
        return i === on ? `<span style="color:${cap.activeColor};-webkit-text-fill-color:${cap.activeColor}">${word}</span>` : word;
      })
      .join(' ');
    out.push(
      `<div data-layer="captions"${lockAttr(scene, 'captions')} dir="auto" style="${placeCss(cap.x, cap.y, s.rotation, a, u, zOf(scene, 'captions', 75))};width:${s.widthPct}%;${textCss({ ...s, panel: null }, u, a)}"><span style="${s.panel ? `display:inline-block;background:${hexToRgba(s.panel.color, s.panel.opacity)};border-radius:${(s.panel.radius * u).toFixed(2)}px;padding:${(s.panel.padding * u).toFixed(2)}px ${(s.panel.padding * 1.4 * u).toFixed(2)}px;` : ''}${gradientCss(s)}">${text}</span></div>`,
    );
  }

  // Custom text clips
  for (const c of scene.customTexts) {
    if (t < c.startMs || t > c.endMs) continue;
    const a = windowAnim(t, c.startMs, c.endMs, c.startMs === 0 ? 'none' : c.animIn, c.animOut, 400);
    const s = c.style;
    out.push(
      `<div data-layer="clip:${escapeHtml(c.id)}"${lockAttr(scene, `clip:${c.id}`)} dir="auto" style="${placeCss(c.x, c.y, s.rotation, a, u, zOf(scene, `clip:${c.id}`, 80))};width:${s.widthPct}%;${textCss(s, u, a)};white-space:pre-wrap"><span style="${gradientCss(s)}">${escapeHtml(c.text)}</span></div>`,
    );
  }

  // Branding / watermark (logo size / shape / opacity are adjustable)
  if (scene.branding.watermarkText || scene.branding.logoUrl) {
    const bd = scene.branding;
    const pos = bd.position;
    const m = (14 * u).toFixed(2);
    const vert = pos.startsWith('top') ? `top:${m}px` : `bottom:${m}px`;
    const horiz = pos.endsWith('left') ? `left:${m}px` : pos.endsWith('right') ? `right:${m}px` : 'left:50%;transform:translateX(-50%)';
    const logoPx = (13 * bd.logoScale * u).toFixed(2);
    const radius = bd.logoShape === 'circle' ? '999px' : bd.logoShape === 'rounded' ? `${(3 * bd.logoScale * u).toFixed(2)}px` : '0';
    const fit = bd.logoShape === 'original' ? 'contain' : 'cover';
    const logoOnly = !bd.watermarkText;
    out.push(
      `<div style="position:absolute;${vert};${horiz};z-index:5000;display:flex;align-items:center;gap:${(5 * u).toFixed(2)}px;opacity:${bd.opacity.toFixed(3)};${logoOnly ? '' : `background:rgba(0,0,0,0.45);border-radius:${(5 * u).toFixed(2)}px;padding:${(2 * u).toFixed(2)}px ${(7 * u).toFixed(2)}px;`}font-family:'Inter',sans-serif;font-weight:600;font-size:${(8 * u).toFixed(2)}px;color:rgba(245,241,232,0.92)">` +
        (bd.logoUrl
          ? `<img src="${bd.logoUrl}" style="width:${logoPx}px;height:${logoPx}px;border-radius:${radius};object-fit:${fit};opacity:${bd.logoOpacity.toFixed(3)}" />`
          : '') +
        (bd.watermarkText ? `<span>${escapeHtml(bd.watermarkText)}</span>` : '') +
        '</div>',
    );
  }

  return out;
}

/** Output pixel size for an aspect ratio + resolution preset. */
export function outputSize(aspect: string, resolution: string): RenderSize {
  const short = resolution === '720p' ? 720 : resolution === '2160p' ? 2160 : resolution === '1440p' ? 1440 : 1080;
  const long = Math.round((short * 16) / 9);
  if (aspect === '1:1') return { width: short, height: short };
  if (aspect === '16:9') return { width: long, height: short };
  return { width: short, height: long };
}
