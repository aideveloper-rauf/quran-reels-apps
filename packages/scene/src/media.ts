/**
 * Background clips, colours and moving effects, as plain data and maths. The editor and the video
 * maker both read the picture at time t from here, so the preview and the finished video agree.
 */
import type { FilterPreset } from './catalog.js';

// ---------------------------------------------------------------------------
// Background clips
// ---------------------------------------------------------------------------

export type StageLayout = 'full' | 'two' | 'three' | 'two-top';
export type ClipTransition = 'cut' | 'fade' | 'black' | 'white' | 'slide';
export type ClipMove = 'none' | 'zoom-in' | 'zoom-out' | 'left' | 'right';

export interface StageClip {
  id: string;
  pane: number;
  url?: string;
  mediaId?: string;
  kind: 'image' | 'video';
  label?: string;
  durationMs: number;
  trimMs?: number;
  speed?: number;
  move?: ClipMove;
}
export interface Stage {
  layout: StageLayout;
  transition: ClipTransition;
  transitionMs: number;
  items: StageClip[];
}

export const STAGE_LAYOUTS: Array<{ id: StageLayout; label: string; panes: number }> = [
  { id: 'full', label: 'One picture', panes: 1 },
  { id: 'two', label: 'Two, one above the other', panes: 2 },
  { id: 'three', label: 'Three in a stack', panes: 3 },
  { id: 'two-top', label: 'Two above, one below', panes: 3 },
];
export const CLIP_TRANSITIONS: Array<{ id: ClipTransition; label: string }> = [
  { id: 'cut', label: 'Cut' },
  { id: 'fade', label: 'Crossfade' },
  { id: 'black', label: 'Through black' },
  { id: 'white', label: 'Through white' },
  { id: 'slide', label: 'Slide' },
];
export const CLIP_MOVES: Array<{ id: ClipMove; label: string }> = [
  { id: 'none', label: 'Still' },
  { id: 'zoom-in', label: 'Zoom in' },
  { id: 'zoom-out', label: 'Zoom out' },
  { id: 'left', label: 'Glide left' },
  { id: 'right', label: 'Glide right' },
];
/** How far a moving clip travels: 1.14 = ends 14% larger than it starts. */
export const MOVE_SCALE = 1.14;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The windows of a layout, as parts of the picture (0…1). On a wide video they stand side by side. */
export function stagePanes(layout: StageLayout, wide: boolean): Rect[] {
  const turn = (r: Rect): Rect => (wide ? { x: r.y, y: r.x, w: r.h, h: r.w } : r);
  if (layout === 'two') return [{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }].map(turn);
  if (layout === 'three') return [0, 1, 2].map((i) => turn({ x: 0, y: i / 3, w: 1, h: 1 / 3 }));
  if (layout === 'two-top') return [{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }].map(turn);
  return [{ x: 0, y: 0, w: 1, h: 1 }];
}

export interface ClipSpan {
  clip: StageClip;
  startMs: number;
  endMs: number;
  /** Overlap with the clip before it. */
  inMs: number;
  outMs: number;
}
/** When each clip of a window shows. The last one stays until the end; what comes after the end is left out. */
export function clipSpans(stage: Stage, pane: number, durationMs: number): ClipSpan[] {
  const list = stage.items.filter((c) => c.pane === pane);
  const out: ClipSpan[] = [];
  let at = 0;
  for (const [i, clip] of list.entries()) {
    if (at >= durationMs - 50) break;
    const end = i === list.length - 1 ? durationMs : Math.min(durationMs, at + clip.durationMs);
    out.push({ clip, startMs: at, endMs: end, inMs: 0, outMs: 0 });
    at = end;
  }
  if (out.length) out[out.length - 1].endMs = durationMs;
  if (stage.transition !== 'cut')
    for (let i = 1; i < out.length; i += 1) {
      const t = Math.round(Math.min(stage.transitionMs, (out[i].endMs - out[i].startMs) / 2, (out[i - 1].endMs - out[i - 1].startMs) / 2));
      out[i].inMs = t;
      out[i - 1].outMs = t;
    }
  return out;
}

export interface ClipState {
  clip: StageClip;
  opacity: number;
  /** Sideways shift, in widths of the window (slide). */
  shift: number;
  /** Time since this clip came on screen, and its whole time on screen. */
  localMs: number;
  lengthMs: number;
}
/** What a window shows at time t, bottom first, and the colour behind it. */
export function clipStates(stage: Stage, pane: number, t: number, durationMs: number): ClipState[] {
  const spans = clipSpans(stage, pane, durationMs);
  let i = 0;
  while (i + 1 < spans.length && spans[i + 1].startMs <= t) i += 1;
  const s = spans[i];
  if (!s) return [];
  const through = stage.transition === 'black' || stage.transition === 'white';
  // A clip stays a little longer under the one that fades in over it.
  const len = (x: ClipSpan) => x.endMs - x.startMs + (through ? 0 : x.outMs);
  const state = (x: ClipSpan, opacity: number, shift = 0): ClipState => ({ clip: x.clip, opacity, shift, localMs: t - x.startMs, lengthMs: len(x) });
  const since = t - s.startMs;
  if (through) {
    const a = s.inMs ? Math.min(1, since / (s.inMs / 2)) : 1;
    const b = s.outMs ? Math.min(1, (s.endMs - t) / (s.outMs / 2)) : 1;
    return [state(s, Math.max(0, Math.min(a, b)))];
  }
  if (i > 0 && since < s.inMs) {
    const p = since / s.inMs;
    return stage.transition === 'slide' ? [state(spans[i - 1], 1, -p), state(s, 1, 1 - p)] : [state(spans[i - 1], 1), state(s, p)];
  }
  return [state(s, 1)];
}

