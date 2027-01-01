import { EXTRA_SHAPES, ICON_ELEMENTS } from './library-extra.js';
/**
 * Asset catalogs shared by the editor UI and the renderer.
 * Everything here is data: rendering lives in scene.ts so both sides stay identical.
 */

export interface FontOption {
  family: string;
  label: string;
  script: 'arabic' | 'latin' | 'urdu' | 'devanagari' | 'tamil';
  category: 'naskh' | 'calligraphy' | 'kufi' | 'modern' | 'serif' | 'sans' | 'display';
  weights: number[];
}

/** Self-hosted via @fontsource (see ../fonts.css). */
export const FONT_CATALOG: FontOption[] = [
  { family: 'Amiri', label: 'Amiri (Naskh)', script: 'arabic', category: 'naskh', weights: [400, 700] },
  { family: 'Amiri Quran', label: 'Amiri Quran', script: 'arabic', category: 'naskh', weights: [400] },
  { family: 'Scheherazade New', label: 'Scheherazade New', script: 'arabic', category: 'naskh', weights: [400, 700] },
  { family: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic', script: 'arabic', category: 'naskh', weights: [400, 700] },
  { family: 'Lateef', label: 'Lateef', script: 'arabic', category: 'naskh', weights: [400, 700] },
  { family: 'Harmattan', label: 'Harmattan', script: 'arabic', category: 'naskh', weights: [400, 700] },
  { family: 'Markazi Text', label: 'Markazi Text', script: 'arabic', category: 'serif', weights: [400, 700] },
  { family: 'Aref Ruqaa', label: 'Aref Ruqaa (Calligraphy)', script: 'arabic', category: 'calligraphy', weights: [400, 700] },
  { family: 'Rakkas', label: 'Rakkas (Display)', script: 'arabic', category: 'display', weights: [400] },
  { family: 'Reem Kufi', label: 'Reem Kufi', script: 'arabic', category: 'kufi', weights: [400, 700] },
  { family: 'Noto Kufi Arabic', label: 'Noto Kufi Arabic', script: 'arabic', category: 'kufi', weights: [400, 700] },
  { family: 'El Messiri', label: 'El Messiri', script: 'arabic', category: 'modern', weights: [400, 700] },
  { family: 'Cairo', label: 'Cairo', script: 'arabic', category: 'modern', weights: [400, 700] },
  { family: 'Tajawal', label: 'Tajawal', script: 'arabic', category: 'modern', weights: [400, 700] },
  { family: 'Inter', label: 'Inter', script: 'latin', category: 'sans', weights: [400, 700] },
  { family: 'Poppins', label: 'Poppins', script: 'latin', category: 'sans', weights: [400, 700] },
  { family: 'Montserrat', label: 'Montserrat', script: 'latin', category: 'sans', weights: [400, 700] },
  { family: 'Playfair Display', label: 'Playfair Display', script: 'latin', category: 'serif', weights: [400, 700] },
  { family: 'Lora', label: 'Lora', script: 'latin', category: 'serif', weights: [400, 700] },
  { family: 'Merriweather', label: 'Merriweather', script: 'latin', category: 'serif', weights: [400, 700] },
  { family: 'Cormorant Garamond', label: 'Cormorant Garamond', script: 'latin', category: 'serif', weights: [400, 700] },
  { family: 'Noto Nastaliq Urdu', label: 'Noto Nastaliq Urdu', script: 'urdu', category: 'calligraphy', weights: [400, 700] },
  { family: 'Noto Sans Devanagari', label: 'Noto Sans Devanagari (Hindi)', script: 'devanagari', category: 'sans', weights: [400, 700] },
  { family: 'Noto Sans Tamil', label: 'Noto Sans Tamil', script: 'tamil', category: 'sans', weights: [400, 700] },
];

export const ARABIC_FONTS = FONT_CATALOG.filter((f) => f.script === 'arabic');
export const TRANSLATION_FONTS = FONT_CATALOG.filter((f) => f.script !== 'arabic');

const KNOWN_FAMILIES = new Set(FONT_CATALOG.map((f) => f.family));
export function isKnownFont(family: unknown): family is string {
  return typeof family === 'string' && KNOWN_FAMILIES.has(family);
}

/** Visual text styles. Applied on top of a text layer's own properties. */
export interface TextStylePreset {
  id: string;
  label: string;
  color?: string;
  strokeWidth?: number;
  strokeColor?: string;
  shadow?: boolean;
  shadowColor?: string;
  glow?: number;
  glowColor?: string;
  gradient?: [string, string] | null;
  panel?: { color: string; opacity: number; radius: number; padding: number } | null;
}

export const TEXT_STYLE_PRESETS: TextStylePreset[] = [
  { id: 'classic', label: 'Classic', color: '#F5F1E8', shadow: true, glow: 0, strokeWidth: 0, gradient: null, panel: null },
  { id: 'gold-glow', label: 'Gold Glow', color: '#F7E3A3', shadow: true, glow: 14, glowColor: '#D4AF6A', strokeWidth: 0, gradient: null, panel: null },
  { id: 'gold-gradient', label: 'Gold Gradient', shadow: true, glow: 0, strokeWidth: 0, gradient: ['#FFF1C1', '#C8962E'], panel: null },
  { id: 'emerald-outline', label: 'Emerald Outline', color: '#FFFFFF', strokeWidth: 1, strokeColor: '#0D806A', shadow: true, glow: 0, gradient: null, panel: null },
  { id: 'bold-outline', label: 'Bold Outline', color: '#FFFFFF', strokeWidth: 1.4, strokeColor: '#000000', shadow: false, glow: 0, gradient: null, panel: null },
  { id: 'neon-teal', label: 'Neon Teal', color: '#E6FFFB', shadow: false, glow: 18, glowColor: '#2DD4BF', strokeWidth: 0, gradient: null, panel: null },
  { id: 'soft-white', label: 'Soft White', color: '#FFFFFF', shadow: true, shadowColor: 'rgba(0,0,0,0.55)', glow: 0, strokeWidth: 0, gradient: null, panel: null },
  { id: 'glass-panel', label: 'Glass Panel', color: '#FFFFFF', shadow: false, glow: 0, strokeWidth: 0, gradient: null, panel: { color: '#07111F', opacity: 0.55, radius: 10, padding: 8 } },
  { id: 'parchment', label: 'Parchment Card', color: '#3B2A12', shadow: false, glow: 0, strokeWidth: 0, gradient: null, panel: { color: '#F3E6C4', opacity: 0.92, radius: 8, padding: 8 } },
  { id: 'night-sky', label: 'Night Sky', color: '#DCE7FF', shadow: true, glow: 10, glowColor: '#6D8BFF', strokeWidth: 0, gradient: null, panel: null },
];

export type AnimationId =
  | 'none'
  | 'fade'
  | 'slide-up'
  | 'slide-down'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-in'
  | 'zoom-out'
  | 'pop'
  | 'blur'
  | 'rise-glow';

export const ANIMATION_PRESETS: Array<{ id: AnimationId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'slide-down', label: 'Slide Down' },
  { id: 'slide-left', label: 'Slide Left' },
  { id: 'slide-right', label: 'Slide Right' },
  { id: 'zoom-in', label: 'Zoom In' },
  { id: 'zoom-out', label: 'Zoom Out' },
  { id: 'pop', label: 'Pop' },
  { id: 'blur', label: 'Blur Focus' },
  { id: 'rise-glow', label: 'Rise & Glow' },
];

