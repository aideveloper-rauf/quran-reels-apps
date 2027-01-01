/** Ready-made kinds of videos: one tap sets the clips, the texts, the colours and the effects together. */
import type { BackgroundClip, DesignElementItem, ProjectDesignConfig } from '@quran-reels/shared-types';
import { TEXT_STYLE_PRESETS } from '@quran-reels/scene';
import { BACKGROUND_VIDEOS } from '../../studio-design/backgroundVideos.ts';
import { cueKey, translationCues } from './captions.ts';
import { layoutOf, typoOf, type Layout, type Typo } from './design.ts';
import { newId } from './media.ts';
import type { Editor } from './useEditor.ts';

type Design = ProjectDesignConfig;
interface Style {
  id: string;
  label: string;
  text: string;
  /** Pictures for the tile. */
  covers: string[];
  /** Background clips by name; several windows when the layout has them. */
  clips: { layout?: 'full' | 'two' | 'three' | 'two-top'; transition?: 'cut' | 'fade' | 'black'; videos: Array<string | string[]> } | { picture: string };
  translation: boolean;
  captions?: { words: number; style: Record<string, unknown>; activeColor: string | null; upper?: boolean; y: number };
  design: Partial<Design>;
  layout?: Partial<Layout>;
  typo?: Partial<Typo>;
  elements?: Array<Partial<DesignElementItem> & Pick<DesignElementItem, 'type' | 'label' | 'yPct'>>;
}

const white: Partial<Typo> = { arabicColor: '#FFFFFF', arabicStrokeWidth: 0, arabicGlow: 0, arabicGradient: null, arabicPanel: null, arabicShadow: true, arabicStylePreset: undefined, translationColor: '#FFFFFF', translationGradient: null, translationPanel: null, translationStylePreset: undefined, translationGlow: 0, arabicRotation: 0, translationRotation: 0 };
const plain: Partial<Design> = { textMode: 'ayah', highlightEffect: 'glow', autoWordHighlight: false, pointer: false, showReference: false, filter: 'none', adjust: undefined, fx: null, transition: 'crossfade', transitionMs: 450, textAnimIn: undefined, textAnimOut: undefined, ayahNumberStyle: 'inline', showAyahNumber: true, particlesEnabled: false, lookPreset: undefined };
const centre: Partial<Layout> = { arabicX: 50, arabicY: 46, translationX: 50, translationY: 70, frameBorder: 'none', overlayOpacity: 0, vignetteIntensity: 30, backgroundBlur: 0, textBlock: 'apart', captionsX: 50 };

