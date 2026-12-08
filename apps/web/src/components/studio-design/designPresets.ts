import type { ProjectDesignConfig } from '@quran-reels/shared-types';
import { TEXT_STYLE_PRESETS } from '@quran-reels/scene';
import type { AiDesignSuggestion } from '../../services/api.ts';
import { fullLayerOrder } from '../scene/designLayers.ts';

type Layout = NonNullable<ProjectDesignConfig['layout']>;
type Typo = NonNullable<ProjectDesignConfig['typography']>;

/** Text positions for one-click layouts (percent of the canvas). */
export const LAYOUT_PRESETS: Array<{ id: string; label: string; desc: string; badgeY: number; arabicY: number; translationY: number; arabicW?: number; translationW?: number }> = [
  { id: 'center', label: 'Center', desc: 'Classic, centred', badgeY: 20, arabicY: 46, translationY: 70 },
  { id: 'top', label: 'Top', desc: 'Text in the upper half', badgeY: 10, arabicY: 30, translationY: 50 },
  { id: 'bottom', label: 'Bottom', desc: 'Leaves the top for the scene', badgeY: 40, arabicY: 62, translationY: 82 },
  { id: 'lower-third', label: 'Lower Third', desc: 'Caption style', badgeY: 58, arabicY: 72, translationY: 87, arabicW: 92, translationW: 90 },
  { id: 'cinematic', label: 'Cinematic', desc: 'Wide, airy spacing', badgeY: 16, arabicY: 44, translationY: 74, arabicW: 80, translationW: 74 },
  { id: 'split', label: 'Split', desc: 'Arabic top, meaning bottom', badgeY: 12, arabicY: 28, translationY: 80 },
  { id: 'compact', label: 'Compact', desc: 'Tight block in the middle', badgeY: 33, arabicY: 48, translationY: 62, arabicW: 84, translationW: 80 },
  { id: 'reels-safe', label: 'Reels Safe', desc: 'Avoids app buttons', badgeY: 22, arabicY: 44, translationY: 64, arabicW: 78, translationW: 74 },
];

export function applyLayoutPreset(design: ProjectDesignConfig, id: string): Partial<ProjectDesignConfig> {
  const p = LAYOUT_PRESETS.find((x) => x.id === id);
  if (!p) return {};
  return {
    layout: {
      ...(design.layout ?? ({} as Layout)),
      ayahBadgeX: 50,
      ayahBadgeY: p.badgeY,
      arabicX: 50,
      arabicY: p.arabicY,
      translationX: 50,
      translationY: p.translationY,
      safeZoneGuides: id === 'reels-safe' ? true : design.layout?.safeZoneGuides ?? false,
    } as Layout,
    typography: {
      ...(design.typography ?? ({} as Typo)),
      ...(p.arabicW ? { arabicWidthPct: p.arabicW } : {}),
      ...(p.translationW ? { translationWidthPct: p.translationW } : {}),
    } as Typo,
  };
}

/** Full colour palettes (theme + text + highlight + tint). */
export const COLOR_PALETTES: Array<{ id: string; label: string; theme: ProjectDesignConfig['themeColor']; arabic: string; translation: string; highlight: string; badge: string; overlay?: string }> = [
  { id: 'madinah-gold', label: 'Madinah Gold', theme: 'gold', arabic: '#FFF4D6', translation: '#E7DCC3', highlight: '#FFD700', badge: '#D4AF6A' },
  { id: 'emerald-noor', label: 'Emerald Noor', theme: 'emerald', arabic: '#FFFFFF', translation: '#CDEFE3', highlight: '#34D399', badge: '#0D806A' },
  { id: 'midnight', label: 'Midnight Blue', theme: 'sapphire', arabic: '#F5F1E8', translation: '#C7D4EA', highlight: '#9CC9FF', badge: '#3B82F6', overlay: '#020617' },
  { id: 'desert-rose', label: 'Desert Rose', theme: 'ruby', arabic: '#FFF1EC', translation: '#F3D3C7', highlight: '#FB7185', badge: '#E11D48' },
  { id: 'royal-purple', label: 'Royal Amethyst', theme: 'amethyst', arabic: '#FAF5FF', translation: '#DDD6FE', highlight: '#C4B5FD', badge: '#8B5CF6' },
  { id: 'ocean-teal', label: 'Ocean Teal', theme: 'teal', arabic: '#F0FDFA', translation: '#CCFBF1', highlight: '#2DD4BF', badge: '#14B8A6' },
  { id: 'pure-white', label: 'Pure White', theme: 'gold', arabic: '#FFFFFF', translation: '#E5E7EB', highlight: '#FDE68A', badge: '#F5F1E8' },
  { id: 'parchment', label: 'Parchment', theme: 'gold', arabic: '#3B2A14', translation: '#5B4630', highlight: '#9A6B1F', badge: '#8A6A2E', overlay: '#F5E6C8' },
  { id: 'sunset', label: 'Sunset Glow', theme: 'gold', arabic: '#FFF7ED', translation: '#FED7AA', highlight: '#FB923C', badge: '#F59E0B' },
  { id: 'mono', label: 'Monochrome', theme: 'teal', arabic: '#FFFFFF', translation: '#D1D5DB', highlight: '#FFFFFF', badge: '#9CA3AF' },
];