export type TransitionId = 'cut' | 'crossfade' | 'slide-up' | 'slide-left' | 'zoom' | 'blur' | 'pop';

/** Ayah-to-Ayah transitions = an "out" animation on the old Ayah + an "in" on the new one. */
export const TRANSITION_PRESETS: Array<{ id: TransitionId; label: string; in: AnimationId; out: AnimationId }> = [
  { id: 'cut', label: 'Cut', in: 'none', out: 'none' },
  { id: 'crossfade', label: 'Crossfade', in: 'fade', out: 'fade' },
  { id: 'slide-up', label: 'Slide Up', in: 'slide-up', out: 'slide-up' },
  { id: 'slide-left', label: 'Slide Left', in: 'slide-left', out: 'slide-left' },
  { id: 'zoom', label: 'Zoom', in: 'zoom-in', out: 'zoom-out' },
  { id: 'blur', label: 'Blur', in: 'blur', out: 'blur' },
  { id: 'pop', label: 'Pop', in: 'pop', out: 'fade' },
];

export const HIGHLIGHT_EFFECTS = [
  { id: 'glow', label: 'Glow' },
  { id: 'fill', label: 'Fill' },
  { id: 'underline', label: 'Underline' },
  { id: 'box', label: 'Box' },
  { id: 'fade', label: 'Fade Others' },
  { id: 'scale', label: 'Scale Up' },
] as const;