export const STYLES: Style[] = [
  {
    id: 'card', label: 'Glass card', text: 'Moving sky, text and translation in one card', covers: ['summer-sky'], translation: true,
    clips: { videos: ['summer-sky', 'bright-clouds'] },
    design: { showReference: true }, layout: { textBlock: 'card', arabicY: 50, vignetteIntensity: 10 },
    typo: { arabicFontFamily: 'Amiri Quran', arabicFontSize: 25, arabicWidthPct: 88, arabicPanel: { color: '#101418', opacity: 0.62, radius: 14, padding: 13 }, translationFontSize: 12.5, translationFontFamily: 'Inter' },
    elements: [{ type: 'surah_header', label: 'Surah name', yPct: 12, color: '#FFFFFF', scale: 1.25 }],
  },
  {
    id: 'phrases', label: 'Phrase by phrase', text: 'A few words at a time over changing dark clips', covers: ['foggy-forest', 'dramatic-sky'], translation: false,
    clips: { transition: 'fade', videos: ['foggy-forest', 'dramatic-sky', 'ocean-waves', 'misty-river', 'mountain-cloud'] },
    design: { textMode: 'phrase', phraseWords: 4, filter: 'deep', transitionMs: 350 }, layout: { arabicY: 50, vignetteIntensity: 50 },
    typo: { arabicFontFamily: 'Amiri Quran', arabicFontSize: 40, arabicWidthPct: 90 },
  },
  {
    id: 'blue-hour', label: 'Blue hour', text: 'Short phrase low in a blue night picture', covers: ['calm-beach'], translation: true,
    clips: { transition: 'fade', videos: ['calm-beach', 'sea-sunset', 'misty-river'] },
    design: { textMode: 'phrase', phraseWords: 5, filter: 'blue-hour' }, layout: { arabicY: 70, translationY: 83, vignetteIntensity: 40 },
    typo: { arabicFontFamily: 'Scheherazade New', arabicFontSize: 31, translationFontSize: 11, translationColor: '#DCEBFF' },
  },
  {
    id: 'yellow', label: 'Big captions', text: 'Two pictures and large yellow words', covers: ['forest-falls', 'river-dusk'], translation: false,
    clips: { layout: 'two', transition: 'cut', videos: [['forest-falls', 'fern'], ['river-dusk', 'golden-sunset']] },
    design: { textMode: 'phrase', phraseWords: 4 }, layout: { arabicY: 24, captionsY: 50, vignetteIntensity: 15 },
    typo: { arabicFontSize: 30 },
    captions: { words: 3, upper: true, activeColor: '#FFFFFF', y: 50, style: { fontFamily: 'Montserrat', fontSize: 27, fontWeight: 700, color: '#FFD60A', strokeWidth: 1.6, strokeColor: '#000000', shadow: true, widthPct: 92, lineHeight: 1.1 } },
  },
  {
    id: 'page', label: 'Page and hand', text: 'All ayahs on paper, a hand follows the words', covers: ['paper'], translation: true,
    clips: { picture: '/studio/paper.webp' },
    design: { textMode: 'page', pointer: true, autoWordHighlight: true, highlightEffect: 'underline' }, layout: { textBlock: 'card', arabicY: 50, vignetteIntensity: 0 },
    typo: { arabicFontFamily: 'Amiri Quran', arabicColor: '#1B1612', arabicShadow: false, arabicFontSize: 27, arabicWidthPct: 88, highlightColor: '#A3541B', ayahBadgeColor: '#8A5A22', ayahBadgeTextColor: '#5B3A14', translationColor: '#4A3B2C', translationFontSize: 11.5, translationFontFamily: 'Lora', translationShadow: false },
  },
  {
    id: 'title', label: 'Title on top', text: 'Surah name on top, phrase and meaning below', covers: ['cloud-sea'], translation: true,
    clips: { transition: 'fade', videos: ['cloud-sea', 'mountain-cloud', 'morning-light'] },
    design: { textMode: 'phrase', phraseWords: 6 }, layout: { arabicY: 50, translationY: 66, overlayColor: '#000000', overlayOpacity: 0.28 },
    typo: { arabicFontSize: 32, translationFontFamily: 'Playfair Display', translationFontSize: 13 },
    elements: [{ type: 'surah_header', label: 'Title', yPct: 13, color: '#FFFFFF', variant: 'title' }, { type: 'media', label: 'Heart', yPct: 84, url: '/studio/stickers/white-heart.svg', mediaKind: 'image', aspect: 1, baseWidth: 20 }],
  },
  {
    id: 'collage', label: 'Collage', text: 'Three videos together with the surah name', covers: ['great-falls', 'palm-sun', 'seaside'], translation: false,
    clips: { layout: 'two-top', videos: ['great-falls', 'palm-sun', 'seaside'] },
    design: { textMode: 'phrase', phraseWords: 5 }, layout: { arabicY: 75, vignetteIntensity: 10 },
    typo: { arabicFontSize: 33, arabicPanel: { color: '#000000', opacity: 0.42, radius: 10, padding: 7 } },
    elements: [{ type: 'surah_header', label: 'Surah name', yPct: 50, color: '#FFFFFF', scale: 1.4 }],
  },
  {
    id: 'cinema', label: 'Cinema', text: 'Clips through black with quiet small captions', covers: ['twilight', 'canyon-clouds'], translation: false,
    clips: { transition: 'black', videos: ['twilight', 'canyon-clouds', 'desert-dusk', 'evening-clouds'] },
    design: { textMode: 'phrase', phraseWords: 6, filter: 'warm-film', fx: { id: 'grain', strength: 0.45 } }, layout: { arabicY: 44, captionsY: 56, vignetteIntensity: 55 },
    typo: { arabicFontSize: 25 },
    captions: { words: 6, activeColor: null, y: 56, style: { fontFamily: 'Cormorant Garamond', fontSize: 15, fontWeight: 400, color: '#F4EFE6', shadow: true, widthPct: 76, italic: true } },
  },
  {
    id: 'strips', label: 'Three strips', text: 'Three pictures in a stack, glowing words', covers: ['fiery-sunset', 'high-waterfall', 'drifting-clouds'], translation: false,
    clips: { layout: 'three', videos: ['fiery-sunset', 'high-waterfall', 'drifting-clouds'] },
    design: { textMode: 'phrase', phraseWords: 4, filter: 'deep' }, layout: { arabicY: 50, vignetteIntensity: 0 },
    typo: { arabicFontFamily: 'Aref Ruqaa', arabicFontSize: 37, arabicGlow: 16, arabicGlowColor: '#FFFFFF' },
  },
  {
    id: 'bold', label: 'Word by word', text: 'Bold captions, the word being said in yellow', covers: ['ocean-waves'], translation: false,
    clips: { transition: 'cut', videos: ['ocean-waves', 'dramatic-sky', 'valley-falls', 'sunset-glow'] },
    design: { textMode: 'phrase', phraseWords: 4 }, layout: { arabicY: 34, captionsY: 66, overlayColor: '#000000', overlayOpacity: 0.25 },
    typo: { arabicFontSize: 33 },
    captions: { words: 4, upper: true, activeColor: '#FFD60A', y: 66, style: { fontFamily: 'Poppins', fontSize: 20, fontWeight: 700, color: '#FFFFFF', strokeWidth: 1.2, strokeColor: '#000000', shadow: true, widthPct: 88, lineHeight: 1.15 } },
  },
  {
    id: 'rain', label: 'Rain on glass', text: 'Soft rain over a misty forest', covers: ['misty-morning'], translation: true,
    clips: { transition: 'fade', videos: ['misty-morning', 'raindrops', 'foggy-forest'] },
    design: { filter: 'emerald', fx: { id: 'rain', strength: 0.8 } }, layout: { arabicY: 44, translationY: 68, overlayColor: '#000000', overlayOpacity: 0.2 },
    typo: { arabicFontSize: 30, translationFontFamily: 'Lora', translationFontSize: 13 },
  },
  {
    id: 'golden', label: 'Golden light', text: 'Warm sunset with golden lights', covers: ['golden-sunset'], translation: true,
    clips: { transition: 'fade', videos: ['golden-sunset', 'golden-clouds', 'sunlit-clouds'] },
    design: { filter: 'warm-film', fx: { id: 'bokeh', strength: 0.55 }, autoWordHighlight: true }, layout: { arabicY: 46, translationY: 70, vignetteIntensity: 45 },
    typo: { arabicFontSize: 31, arabicColor: '#FFF3D0', highlightColor: '#FFD166', translationFontFamily: 'Playfair Display', translationFontSize: 13 },
  },
];