export function applyPalette(design: ProjectDesignConfig, id: string): Partial<ProjectDesignConfig> {
  const p = COLOR_PALETTES.find((x) => x.id === id);
  if (!p) return {};
  return {
    themeColor: p.theme,
    typography: {
      ...(design.typography ?? ({} as Typo)),
      arabicColor: p.arabic,
      translationColor: p.translation,
      highlightColor: p.highlight,
      ayahBadgeColor: p.badge,
      arabicGradient: null,
    } as Typo,
    ...(p.overlay ? { layout: { ...(design.layout ?? ({} as Layout)), overlayColor: p.overlay, overlayOpacity: p.id === 'parchment' ? 0.55 : 0.25 } as Layout } : {}),
  };
}

/** Arabic + translation font pairings. */
export const FONT_PAIRINGS: Array<{ id: string; label: string; arabic: string; translation: string }> = [
  { id: 'classic', label: 'Classic Mushaf', arabic: 'Amiri Quran', translation: 'Lora' },
  { id: 'elegant', label: 'Elegant Serif', arabic: 'Amiri', translation: 'Cormorant Garamond' },
  { id: 'calligraphy', label: 'Ruqaa Calligraphy', arabic: 'Aref Ruqaa', translation: 'Playfair Display' },
  { id: 'modern', label: 'Modern Clean', arabic: 'Noto Naskh Arabic', translation: 'Inter' },
  { id: 'kufi', label: 'Bold Kufi', arabic: 'Reem Kufi', translation: 'Montserrat' },
  { id: 'soft', label: 'Soft Rounded', arabic: 'Scheherazade New', translation: 'Poppins' },
  { id: 'display', label: 'Display', arabic: 'Rakkas', translation: 'Merriweather' },
  { id: 'geometric', label: 'Geometric', arabic: 'El Messiri', translation: 'Montserrat' },
];

/** Platform presets for the Advanced section. */
export const PLATFORM_PRESETS: Array<{ id: string; label: string; aspect: '9:16' | '1:1' | '16:9'; safe: boolean; desc: string }> = [
  { id: 'reels', label: 'Instagram Reels', aspect: '9:16', safe: true, desc: '9:16 · safe zone on' },
  { id: 'tiktok', label: 'TikTok', aspect: '9:16', safe: true, desc: '9:16 · safe zone on' },
  { id: 'shorts', label: 'YouTube Shorts', aspect: '9:16', safe: true, desc: '9:16 · safe zone on' },
  { id: 'feed', label: 'Instagram Feed', aspect: '1:1', safe: false, desc: '1:1 square' },
  { id: 'youtube', label: 'YouTube / TV', aspect: '16:9', safe: false, desc: '16:9 landscape' },
  { id: 'status', label: 'WhatsApp Status', aspect: '9:16', safe: true, desc: '9:16 · safe zone on' },
];

/**
 * Applies an AI suggestion on top of the current design: only the fields the AI returned
 * change; positions, locks, layer order, branding and existing elements are kept.
 */