/** Background colour grading. Applied as CSS in the editor and as an FFmpeg filter chain in renders. */
export interface FilterPreset {
  id: string;
  label: string;
  brightness: number; // multiplier, 1 = unchanged
  contrast: number;
  saturation: number;
  hue: number; // degrees
  warmth: number; // 0..1 (sepia amount)
  tone?: number; // degrees, after warmth: turns the sepia into another single colour
}

export const FILTER_PRESETS: FilterPreset[] = [
  { id: 'none', label: 'Original', brightness: 1, contrast: 1, saturation: 1, hue: 0, warmth: 0 },
  { id: 'cinematic', label: 'Cinematic', brightness: 0.92, contrast: 1.15, saturation: 0.9, hue: 0, warmth: 0.1 },
  { id: 'golden-hour', label: 'Golden Hour', brightness: 1.03, contrast: 1.05, saturation: 1.15, hue: -8, warmth: 0.25 },
  { id: 'night', label: 'Night Blue', brightness: 0.8, contrast: 1.1, saturation: 0.85, hue: 12, warmth: 0 },
  { id: 'mono', label: 'Monochrome', brightness: 1, contrast: 1.1, saturation: 0, hue: 0, warmth: 0 },
  { id: 'vintage', label: 'Vintage', brightness: 0.98, contrast: 0.92, saturation: 0.75, hue: 0, warmth: 0.4 },
  { id: 'vivid', label: 'Vivid', brightness: 1.02, contrast: 1.12, saturation: 1.35, hue: 0, warmth: 0 },
  { id: 'soft', label: 'Soft Matte', brightness: 1.05, contrast: 0.85, saturation: 0.9, hue: 0, warmth: 0.05 },
  { id: 'teal', label: 'Teal Night', brightness: 0.78, contrast: 1.12, saturation: 1, hue: 0, warmth: 0.85, tone: 145 },
  { id: 'blue-hour', label: 'Blue Hour', brightness: 0.82, contrast: 1.1, saturation: 1, hue: 0, warmth: 0.8, tone: 180 },
  { id: 'emerald', label: 'Emerald', brightness: 0.8, contrast: 1.1, saturation: 1, hue: 0, warmth: 0.75, tone: 95 },
  { id: 'rose', label: 'Rose Dusk', brightness: 0.95, contrast: 1.05, saturation: 1.1, hue: 0, warmth: 0.45, tone: -30 },
  { id: 'sepia', label: 'Sepia', brightness: 0.92, contrast: 1.05, saturation: 1, hue: 0, warmth: 1 },
  { id: 'noir', label: 'Noir', brightness: 0.75, contrast: 1.4, saturation: 0, hue: 0, warmth: 0 },
  { id: 'deep', label: 'Deep & Dark', brightness: 0.55, contrast: 1.15, saturation: 0.85, hue: 0, warmth: 0 },
  { id: 'faded', label: 'Faded Film', brightness: 1.08, contrast: 0.78, saturation: 0.7, hue: 0, warmth: 0.18 },
  { id: 'warm-film', label: 'Warm Film', brightness: 0.95, contrast: 1.1, saturation: 1.05, hue: 0, warmth: 0.35 },
];