const byName = (name: string) => BACKGROUND_VIDEOS.find((v) => v.id === `vbg-${name}`);
export const coverOf = (name: string): string => (name === 'paper' ? '/studio/paper-s.webp' : (byName(name)?.poster ?? ''));
export const videoClip = (v: { videoUrl: string; name: string }, pane = 0): BackgroundClip => ({ id: newId('bg'), pane, url: v.videoUrl, kind: 'video', label: v.name, durationMs: 5000 });

/** Short videos get fewer clips: each should be seen for about four seconds. */
function clipsOf(style: Style, durationMs: number): Design['clips'] {
  if ('picture' in style.clips) return null;
  const many = Math.max(1, Math.round(durationMs / 4000));
  const panes = Array.isArray(style.clips.videos[0]) || (style.clips.layout && style.clips.layout !== 'full');
  const items: BackgroundClip[] = [];
  style.clips.videos.forEach((entry, i) => {
    const names = Array.isArray(entry) ? entry.slice(0, Math.max(1, Math.round(durationMs / 5000))) : [entry];
    for (const n of names) {
      const v = byName(n);
      if (v) items.push(videoClip(v, panes ? i : 0));
    }
  });
  return { layout: style.clips.layout ?? 'full', transition: style.clips.transition ?? 'fade', transitionMs: 700, even: true, items: panes ? items : items.slice(0, Math.max(2, many)) };
}