export function applyAiSuggestion(
  design: ProjectDesignConfig,
  s: AiDesignSuggestion,
  resolveBackground: (id: string) => string | null,
): Partial<ProjectDesignConfig> {
  const typo = { ...(design.typography ?? ({} as Typo)) } as Record<string, unknown>;
  if (s.arabicFont) typo.arabicFontFamily = s.arabicFont;
  if (s.translationFont) typo.translationFontFamily = s.translationFont;
  if (s.arabicColor) typo.arabicColor = s.arabicColor;
  if (s.translationColor) typo.translationColor = s.translationColor;
  if (s.highlightColor) typo.highlightColor = s.highlightColor;
  if (s.textStylePreset) {
    const st = TEXT_STYLE_PRESETS.find((t) => t.id === s.textStylePreset);
    typo.arabicStylePreset = s.textStylePreset;
    if (st) {
      typo.arabicStrokeWidth = st.strokeWidth ?? 0;
      typo.arabicStrokeColor = st.strokeColor;
      typo.arabicShadow = st.shadow ?? true;
      typo.arabicGlow = st.glow ?? 0;
      typo.arabicGlowColor = st.glowColor;
      typo.arabicGradient = st.gradient ?? null;
      typo.arabicPanel = st.panel ?? null;
      if (!s.arabicColor && st.color) typo.arabicColor = st.color;
    }
  }
  let next: Partial<ProjectDesignConfig> = { typography: typo as Typo };
  if (s.layoutPreset) {
    const lp = applyLayoutPreset({ ...design, typography: typo as Typo }, s.layoutPreset);
    next = { ...next, ...lp };
  }
  const layout = { ...(next.layout ?? design.layout ?? ({} as Layout)) } as Record<string, unknown>;
  if (s.frameBorder) layout.frameBorder = s.frameBorder;
  if (s.vignette !== undefined) layout.vignetteIntensity = Math.round(s.vignette);
  if (s.overlayColor) {
    layout.overlayColor = s.overlayColor;
    layout.overlayOpacity = s.overlayOpacity ?? 0.25;
  }
  // AI decorations are added on top of the stack, never replacing the user's elements.
  const added = (s.elements ?? []).map((e, i) => ({
    id: `el-ai-${Date.now().toString(36)}-${i}`,
    type: 'library' as const,
    assetKey: e.assetKey,
    label: `AI: ${e.assetKey}`,
    enabled: true,
    xPct: e.x,
    yPct: e.y,
    scale: e.scale,
    opacity: 0.95,
    color: e.color ?? s.highlightColor ?? '#D4AF6A',
  }));
  const elements = [...(design.elements ?? []), ...added];
  if (added.length) {
    const order = fullLayerOrder({ ...design, elements }).filter((id) => !added.some((a) => `el:${a.id}` === id));
    layout.layerOrder = [...order, ...added.map((a) => `el:${a.id}`)];
  }
  const bg = s.backgroundId ? resolveBackground(s.backgroundId) : null;
  return {
    ...next,
    layout: layout as unknown as Layout,
    ...(added.length ? { elements } : {}),
    ...(s.themeColor ? { themeColor: s.themeColor } : {}),
    ...(s.highlightEffect ? { highlightEffect: s.highlightEffect as ProjectDesignConfig['highlightEffect'] } : {}),
    ...(s.transition ? { transition: s.transition } : {}),
    ...(s.transitionMs !== undefined ? { transitionMs: Math.round(s.transitionMs) } : {}),
    ...(s.filter ? { filter: s.filter } : {}),
    ...(s.particles !== undefined ? { particlesEnabled: s.particles } : {}),
    ...(bg ? { presetBackgroundUrl: bg } : {}),
  };
}

/** Downscales an uploaded logo to ≤ 512 px and re-encodes it (PNG keeps transparency). */
export async function compressLogo(file: File, maxSide = 512): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('This file is not a readable image.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || maxSide, img.naturalHeight || maxSide));
    const w = Math.max(1, Math.round((img.naturalWidth || maxSide) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || maxSide) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is not available in this browser.');
    ctx.drawImage(img, 0, 0, w, h);
    let out = canvas.toDataURL('image/png');
    if (out.length > 400_000) out = canvas.toDataURL('image/webp', 0.9);
    if (out.length > 400_000) out = canvas.toDataURL('image/jpeg', 0.85);
    if (out.length > 480_000) throw new Error('The logo is still too large after resizing. Please use a simpler image.');
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