/** The grade as a CSS filter. `gradeCube` is the same thing for the finished video. */
export function filterCss(f: FilterPreset | undefined, blurPx = 0): string | undefined {
  const parts: string[] = [];
  if (f) {
    if (f.brightness !== 1) parts.push(`brightness(${f.brightness})`);
    if (f.contrast !== 1) parts.push(`contrast(${f.contrast})`);
    if (f.saturation !== 1) parts.push(`saturate(${f.saturation})`);
    if (f.hue) parts.push(`hue-rotate(${f.hue}deg)`);
    if (f.warmth) parts.push(`sepia(${f.warmth})`);
    if (f.tone) parts.push(`hue-rotate(${f.tone}deg)`);
  }
  if (blurPx > 0) parts.push(`blur(${blurPx}px)`);
  return parts.length ? parts.join(' ') : undefined;
}

/**
 * Vector element library (shapes, Islamic ornaments, frames, stickers).
 * `svg` uses `currentColor`, so every element is recolourable. viewBox is always 0 0 100 h.
 */
export interface LibraryElement {
  key: string;
  label: string;
  category: 'shape' | 'ornament' | 'frame' | 'sticker' | 'divider' | 'icon';
  /** Sub-group for large categories (icons). */
  group?: string;
  /** Width in design units at scale 1 (canvas short side = 288 units). */
  baseWidth: number;
  aspect: number; // height / width
  svg: string;
}