/** Size and shift of a moving clip after part p (0…1) of its time. Shift in parts of its own size. */
export function moveAt(move: ClipMove | undefined, p: number): { scale: number; x: number } {
  const q = Math.max(0, Math.min(1, p));
  const side = (MOVE_SCALE - 1) / 2 / MOVE_SCALE;
  if (move === 'zoom-in') return { scale: 1 + (MOVE_SCALE - 1) * q, x: 0 };
  if (move === 'zoom-out') return { scale: MOVE_SCALE - (MOVE_SCALE - 1) * q, x: 0 };
  if (move === 'left') return { scale: MOVE_SCALE, x: side * (1 - 2 * q) };
  if (move === 'right') return { scale: MOVE_SCALE, x: -side * (1 - 2 * q) };
  return { scale: 1, x: 0 };
}

/** Shares the video's time out evenly among the clips of each window. */
export function spreadClips<T extends StageClip>(items: T[], durationMs: number): T[] {
  const count = new Map<number, number>();
  for (const c of items) count.set(c.pane, (count.get(c.pane) ?? 0) + 1);
  return items.map((c) => ({ ...c, durationMs: Math.max(300, Math.round(durationMs / (count.get(c.pane) ?? 1))) }));
}

const MOVES: ClipMove[] = ['none', 'zoom-in', 'zoom-out', 'left', 'right'];
/** Reads stored clips; null when there are none (the video then has one background as before). */
export function buildStage(raw: unknown, durationMs = 0): Stage | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const layout = STAGE_LAYOUTS.find((l) => l.id === r.layout) ?? STAGE_LAYOUTS[0];
  const n = (v: unknown, or: number, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : or);
  const items = (Array.isArray(r.items) ? r.items : []).flatMap((x): StageClip[] => {
    const c = (x ?? {}) as Record<string, unknown>;
    const url = typeof c.url === 'string' ? c.url : undefined;
    const mediaId = typeof c.mediaId === 'string' ? c.mediaId : undefined;
    const pane = n(c.pane, 0, 0, 2);
    if ((!url && !mediaId) || pane >= layout.panes) return [];
    return [
      {
        id: String(c.id ?? ''),
        pane,
        url: mediaId ? undefined : url,
        mediaId,
        kind: c.kind === 'video' ? 'video' : 'image',
        label: typeof c.label === 'string' ? c.label : undefined,
        durationMs: n(c.durationMs, 5000, 300, 3_600_000),
        trimMs: n(c.trimMs, 0, 0, 3_600_000),
        speed: n(c.speed, 1, 0.25, 3),
        move: MOVES.find((m) => m === c.move) ?? 'none',
      },
    ];
  });
  if (!items.length) return null;
  return {
    layout: layout.id,
    transition: CLIP_TRANSITIONS.find((t) => t.id === r.transition)?.id ?? 'fade',
    transitionMs: n(r.transitionMs, 700, 0, 3000),
    items: r.even === true && durationMs > 0 ? spreadClips(items, durationMs) : items,
  };
}

// ---------------------------------------------------------------------------
// Colours: the same steps as the browser's CSS filters, as a colour table for FFmpeg
// ---------------------------------------------------------------------------

export interface Adjust {
  brightness?: number;
  contrast?: number;
  saturation?: number;
  warmth?: number;
  hue?: number;
}
/** The filter together with the user's own fine changes. */
export function gradeOf(preset: FilterPreset, adjust: unknown): FilterPreset {
  const a = (adjust && typeof adjust === 'object' ? adjust : {}) as Adjust;
  const v = (x: unknown, lo = -100) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(lo, Math.min(100, x)) / 100 : 0);
  const hue = typeof a.hue === 'number' && Number.isFinite(a.hue) ? Math.max(-180, Math.min(180, a.hue)) : 0;
  return {
    ...preset,
    brightness: preset.brightness * (1 + v(a.brightness) * 0.6),
    contrast: preset.contrast * (1 + v(a.contrast) * 0.6),
    saturation: preset.saturation * (1 + v(a.saturation)),
    warmth: Math.min(1, preset.warmth + v(a.warmth, 0) * 0.7),
    hue: preset.hue + hue,
  };
}
export const isPlain = (f: FilterPreset): boolean => f.brightness === 1 && f.contrast === 1 && f.saturation === 1 && !f.hue && !f.warmth && !f.tone;