export function applyStyle(ed: Editor, style: Style): { needsTranslation: boolean } {
  const scene = ed.scene!;
  const cues = style.captions ? translationCues(scene, style.captions.words) : [];
  const old = ed.snap!.design.captions;
  // Words typed by the user stay; only their look changes.
  const typed = old?.source === 'typed' && old.cues.length > 0;
  ed.change((s) => {
    const d = s.design;
    const t = typoOf(d);
    const own = (d.elements ?? []).filter((e) => !e.id.startsWith('style-'));
    return {
      backgroundMediaId: null,
      showTranslation: style.translation,
      design: {
        ...d,
        ...plain,
        ...style.design,
        stylePreset: style.id,
        presetBackgroundUrl: 'picture' in style.clips ? style.clips.picture : d.presetBackgroundUrl,
        clips: clipsOf(style, ed.durationMs),
        layout: { ...layoutOf(d), ...centre, ...style.layout, ...(style.captions ? { captionsY: style.captions.y } : {}), layerOrder: undefined },
        typography: { ...t, ...white, arabicLineHeight: 1.75, arabicWidthPct: 86, translationWidthPct: 82, ayahBadgeColor: undefined, ayahBadgeTextColor: undefined, ...style.typo },
        captions: style.captions
          ? { enabled: true, source: typed ? 'typed' : 'translation', cues: typed ? old!.cues : cues, style: style.captions.style, activeColor: style.captions.activeColor, upper: style.captions.upper ?? false, anim: 'fade' }
          : old && typed
            ? { ...old, enabled: false }
            : undefined,
        elements: [...own, ...(style.elements ?? []).map((e, i): DesignElementItem => ({ id: `style-${i}`, enabled: true, xPct: 50, scale: 1, opacity: 1, color: '#FFFFFF', ...e }))],
      },
    };
  });
  lastKey.current = cueKey(scene);
  return { needsTranslation: Boolean(style.captions) && !typed && cues.length === 0 };
}
/** What the captions in the editor were made from (see PhoneEditor). */
export const lastKey: { current: string | null } = { current: null };

/** A text style sets its own colour, outline and glow (they would otherwise hide the style). */
export function stylePatch(who: 'arabic' | 'translation', id: string): Partial<Typo> {
  const s = TEXT_STYLE_PRESETS.find((p) => p.id === id);
  if (!s) return {};
  return {
    [`${who}StylePreset`]: s.id,
    ...(s.color ? { [`${who}Color`]: s.color } : {}),
    [`${who}StrokeWidth`]: s.strokeWidth ?? 0,
    [`${who}StrokeColor`]: s.strokeColor,
    [`${who}Shadow`]: s.shadow ?? true,
    [`${who}Glow`]: s.glow ?? 0,
    [`${who}GlowColor`]: s.glowColor,
    [`${who}Gradient`]: s.gradient ?? null,
    [`${who}Panel`]: s.panel ?? null,
  } as Partial<Typo>;
}