const star8 = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 16; i += 1) {
    const r = i % 2 === 0 ? 48 : 30;
    const a = (Math.PI / 8) * i - Math.PI / 2;
    pts.push(`${(50 + r * Math.cos(a)).toFixed(2)},${(50 + r * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(' ');
})();

const BASE_LIBRARY: LibraryElement[] = [
  // Shapes
  { key: 'rect', label: 'Rectangle', category: 'shape', baseWidth: 80, aspect: 0.6, svg: '<rect x="2" y="2" width="96" height="56" fill="currentColor"/>' },
  { key: 'rounded-rect', label: 'Rounded Box', category: 'shape', baseWidth: 80, aspect: 0.6, svg: '<rect x="2" y="2" width="96" height="56" rx="10" fill="currentColor"/>' },
  { key: 'circle', label: 'Circle', category: 'shape', baseWidth: 50, aspect: 1, svg: '<circle cx="50" cy="50" r="48" fill="currentColor"/>' },
  { key: 'ring', label: 'Ring', category: 'shape', baseWidth: 50, aspect: 1, svg: '<circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" stroke-width="5"/>' },
  { key: 'triangle', label: 'Triangle', category: 'shape', baseWidth: 50, aspect: 0.9, svg: '<polygon points="50,2 98,88 2,88" fill="currentColor"/>' },
  { key: 'diamond', label: 'Diamond', category: 'shape', baseWidth: 40, aspect: 1, svg: '<polygon points="50,2 98,50 50,98 2,50" fill="currentColor"/>' },
  { key: 'line', label: 'Line', category: 'shape', baseWidth: 120, aspect: 0.04, svg: '<rect x="0" y="0" width="100" height="4" rx="2" fill="currentColor"/>' },
  { key: 'pill', label: 'Pill Label', category: 'shape', baseWidth: 90, aspect: 0.3, svg: '<rect x="1" y="1" width="98" height="28" rx="14" fill="currentColor"/>' },
  // Islamic ornaments
  { key: 'star-8', label: '8-Point Star', category: 'ornament', baseWidth: 46, aspect: 1, svg: `<polygon points="${star8}" fill="currentColor"/>` },
  { key: 'rub-el-hizb', label: 'Rub el Hizb', category: 'ornament', baseWidth: 46, aspect: 1, svg: '<rect x="18" y="18" width="64" height="64" fill="none" stroke="currentColor" stroke-width="4"/><rect x="18" y="18" width="64" height="64" fill="none" stroke="currentColor" stroke-width="4" transform="rotate(45 50 50)"/><circle cx="50" cy="50" r="10" fill="none" stroke="currentColor" stroke-width="4"/>' },
  { key: 'crescent', label: 'Crescent & Star', category: 'ornament', baseWidth: 46, aspect: 1, svg: '<path d="M62 8a42 42 0 1 0 30 70A34 34 0 1 1 62 8z" fill="currentColor"/><polygon points="78,28 81,37 90,37 83,42 86,51 78,46 70,51 73,42 66,37 75,37" fill="currentColor"/>' },
  { key: 'lantern', label: 'Lantern', category: 'ornament', baseWidth: 30, aspect: 2, svg: '<path d="M50 2v14M38 16h24l6 14H32zM32 30h36l-4 110H36zM36 140h28l-6 18H42zM50 158v30" fill="none" stroke="currentColor" stroke-width="4" stroke-linejoin="round"/><path d="M50 50c8 14 8 40 0 60-8-20-8-46 0-60z" fill="currentColor" opacity="0.6"/>' },
  { key: 'dome', label: 'Mosque Dome', category: 'ornament', baseWidth: 90, aspect: 0.7, svg: '<path d="M50 4v8M50 12c-22 6-34 24-34 42h68c0-18-12-36-34-42z" fill="currentColor"/><rect x="10" y="54" width="80" height="16" fill="currentColor"/><rect x="2" y="24" width="6" height="46" fill="currentColor"/><rect x="92" y="24" width="6" height="46" fill="currentColor"/>' },
  { key: 'arabesque-corner', label: 'Arabesque Corner', category: 'ornament', baseWidth: 50, aspect: 1, svg: '<path d="M4 96V30C4 14 14 4 30 4h66M14 96V36c0-12 10-22 22-22h60M30 40c10 0 18 8 18 18M58 30c0-10 8-18 18-18" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>' },
  { key: 'medallion', label: 'Ayah Medallion', category: 'ornament', baseWidth: 40, aspect: 1, svg: `<polygon points="${star8}" fill="none" stroke="currentColor" stroke-width="4"/><circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" stroke-width="3"/>` },
  // Dividers
  { key: 'divider-ornate', label: 'Ornate Divider', category: 'divider', baseWidth: 150, aspect: 0.12, svg: '<path d="M0 6h40M60 6h40" stroke="currentColor" stroke-width="1.6"/><polygon points="50,0 56,6 50,12 44,6" fill="currentColor"/><circle cx="38" cy="6" r="1.6" fill="currentColor"/><circle cx="62" cy="6" r="1.6" fill="currentColor"/>' },
  { key: 'divider-fade', label: 'Fading Line', category: 'divider', baseWidth: 150, aspect: 0.04, svg: '<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="currentColor" stop-opacity="0"/><stop offset="0.5" stop-color="currentColor"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs><rect width="100" height="4" fill="url(#g)"/>' },
  // Frames
  { key: 'frame-arch', label: 'Arch Frame', category: 'frame', baseWidth: 240, aspect: 1.5, svg: '<path d="M6 146V60C6 28 28 4 50 4s44 24 44 56v86z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 146V62c0-28 18-50 38-50s38 22 38 50v84" fill="none" stroke="currentColor" stroke-width="1" opacity="0.6"/>' },
  { key: 'frame-double', label: 'Double Frame', category: 'frame', baseWidth: 240, aspect: 1.5, svg: '<rect x="3" y="3" width="94" height="144" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="8" y="8" width="84" height="134" rx="2" fill="none" stroke="currentColor" stroke-width="0.8"/>' },
  // Stickers
  { key: 'badge-ribbon', label: 'Ribbon Banner', category: 'sticker', baseWidth: 140, aspect: 0.25, svg: '<path d="M0 4h12l-4 9 4 9H0zM100 4H88l4 9-4 9h12z" fill="currentColor" opacity="0.7"/><rect x="10" y="0" width="80" height="25" rx="3" fill="currentColor"/>' },
  { key: 'speech', label: 'Caption Bubble', category: 'sticker', baseWidth: 100, aspect: 0.6, svg: '<path d="M8 2h84a6 6 0 0 1 6 6v34a6 6 0 0 1-6 6H40l-14 10 2-10H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z" fill="currentColor"/>' },
  { key: 'sparkle', label: 'Sparkle', category: 'sticker', baseWidth: 30, aspect: 1, svg: '<path d="M50 0c4 30 16 42 50 50-34 8-46 20-50 50-4-30-16-42-50-50 34-8 46-20 50-50z" fill="currentColor"/>' },
  { key: 'heart', label: 'Heart', category: 'sticker', baseWidth: 34, aspect: 0.9, svg: '<path d="M50 88S4 60 4 30A22 22 0 0 1 50 18a22 22 0 0 1 46 12c0 30-46 58-46 58z" fill="currentColor"/>' },
];

/** Every library item: base set + extra shapes / ornaments / frames + icons. */
export const ELEMENT_LIBRARY: LibraryElement[] = [...BASE_LIBRARY, ...EXTRA_SHAPES, ...ICON_ELEMENTS];
const LIBRARY_BY_KEY = new Map(ELEMENT_LIBRARY.map((e) => [e.key, e]));

export function getLibraryElement(key: unknown): LibraryElement | undefined {
  return typeof key === 'string' ? LIBRARY_BY_KEY.get(key) : undefined;
}

/** One-click looks combining text styles, highlight, transition and filter. */
export interface LookPreset {
  id: string;
  label: string;
  arabicFont: string;
  translationFont: string;
  textStyle: string;
  highlightEffect: string;
  highlightColor: string;
  transition: TransitionId;
  filter: string;
  frameBorder: string;
}

export const LOOK_PRESETS: LookPreset[] = [
  { id: 'madinah-gold', label: 'Madinah Gold', arabicFont: 'Amiri Quran', translationFont: 'Cormorant Garamond', textStyle: 'gold-glow', highlightEffect: 'glow', highlightColor: '#FFD700', transition: 'crossfade', filter: 'golden-hour', frameBorder: 'arabesque-gold' },
  { id: 'night-recitation', label: 'Night Recitation', arabicFont: 'Scheherazade New', translationFont: 'Lora', textStyle: 'night-sky', highlightEffect: 'glow', highlightColor: '#9DB4FF', transition: 'blur', filter: 'night', frameBorder: 'sapphire-edge' },
  { id: 'modern-minimal', label: 'Modern Minimal', arabicFont: 'Noto Naskh Arabic', translationFont: 'Inter', textStyle: 'soft-white', highlightEffect: 'underline', highlightColor: '#2DD4BF', transition: 'slide-up', filter: 'soft', frameBorder: 'modern-minimal' },
  { id: 'calligraphy-classic', label: 'Calligraphy Classic', arabicFont: 'Aref Ruqaa', translationFont: 'Playfair Display', textStyle: 'gold-gradient', highlightEffect: 'scale', highlightColor: '#F7E3A3', transition: 'zoom', filter: 'cinematic', frameBorder: 'royal-double' },
  { id: 'emerald-garden', label: 'Emerald Garden', arabicFont: 'Lateef', translationFont: 'Merriweather', textStyle: 'emerald-outline', highlightEffect: 'fill', highlightColor: '#34D399', transition: 'crossfade', filter: 'vivid', frameBorder: 'emerald-glow' },
  { id: 'kufi-bold', label: 'Kufi Bold', arabicFont: 'Reem Kufi', translationFont: 'Montserrat', textStyle: 'bold-outline', highlightEffect: 'box', highlightColor: '#FACC15', transition: 'pop', filter: 'cinematic', frameBorder: 'none' },
  { id: 'parchment', label: 'Parchment Manuscript', arabicFont: 'Amiri', translationFont: 'Cormorant Garamond', textStyle: 'parchment', highlightEffect: 'fill', highlightColor: '#8B5A2B', transition: 'crossfade', filter: 'vintage', frameBorder: 'vintage-parchment' },
];