const clamp = (v: number) => Math.max(0, Math.min(1, v));
type Rgb = [number, number, number];
const mul = ([r, g, b]: Rgb, m: number[]): Rgb => [clamp(m[0] * r + m[1] * g + m[2] * b), clamp(m[3] * r + m[4] * g + m[5] * b), clamp(m[6] * r + m[7] * g + m[8] * b)];
function hueMatrix(deg: number): number[] {
  const c = Math.cos((deg * Math.PI) / 180);
  const s = Math.sin((deg * Math.PI) / 180);
  return [
    0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072,
  ];
}
export function gradePixel(f: FilterPreset, rgb: Rgb): Rgb {
  let p = rgb.map((v) => clamp(v * f.brightness)) as Rgb;
  p = p.map((v) => clamp((v - 0.5) * f.contrast + 0.5)) as Rgb;
  const s = f.saturation;
  p = mul(p, [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s]);
  if (f.hue) p = mul(p, hueMatrix(f.hue));
  if (f.warmth) {
    const k = 1 - f.warmth;
    p = mul(p, [0.393 + 0.607 * k, 0.769 - 0.769 * k, 0.189 - 0.189 * k, 0.349 - 0.349 * k, 0.686 + 0.314 * k, 0.168 - 0.168 * k, 0.272 - 0.272 * k, 0.534 - 0.534 * k, 0.131 + 0.869 * k]);
  }
  if (f.tone) p = mul(p, hueMatrix(f.tone));
  return p;
}
/** A .cube colour table (for FFmpeg's lut3d) that does what `filterCss` does in the browser. */
export function gradeCube(f: FilterPreset, size = 25): string {
  const lines = [`LUT_3D_SIZE ${size}`];
  const n = size - 1;
  for (let b = 0; b < size; b += 1) for (let g = 0; g < size; g += 1) for (let r = 0; r < size; r += 1) lines.push(gradePixel(f, [r / n, g / n, b / n]).map((v) => v.toFixed(5)).join(' '));
  return `${lines.join('\n')}\n`;
}

// ---------------------------------------------------------------------------
// Moving effects: short loops on black, laid over the picture with "screen"
// ---------------------------------------------------------------------------

export interface FxPreset {
  id: string;
  label: string;
  url: string;
  /** White-only effects are blended on brightness alone, which is much quicker. */
  colour: boolean;
}
const fx = (id: string, label: string, colour = false): FxPreset => ({ id, label, colour, url: `/studio/fx/${id}.mp4` });
export const FX_PRESETS: FxPreset[] = [
  fx('dust', 'Floating dust'),
  fx('snow', 'Snow'),
  fx('rain', 'Rain'),
  fx('stars', 'Twinkling stars'),
  fx('rays', 'Light rays', true),
  fx('bokeh', 'Golden lights', true),
  fx('leak', 'Light leak', true),
  fx('mist', 'Mist'),
  fx('grain', 'Film grain'),
];

/** Short sounds made for the Studio (no samples of others, no instruments in the nature sounds). */
export interface SoundPreset {
  id: string;
  label: string;
  group: 'Nature' | 'Moves' | 'Signals';
  ms: number;
  loop: boolean;
  url: string;
}
const snd = (id: string, label: string, group: SoundPreset['group'], ms: number, loop = false): SoundPreset => ({ id, label, group, ms, loop, url: `/studio/sounds/${id}.mp3` });
export const SOUND_PRESETS: SoundPreset[] = [
  snd('rain', 'Rain', 'Nature', 12000, true),
  snd('waves', 'Sea waves', 'Nature', 16000, true),
  snd('wind', 'Wind', 'Nature', 14000, true),
  snd('stream', 'Stream', 'Nature', 12000, true),
  snd('night', 'Night crickets', 'Nature', 12000, true),
  snd('birds', 'Birds', 'Nature', 12000, true),
  snd('thunder', 'Distant thunder', 'Nature', 5000),
  snd('whoosh', 'Whoosh', 'Moves', 900),
  snd('whoosh-slow', 'Slow whoosh', 'Moves', 1800),
  snd('swipe', 'Swipe', 'Moves', 400),
  snd('page', 'Page turn', 'Moves', 700),
  snd('riser', 'Rising air', 'Moves', 2500),
  snd('boom', 'Deep boom', 'Moves', 2600),
  snd('heartbeat', 'Heartbeat', 'Moves', 1900),
  snd('pop', 'Pop', 'Signals', 180),
  snd('click', 'Click', 'Signals', 90),
  snd('ding', 'Soft ding', 'Signals', 1600),
  snd('shimmer', 'Shimmer', 'Signals', 2200),
  snd('notify', 'Message', 'Signals', 700),
  snd('camera', 'Camera', 'Signals', 350),
];
