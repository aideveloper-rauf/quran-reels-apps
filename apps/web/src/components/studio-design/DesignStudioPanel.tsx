import { useEffect, useState, type ReactNode } from 'react';
import {
  Activity,
  AlarmClock,
  Award,
  Check,
  Copy,
  Frame,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  Move,
  Palette,
  RotateCcw,
  Shapes,
  Sliders,
  Sparkles,
  Star,
  Type,
  Unlock,
  Upload,
  Wand2,
} from 'lucide-react';
import type { ProjectDesignConfig } from '@quran-reels/shared-types';
import { ANIMATION_PRESETS, ARABIC_FONTS, FONT_CATALOG, frameBorderCss, HIGHLIGHT_EFFECTS, TRANSITION_PRESETS, TRANSLATION_FONTS, unitPx, type Scene } from '@quran-reels/scene';
import { CURATED_BACKGROUNDS, type CuratedBackgroundItem } from './templateVisuals.ts';
import { BackgroundVideoPicker, KindSwitch, VIDEO_STILLS, type BackgroundKind } from './BackgroundVideoPicker.tsx';
import { isVideoUrl } from './templateDefaults.ts';
import { ELEMENT_PRESETS } from './DesignTabPanels.tsx';
import { FRAME_BORDER_OPTIONS, type FrameBorderId } from './frameBorders.ts';
import { EffectsSection, LooksSection, TransitionsSection } from '../scene/CreativeAssetSections.tsx';
import { TextControls, type TextLayerPatch } from '../scene/ScenePropertiesPanel.tsx';
import type { PickerTab } from '../scene/AssetPickerModal.tsx';
import { applyLayoutPreset, applyPalette, COLOR_PALETTES, compressLogo, FONT_PAIRINGS, LAYOUT_PRESETS, PLATFORM_PRESETS } from './designPresets.ts';

export type DesignConfigSection =
  | 'layout'
  | 'quran_text'
  | 'translation'
  | 'typography'
  | 'colors'
  | 'background'
  | 'elements'
  | 'animations'
  | 'transitions'
  | 'effects'
  | 'visualizer'
  | 'branding'
  | 'ai'
  | 'advanced';

const CONFIG_SECTIONS: Array<{ id: DesignConfigSection; label: string; Icon: typeof Move }> = [
  { id: 'layout', label: 'Layout & Canvas', Icon: LayoutTemplate },
  { id: 'quran_text', label: 'Quran Text', Icon: Type },
  { id: 'translation', label: 'Translation', Icon: Languages },
  { id: 'typography', label: 'Typography', Icon: Type },
  { id: 'colors', label: 'Colors & Theme', Icon: Palette },
  { id: 'background', label: 'Background', Icon: ImageIcon },
  { id: 'elements', label: 'Visual Elements', Icon: Shapes },
  { id: 'animations', label: 'Animations', Icon: Sparkles },
  { id: 'transitions', label: 'Transitions', Icon: Layers },
  { id: 'effects', label: 'Looks & Effects', Icon: Wand2 },
  { id: 'visualizer', label: 'Audio Visualizer', Icon: Activity },
  { id: 'branding', label: 'Branding & Watermark', Icon: Award },
  { id: 'ai', label: 'AI Enhance', Icon: Sparkles },
  { id: 'advanced', label: 'Advanced', Icon: Sliders },
];

const THEME_SWATCHES: Array<{ id: ProjectDesignConfig['themeColor']; label: string; hex: string }> = [
  { id: 'gold', label: 'Gold', hex: '#D4AF6A' },
  { id: 'emerald', label: 'Emerald', hex: '#0D806A' },
  { id: 'teal', label: 'Teal', hex: '#14B8A6' },
  { id: 'sapphire', label: 'Sapphire', hex: '#3B82F6' },
  { id: 'ruby', label: 'Ruby', hex: '#E11D48' },
  { id: 'amethyst', label: 'Amethyst', hex: '#8B5CF6' },
];

type Layout = NonNullable<ProjectDesignConfig['layout']>;
type Typo = NonNullable<ProjectDesignConfig['typography']>;
type Branding = NonNullable<ProjectDesignConfig['branding']>;

interface DesignStudioPanelProps {
  aspectRatio: '9:16' | '1:1' | '16:9';
  showTranslation: boolean;
  design: ProjectDesignConfig;
  initialSection?: DesignConfigSection;
  /** Changes on every top-tab click so the same section can be re-opened. */
  sectionNonce?: number;
  onChangeAspectRatio: (ratio: '9:16' | '1:1' | '16:9') => void;
  onChangeShowTranslation: (v: boolean) => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
  onSelectPresetBackground: (url: string | null) => void;
  onResetDesign: () => void;
  /** Live scene (current text styles) for the text controls. */
  scene?: Scene | null;
  onTextChange?: (id: 'arabic' | 'translation', patch: TextLayerPatch) => void;
  onOpenPicker?: (tab: PickerTab) => void;
  aiSlot?: ReactNode;
  resolution?: string;
  onChangeResolution?: (r: '720p' | '1080p' | '1440p' | '2160p') => void;
  fps?: number;
  onChangeFps?: (fps: 24 | 30 | 60) => void;
  previewImage?: string | null;
  /** The chosen template's video and its still picture, for the Images | Videos switch. */
  templateMedia?: { video: string | null; still: string };
}

/* ------------------------------- small controls -------------------------------- */

function H({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-1.5">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">{children}</p>
      {hint && <p className="text-[10px] text-[#AAB5C3]">{hint}</p>}
    </div>
  );
}

function Range({ label, value, min, max, step = 1, suffix = '', onChange }: { label: string; value: number; min: number; max: number; step?: number; suffix?: string; onChange: (v: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
        <span>{label}</span>
        <span className="font-mono text-[#D4AF6A]">
          {Number(value.toFixed(2))}
          {suffix}
        </span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#0D806A]" aria-label={label} />
    </label>
  );
}

function Toggle({ label, desc, checked, onChange }: { label: string; desc?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-white/10 bg-[#101C2C] px-2.5 py-2">
      <span>
        <span className="block text-[11px] text-[#F5F1E8]">{label}</span>
        {desc && <span className="block text-[9px] text-[#AAB5C3]">{desc}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-[#0D806A]" />
    </label>
  );
}

function ColorRow({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="flex items-center justify-between gap-2 text-[10px] text-[#AAB5C3]">
      {label}
      <span className="flex items-center gap-1.5">
        <span className="font-mono text-[#D5DCE6]">{value}</span>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#D4AF6A'} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-white/15 bg-transparent" aria-label={label} />
      </span>
    </label>
  );
}

function Chip({ active, onClick, children, title }: { active?: boolean; onClick: () => void; children: ReactNode; title?: string }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`relative rounded-lg border px-2 py-1.5 text-[10px] font-medium transition ${active ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]' : 'border-white/10 bg-[#101C2C] text-[#AAB5C3] hover:border-[#D4AF6A]/40 hover:text-[#F5F1E8]'}`}
    >
      {children}
    </button>
  );
}

/** Thumbnail drawn with the engine's own frame CSS, so it matches the render. */
function FrameThumb({ id }: { id: string }) {
  const css = frameBorderCss(id, unitPx(40, 64) * 0.9);
  return (
    <div className="relative h-16 w-10 overflow-hidden rounded bg-gradient-to-b from-[#16263c] to-[#07111F]">
      {css && <div dangerouslySetInnerHTML={{ __html: `<div style="${css}"></div>` }} />}
    </div>
  );
}

export function DesignStudioPanel({
  aspectRatio,
  showTranslation,
  design,
  initialSection = 'layout',
  sectionNonce = 0,
  onChangeAspectRatio,
  onChangeShowTranslation,
  onChangeDesign,
  onSelectPresetBackground,
  onResetDesign,
  scene,
  onTextChange,
  onOpenPicker,
  aiSlot,
  resolution = '1080p',
  onChangeResolution,
  fps = 30,
  onChangeFps,
  previewImage,
  templateMedia,
}: DesignStudioPanelProps) {
  const [section, setSection] = useState<DesignConfigSection>(initialSection);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => setSection(initialSection), [initialSection, sectionNonce]);

  const layout = (design.layout ?? {}) as Layout;
  const typo = (design.typography ?? {}) as Typo;
  const branding = (design.branding ?? { watermarkText: '', watermarkPosition: 'bottom-center', showChannelBadge: false }) as Branding;
  const updateLayout = (patch: Partial<Layout>) => onChangeDesign({ layout: { ...layout, ...patch } as Layout });
  const updateTypo = (patch: Partial<Typo>) => onChangeDesign({ typography: { ...typo, ...patch } as Typo });
  const updateBranding = (patch: Partial<Branding>) =>
    onChangeDesign({ branding: { ...branding, ...patch, showChannelBadge: Boolean((patch.watermarkText ?? branding.watermarkText) || (patch.logoUrl ?? branding.logoUrl)) } as Branding });
  const accent = THEME_SWATCHES.find((t) => t.id === design.themeColor)?.hex ?? '#D4AF6A';

  async function handleLogo(file: File) {
    setLogoError(null);
    setLogoBusy(true);
    try {
      const dataUrl = await compressLogo(file);
      updateBranding({ logoUrl: dataUrl, logoScale: branding.logoScale ?? 1.4, logoShape: branding.logoShape ?? 'circle' });
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Could not read this image.');
    } finally {
      setLogoBusy(false);
    }
  }

  function toggleLegacyElement(preset: (typeof ELEMENT_PRESETS)[number]) {
    const existing = (design.elements ?? []).find((el) => el.type === preset.type);
    if (existing) {
      onChangeDesign({ elements: (design.elements ?? []).map((el) => (el.id === existing.id ? { ...el, enabled: !el.enabled } : el)) });
    } else {
      onChangeDesign({
        elements: [
          ...(design.elements ?? []),
          { id: `el-${preset.type}-${Date.now().toString(36)}`, type: preset.type, label: preset.label, enabled: true, xPct: 50, yPct: preset.defaultY, scale: 1, opacity: 1, color: typo.highlightColor || accent },
        ],
      });
    }
  }

  const allLocked = ['arabic', 'translation', 'ayahBadge'].every((id) => (layout.lockedLayers ?? []).includes(id)) && (design.elements ?? []).every((e) => e.locked);

  return (
    <section aria-label="Design Configuration Studio" className="flex h-full min-h-[520px] flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 text-xs">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <Sparkles className="h-4 w-4 text-[#D4AF6A]" /> Design Configuration
          </h2>
          <p className="text-[10px] text-[#AAB5C3]">Every option here renders identically in the exported video.</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={onResetDesign} title="Reset the whole design" className="rounded-lg border border-white/15 bg-[#07111F] p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8]">
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-2.5 sm:grid-cols-12">
        <nav aria-label="Design configuration sections" className="flex flex-row gap-1 overflow-x-auto sm:col-span-4 sm:flex-col sm:overflow-y-auto sm:pr-1">
          {CONFIG_SECTIONS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition ${active ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]' : 'border-transparent bg-[#07111F]/65 text-[#AAB5C3] hover:border-[#D4AF6A]/25 hover:text-[#F5F1E8]'}`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#6ee7b7]' : 'text-[#D4AF6A]'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="min-h-0 space-y-4 overflow-y-auto rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-3 sm:col-span-8">
          {/* ------------------------------ LAYOUT & CANVAS ------------------------------ */}
          {section === 'layout' && (
            <>
              <div>
                <H hint="One click positions the Ayah badge, Arabic text and translation.">Layout presets</H>
                <div className="grid grid-cols-4 gap-1.5">
                  {LAYOUT_PRESETS.map((p) => (
                    <button key={p.id} type="button" onClick={() => onChangeDesign(applyLayoutPreset(design, p.id))} title={p.desc} className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-[#101C2C] p-1.5 hover:border-[#0D806A]">
                      <div className="relative h-14 w-8 rounded bg-[#07111F] ring-1 ring-white/10">
                        <span className="absolute left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-[#D4AF6A]" style={{ top: `${p.badgeY}%` }} />
                        <span className="absolute left-1 right-1 h-1.5 rounded bg-[#F5F1E8]/80" style={{ top: `${p.arabicY - 3}%` }} />
                        <span className="absolute left-1.5 right-1.5 h-1 rounded bg-[#AAB5C3]/70" style={{ top: `${p.translationY - 2}%` }} />
                      </div>
                      <span className="text-[9px] text-[#F5F1E8]">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <H hint={`${FRAME_BORDER_OPTIONS.length} frame styles, drawn exactly as rendered.`}>Frame style</H>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6">
                  {FRAME_BORDER_OPTIONS.map((f) => (
                    <button key={f.value} type="button" onClick={() => updateLayout({ frameBorder: f.value as FrameBorderId })} title={`${f.label} – ${f.sublabel}`} className={`relative flex flex-col items-center gap-1 rounded-lg border p-1.5 ${layout.frameBorder === f.value ? 'border-[#0D806A] bg-[#0D806A]/20' : 'border-white/10 bg-[#101C2C] hover:border-[#D4AF6A]/40'}`}>
                      <FrameThumb id={f.value} />
                      <span className="w-full truncate text-center text-[8.5px] text-[#D5DCE6]">{f.label.replace(/ Frame$/, '')}</span>
                      {layout.frameBorder === f.value && <Check className="absolute right-1 top-1 h-3 w-3 text-[#6ee7b7]" />}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <div className="flex items-center justify-between">
                  <H>Customise frame</H>
                  <button type="button" onClick={() => updateLayout({ frameColor: undefined, frameWidth: undefined, frameRadius: undefined, frameInset: undefined })} className="text-[10px] text-[#D4AF6A] hover:underline">Reset</button>
                </div>
                <ColorRow label="Colour" value={layout.frameColor ?? '#D4AF6A'} onChange={(v) => updateLayout({ frameColor: v })} />
                <div className="grid grid-cols-2 gap-2">
                  <Range label="Width" value={layout.frameWidth ?? 1.5} min={0} max={12} step={0.5} onChange={(v) => updateLayout({ frameWidth: v })} />
                  <Range label="Corner radius" value={layout.frameRadius ?? 16} min={0} max={120} onChange={(v) => updateLayout({ frameRadius: v })} />
                  <Range label="Inset from edge" value={layout.frameInset ?? 9} min={0} max={50} onChange={(v) => updateLayout({ frameInset: v })} />
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H hint="Fine-tune where each layer sits (you can also drag them on the preview).">Canvas positions</H>
                <div className="grid grid-cols-2 gap-2">
                  <Range label="Ayah badge ↕" value={layout.ayahBadgeY ?? 20} min={2} max={98} suffix="%" onChange={(v) => updateLayout({ ayahBadgeY: v })} />
                  <Range label="Arabic text ↕" value={layout.arabicY ?? 46} min={5} max={95} suffix="%" onChange={(v) => updateLayout({ arabicY: v })} />
                  <Range label="Translation ↕" value={layout.translationY ?? 70} min={5} max={98} suffix="%" onChange={(v) => updateLayout({ translationY: v })} />
                  <Range label="Arabic text width" value={typo.arabicWidthPct ?? 88} min={30} max={100} suffix="%" onChange={(v) => updateTypo({ arabicWidthPct: v })} />
                  <Range label="Translation width" value={typo.translationWidthPct ?? 86} min={30} max={100} suffix="%" onChange={(v) => updateTypo({ translationWidthPct: v })} />
                  <Range label="Badge size" value={layout.ayahBadgeScale ?? 1} min={0.3} max={4} step={0.05} suffix="×" onChange={(v) => updateLayout({ ayahBadgeScale: v })} />
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H hint="A colour layer over the background improves text contrast.">Canvas tint</H>
                <ColorRow label="Tint colour" value={layout.overlayColor ?? '#000000'} onChange={(v) => updateLayout({ overlayColor: v, overlayOpacity: layout.overlayOpacity ?? 0.3 })} />
                <Range label="Tint strength" value={layout.overlayOpacity ?? 0} min={0} max={0.9} step={0.05} onChange={(v) => updateLayout({ overlayOpacity: v, overlayColor: layout.overlayColor ?? '#000000' })} />
                <Range label="Vignette" value={layout.vignetteIntensity ?? 45} min={0} max={90} suffix="%" onChange={(v) => updateLayout({ vignetteIntensity: v })} />
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Toggle label="Safe zone guides" desc="Instagram / TikTok / Shorts UI areas" checked={Boolean(layout.safeZoneGuides)} onChange={(v) => updateLayout({ safeZoneGuides: v })} />
                <Toggle label="Auto-fit long Ayahs" desc="Never overlaps badge / translation" checked={layout.autoFitText !== false} onChange={(v) => updateLayout({ autoFitText: v })} />
                <Toggle label="Ken Burns zoom" desc="Slow zoom on still backgrounds" checked={layout.kenBurnsZoom !== false} onChange={(v) => updateLayout({ kenBurnsZoom: v })} />
                <Toggle label="Show Ayah number" checked={design.showAyahNumber !== false} onChange={(v) => onChangeDesign({ showAyahNumber: v })} />
                {design.showAyahNumber !== false && <Toggle label="Ayah number alone, as a large sign" checked={design.ayahNumberStyle === 'badge'} onChange={(v) => onChangeDesign({ ayahNumberStyle: v ? 'badge' : 'inline' })} />}
              </div>
            </>
          )}

          {/* ------------------------------ QURAN TEXT ------------------------------ */}
          {section === 'quran_text' && (
            <>
              <div>
                <H hint="How the currently recited word is emphasised.">Word highlight</H>
                <div className="grid grid-cols-3 gap-1">
                  {HIGHLIGHT_EFFECTS.map((h) => (
                    <Chip key={h.id} active={design.highlightEffect === h.id} onClick={() => onChangeDesign({ highlightEffect: h.id as ProjectDesignConfig['highlightEffect'] })}>
                      {h.label}
                    </Chip>
                  ))}
                </div>
                <div className="mt-2 space-y-2">
                  <ColorRow label="Highlight colour" value={typo.highlightColor || accent} onChange={(v) => updateTypo({ highlightColor: v })} />
                  <Range label="Highlight timing" value={design.highlightOffsetMs ?? 0} min={-600} max={600} step={20} suffix=" ms" onChange={(v) => onChangeDesign({ highlightOffsetMs: v })} />
                  <Toggle label="Word-by-word highlight" desc="Uses the approved synchronisation" checked={design.autoWordHighlight !== false} onChange={(v) => onChangeDesign({ autoWordHighlight: v })} />
                </div>
              </div>
              {scene && onTextChange ? (
                <div className="space-y-2.5">
                  <TextControls style={scene.arabic.style} fonts={ARABIC_FONTS} onChange={(p) => onTextChange('arabic', p)} />
                </div>
              ) : (
                <p className="text-[10px] text-[#AAB5C3]">Loading text styles…</p>
              )}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H>Ayah number badge</H>
                <Range label="Size" value={layout.ayahBadgeScale ?? 1} min={0.3} max={4} step={0.05} suffix="×" onChange={(v) => updateLayout({ ayahBadgeScale: v })} />
                <ColorRow label="Medallion colour" value={typo.ayahBadgeColor ?? (typo.highlightColor || accent)} onChange={(v) => updateTypo({ ayahBadgeColor: v })} />
                <ColorRow label="Number colour" value={typo.ayahBadgeTextColor ?? typo.ayahBadgeColor ?? (typo.highlightColor || accent)} onChange={(v) => updateTypo({ ayahBadgeTextColor: v })} />
              </div>
            </>
          )}

          {/* ------------------------------ TRANSLATION ------------------------------ */}
          {section === 'translation' && (
            <>
              <Toggle label="Show translation on video" checked={showTranslation} onChange={onChangeShowTranslation} />
              {scene && onTextChange ? (
                <div className="space-y-2.5">
                  <TextControls style={scene.translation.style} fonts={TRANSLATION_FONTS} onChange={(p) => onTextChange('translation', p)} />
                </div>
              ) : (
                <p className="text-[10px] text-[#AAB5C3]">Loading text styles…</p>
              )}
            </>
          )}

          {/* ------------------------------ TYPOGRAPHY ------------------------------ */}
          {section === 'typography' && (
            <>
              <div>
                <H hint="Matching Arabic + translation fonts.">Font pairings</H>
                <div className="grid grid-cols-2 gap-1.5">
                  {FONT_PAIRINGS.map((p) => {
                    const on = typo.arabicFontFamily === p.arabic && typo.translationFontFamily === p.translation;
                    return (
                      <button key={p.id} type="button" onClick={() => updateTypo({ arabicFontFamily: p.arabic, translationFontFamily: p.translation })} className={`rounded-lg border p-2 text-left ${on ? 'border-[#0D806A] bg-[#0D806A]/20' : 'border-white/10 bg-[#101C2C] hover:border-[#D4AF6A]/40'}`}>
                        <p dir="rtl" className="text-base text-[#F5F1E8]" style={{ fontFamily: `'${p.arabic}', serif` }}>بِسْمِ ٱللَّهِ</p>
                        <p className="text-[11px] text-[#D5DCE6]" style={{ fontFamily: `'${p.translation}', sans-serif` }}>In the name of Allah</p>
                        <p className="mt-0.5 text-[9px] text-[#AAB5C3]">{p.label}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <H>Arabic fonts ({ARABIC_FONTS.length})</H>
                <div className="grid grid-cols-3 gap-1.5">
                  {ARABIC_FONTS.map((f) => (
                    <button key={f.family} type="button" onClick={() => updateTypo({ arabicFontFamily: f.family })} className={`rounded-lg border p-2 text-center ${typo.arabicFontFamily === f.family ? 'border-[#0D806A] bg-[#0D806A]/25' : 'border-white/10 bg-[#101C2C]'}`}>
                      <p dir="rtl" style={{ fontFamily: `'${f.family}', serif` }} className="text-sm text-[#F5F1E8]">القرآن</p>
                      <p className="mt-0.5 truncate text-[9px] text-[#AAB5C3]">{f.family}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <H>Translation fonts ({FONT_CATALOG.filter((f) => f.script !== 'arabic').length})</H>
                <div className="grid grid-cols-3 gap-1.5">
                  {TRANSLATION_FONTS.map((f) => (
                    <button key={f.family} type="button" onClick={() => updateTypo({ translationFontFamily: f.family })} className={`rounded-lg border p-2 text-center ${typo.translationFontFamily === f.family ? 'border-[#0D806A] bg-[#0D806A]/25' : 'border-white/10 bg-[#101C2C]'}`}>
                      <p style={{ fontFamily: `'${f.family}', sans-serif` }} className="text-sm text-[#F5F1E8]">Aa</p>
                      <p className="mt-0.5 truncate text-[9px] text-[#AAB5C3]">{f.family}</p>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ------------------------------ COLORS ------------------------------ */}
          {section === 'colors' && (
            <>
              <div>
                <H hint="Sets theme, text, highlight and badge colours together.">Colour palettes</H>
                <div className="grid grid-cols-2 gap-1.5">
                  {COLOR_PALETTES.map((p) => (
                    <button key={p.id} type="button" onClick={() => onChangeDesign(applyPalette(design, p.id))} className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#101C2C] p-2 text-left hover:border-[#D4AF6A]/50">
                      <span className="flex -space-x-1">
                        {[p.arabic, p.highlight, p.badge, p.translation].map((c, i) => (
                          <span key={i} className="h-4 w-4 rounded-full border border-black/40" style={{ background: c }} />
                        ))}
                      </span>
                      <span className="text-[10px] text-[#F5F1E8]">{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <H>Theme accent</H>
                <div className="flex flex-wrap gap-1.5">
                  {THEME_SWATCHES.map((sw) => (
                    <button key={sw.id} type="button" onClick={() => onChangeDesign({ themeColor: sw.id, typography: { ...typo, highlightColor: sw.hex } as Typo })} className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] ${design.themeColor === sw.id ? 'border-[#F5F1E8] bg-[#101C2C] text-[#F5F1E8]' : 'border-white/15 bg-[#07111F] text-[#AAB5C3]'}`}>
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.hex }} /> {sw.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H>Custom colours</H>
                <ColorRow label="Arabic text" value={typo.arabicColor ?? '#F5F1E8'} onChange={(v) => updateTypo({ arabicColor: v, arabicGradient: null })} />
                <ColorRow label="Translation" value={typo.translationColor ?? '#D5DCE6'} onChange={(v) => updateTypo({ translationColor: v })} />
                <ColorRow label="Word highlight" value={typo.highlightColor || accent} onChange={(v) => updateTypo({ highlightColor: v })} />
                <ColorRow label="Ayah badge" value={typo.ayahBadgeColor ?? accent} onChange={(v) => updateTypo({ ayahBadgeColor: v })} />
                <ColorRow label="Frame" value={layout.frameColor ?? '#D4AF6A'} onChange={(v) => updateLayout({ frameColor: v })} />
              </div>
            </>
          )}

          {/* ------------------------------ BACKGROUND ------------------------------ */}
          {section === 'background' && (
            <>
              {onOpenPicker && (
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" onClick={() => onOpenPicker('image')} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0D806A] py-2 text-xs font-semibold text-white hover:bg-[#0f9179]">
                    <ImageIcon className="h-3.5 w-3.5" /> Background image
                  </button>
                  <button type="button" onClick={() => onOpenPicker('video')} className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0D806A] bg-[#0D806A]/20 py-2 text-xs font-semibold text-[#F5F1E8] hover:bg-[#0D806A]/35">
                    <Upload className="h-3.5 w-3.5" /> Background video
                  </button>
                </div>
              )}
              <BackgroundChoice design={design} templateMedia={templateMedia} onSelectPresetBackground={onSelectPresetBackground} />
              <div hidden={isVideoUrl(design.presetBackgroundUrl)}>
                <H>Curated backgrounds</H>
                <div className="grid grid-cols-3 gap-2">
                  {[...CURATED_BACKGROUNDS, ...VIDEO_STILLS.map((v): CuratedBackgroundItem => ({ id: v.id, name: v.name, category: "Nature", imageUrl: v.imageUrl }))].map((bg) => {
                    const on = design.presetBackgroundUrl === (bg.imageUrl ?? bg.gradientCss);
                    return (
                      <button key={bg.id} type="button" onClick={() => onSelectPresetBackground(bg.imageUrl ?? bg.gradientCss ?? null)} className={`relative overflow-hidden rounded-lg border bg-[#101C2C] text-left ${on ? 'border-[#34D399]' : 'border-white/15 hover:border-[#D4AF6A]'}`}>
                        {bg.imageUrl ? <img src={bg.imageUrl} alt="" className="h-14 w-full object-cover" /> : <div className="h-14 w-full" style={{ background: bg.gradientCss }} />}
                        <p className="truncate px-1.5 py-1 text-[9px] text-[#F5F1E8]">{bg.name}</p>
                        {on && <Check className="absolute right-1 top-1 h-3.5 w-3.5 rounded-full bg-[#0D806A] p-0.5 text-white" />}
                      </button>
                    );
                  })}
                </div>
              </div>
              <EffectsSection design={design} previewImage={previewImage} onChange={onChangeDesign} />
            </>
          )}

          {/* ------------------------------ ELEMENTS ------------------------------ */}
          {section === 'elements' && (
            <>
              <div>
                <H hint="209 shapes, Islamic ornaments, frames, dividers, stickers and icons.">Add elements</H>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['shapes', 'Shapes', Shapes],
                      ['ornaments', 'Islamic', Star],
                      ['frames', 'Frames', Frame],
                      ['dividers', 'Dividers', Layers],
                      ['stickers', 'Stickers', Sparkles],
                      ['icons', 'Icons', Award],
                      ['text', 'Text', Type],
                      ['dua', 'Du’a', Languages],
                      ['timer', 'Timer', AlarmClock],
                    ] as const
                  ).map(([tab, label, Icon]) => (
                    <button key={tab} type="button" disabled={!onOpenPicker} onClick={() => onOpenPicker?.(tab)} className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-[#101C2C] py-2.5 text-[10px] text-[#F5F1E8] hover:border-[#D4AF6A]/60">
                      <Icon className="h-4 w-4 text-[#D4AF6A]" /> {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <H hint="Smart elements that use your project data.">Reel elements</H>
                <div className="grid grid-cols-2 gap-1.5">
                  {ELEMENT_PRESETS.map((preset) => {
                    const enabled = Boolean((design.elements ?? []).find((el) => el.type === preset.type)?.enabled);
                    return (
                      <button key={preset.type} type="button" onClick={() => toggleLegacyElement(preset)} className={`rounded-lg border p-2 text-left ${enabled ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]' : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'}`}>
                        <p className="text-[11px] font-semibold">{preset.label}</p>
                        <p className="text-[9px] opacity-75">{preset.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* ------------------------------ ANIMATIONS ------------------------------ */}
          {section === 'animations' && (
            <>
              <div>
                <H hint="How each Ayah's Arabic text, translation and badge appear.">Ayah entrance</H>
                <div className="grid grid-cols-3 gap-1">
                  {ANIMATION_PRESETS.map((a) => (
                    <Chip key={a.id} active={(design.textAnimIn ?? (TRANSITION_PRESETS.find((t) => t.id === design.transition)?.in ?? 'fade')) === a.id} onClick={() => onChangeDesign({ textAnimIn: a.id })}>
                      {a.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <H hint="How each Ayah leaves before the next one.">Ayah exit</H>
                <div className="grid grid-cols-3 gap-1">
                  {ANIMATION_PRESETS.map((a) => (
                    <Chip key={a.id} active={(design.textAnimOut ?? (TRANSITION_PRESETS.find((t) => t.id === design.transition)?.out ?? 'fade')) === a.id} onClick={() => onChangeDesign({ textAnimOut: a.id })}>
                      {a.label}
                    </Chip>
                  ))}
                </div>
                {(design.textAnimIn || design.textAnimOut) && (
                  <button type="button" onClick={() => onChangeDesign({ textAnimIn: undefined, textAnimOut: undefined })} className="mt-1.5 text-[10px] text-[#D4AF6A] hover:underline">
                    Use the transition's default animations
                  </button>
                )}
              </div>
              <Range label="Animation length" value={design.transitionMs ?? 450} min={0} max={2000} step={50} suffix=" ms" onChange={(v) => onChangeDesign({ transitionMs: v })} />
              <div>
                <H hint="Entrance animation for every element (shapes, text, du'a, timers…). Each element can still be changed in Properties.">Elements entrance</H>
                <div className="grid grid-cols-3 gap-1">
                  {ANIMATION_PRESETS.map((a) => (
                    <Chip key={a.id} onClick={() => onChangeDesign({ elements: (design.elements ?? []).map((e) => ({ ...e, animIn: a.id })) })}>
                      {a.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <div>
                <H>Word highlight animation</H>
                <div className="grid grid-cols-3 gap-1">
                  {HIGHLIGHT_EFFECTS.map((h) => (
                    <Chip key={h.id} active={design.highlightEffect === h.id} onClick={() => onChangeDesign({ highlightEffect: h.id as ProjectDesignConfig['highlightEffect'] })}>
                      {h.label}
                    </Chip>
                  ))}
                </div>
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Toggle label="Ken Burns zoom" desc="Slow zoom on still backgrounds" checked={layout.kenBurnsZoom !== false} onChange={(v) => updateLayout({ kenBurnsZoom: v })} />
                <Toggle label="Light particles" desc="Soft floating light" checked={Boolean(design.particlesEnabled)} onChange={(v) => onChangeDesign({ particlesEnabled: v })} />
              </div>
            </>
          )}

          {/* ------------------------------ TRANSITIONS ------------------------------ */}
          {section === 'transitions' && (
            <>
              <H hint="The change from one Ayah to the next.">Ayah transitions</H>
              <TransitionsSection design={design} onChange={onChangeDesign} />
              <Range label="Transition length" value={design.transitionMs ?? 450} min={0} max={2000} step={50} suffix=" ms" onChange={(v) => onChangeDesign({ transitionMs: v })} />
            </>
          )}

          {/* ------------------------------ EFFECTS & MOTION ------------------------------ */}
          {section === 'effects' && (
            <>
              <div>
                <H hint="Complete looks: fonts, text style, colour grade, frame and transition.">Looks</H>
                <LooksSection
                  activeId={design.lookPreset}
                  onApply={(look) =>
                    onChangeDesign({
                      lookPreset: look.id,
                      transition: look.transition,
                      filter: look.filter,
                      highlightEffect: look.highlightEffect as ProjectDesignConfig['highlightEffect'],
                      layout: { ...layout, frameBorder: look.frameBorder as FrameBorderId },
                      typography: { ...typo, arabicFontFamily: look.arabicFont, translationFontFamily: look.translationFont, highlightColor: look.highlightColor, arabicStylePreset: look.textStyle } as Typo,
                    })
                  }
                />
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Toggle label="Light particles" desc="Soft floating light" checked={Boolean(design.particlesEnabled)} onChange={(v) => onChangeDesign({ particlesEnabled: v })} />
                <Toggle label="Cinematic effects" desc="Film-style grading" checked={design.cinematicEffects !== false} onChange={(v) => onChangeDesign({ cinematicEffects: v })} />
              </div>
            </>
          )}

          {/* ------------------------------ VISUALIZER ------------------------------ */}
          {section === 'visualizer' && (
            <>
              <H hint="Show the recitation's progress on screen.">Audio & progress visuals</H>
              <div className="grid grid-cols-2 gap-1.5">
                <button type="button" onClick={() => toggleLegacyElement(ELEMENT_PRESETS[7])} className="rounded-lg border border-white/10 bg-[#101C2C] p-2.5 text-left hover:border-[#D4AF6A]/50">
                  <Activity className="h-4 w-4 text-[#D4AF6A]" />
                  <p className="mt-1 text-[11px] font-semibold text-[#F5F1E8]">Waveform bars</p>
                  <p className="text-[9px] text-[#AAB5C3]">Toggle on / off</p>
                </button>
                <button type="button" onClick={() => toggleLegacyElement(ELEMENT_PRESETS[4])} className="rounded-lg border border-white/10 bg-[#101C2C] p-2.5 text-left hover:border-[#D4AF6A]/50">
                  <Sliders className="h-4 w-4 text-[#D4AF6A]" />
                  <p className="mt-1 text-[11px] font-semibold text-[#F5F1E8]">Progress bar</p>
                  <p className="text-[9px] text-[#AAB5C3]">Toggle on / off</p>
                </button>
                <button type="button" disabled={!onOpenPicker} onClick={() => onOpenPicker?.('timer')} className="col-span-2 rounded-lg border border-[#0D806A]/50 bg-[#0D806A]/15 p-2.5 text-left hover:bg-[#0D806A]/25">
                  <AlarmClock className="h-4 w-4 text-[#6ee7b7]" />
                  <p className="mt-1 text-[11px] font-semibold text-[#F5F1E8]">Timers & counters</p>
                  <p className="text-[9px] text-[#AAB5C3]">Elapsed, countdown, progress ring, Ayah counter</p>
                </button>
              </div>
            </>
          )}

          {/* ------------------------------ BRANDING ------------------------------ */}
          {section === 'branding' && (
            <>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                {branding.logoUrl ? (
                  <img src={branding.logoUrl} alt="Brand logo" className={`h-12 w-12 border border-[#D4AF6A]/50 bg-black/30 ${branding.logoShape === 'square' ? '' : branding.logoShape === 'rounded' ? 'rounded-lg' : branding.logoShape === 'original' ? 'object-contain' : 'rounded-full'} object-cover`} />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[#D4AF6A]/40 text-[10px] text-[#AAB5C3]">Logo</div>
                )}
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D4AF6A]/40 bg-[#07111F] px-3 py-1.5 text-[11px] font-semibold text-[#D4AF6A] hover:border-[#D4AF6A]">
                    {logoBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />} {branding.logoUrl ? 'Replace logo' : 'Upload logo'}
                    <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml,image/gif" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleLogo(f); e.target.value = ''; }} />
                  </label>
                  {branding.logoUrl && (
                    <button type="button" onClick={() => updateBranding({ logoUrl: undefined })} className="rounded-lg border border-rose-400/35 px-2.5 py-1 text-[10px] text-rose-300 hover:bg-rose-950/30">Remove</button>
                  )}
                  <p className="w-full text-[9px] text-[#AAB5C3]">PNG with transparency works best. Large images are resized automatically.</p>
                </div>
              </div>
              {logoError && <p role="alert" className="rounded-lg bg-rose-500/10 p-2 text-[11px] text-rose-200">{logoError}</p>}
              {branding.logoUrl && (
                <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                  <H>Logo</H>
                  <Range label="Size" value={branding.logoScale ?? 1} min={0.3} max={6} step={0.1} suffix="×" onChange={(v) => updateBranding({ logoScale: v })} />
                  <Range label="Opacity" value={branding.logoOpacity ?? 1} min={0.1} max={1} step={0.05} onChange={(v) => updateBranding({ logoOpacity: v })} />
                  <div className="grid grid-cols-4 gap-1">
                    {(['circle', 'rounded', 'square', 'original'] as const).map((sh) => (
                      <Chip key={sh} active={(branding.logoShape ?? 'circle') === sh} onClick={() => updateBranding({ logoShape: sh })}>
                        {sh[0].toUpperCase() + sh.slice(1)}
                      </Chip>
                    ))}
                  </div>
                </div>
              )}
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H>Watermark / channel handle</H>
                <input type="text" maxLength={64} value={branding.watermarkText ?? ''} onChange={(e) => updateBranding({ watermarkText: e.target.value })} placeholder="@YourQuranChannel" className="w-full rounded-lg border border-white/15 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8]" />
                <Range label="Badge opacity" value={branding.watermarkOpacity ?? 1} min={0.1} max={1} step={0.05} onChange={(v) => updateBranding({ watermarkOpacity: v })} />
                <div className="grid grid-cols-3 gap-1">
                  {(
                    [
                      ['top-left', 'Top left'],
                      ['top-center', 'Top centre'],
                      ['top-right', 'Top right'],
                      ['bottom-left', 'Bottom left'],
                      ['bottom-center', 'Bottom centre'],
                      ['bottom-right', 'Bottom right'],
                    ] as const
                  ).map(([pos, label]) => (
                    <Chip key={pos} active={(branding.watermarkPosition ?? 'bottom-center') === pos} onClick={() => updateBranding({ watermarkPosition: pos })}>
                      {label}
                    </Chip>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ------------------------------ AI ------------------------------ */}
          {section === 'ai' && (
            <>
              <H hint="Describe the feeling of your reel. The AI picks fonts, colours, frame, motion and decorations from the real options; nothing touches the Quran text.">AI Design Enhance</H>
              {aiSlot ?? <p className="text-[11px] text-[#AAB5C3]">AI assist is not available here.</p>}
            </>
          )}

          {/* ------------------------------ ADVANCED ------------------------------ */}
          {section === 'advanced' && (
            <>
              <div>
                <H hint="Sets the aspect ratio and safe zone for the platform.">Platform</H>
                <div className="grid grid-cols-2 gap-1.5">
                  {PLATFORM_PRESETS.map((p) => (
                    <button key={p.id} type="button" onClick={() => { onChangeAspectRatio(p.aspect); updateLayout({ safeZoneGuides: p.safe }); }} className={`rounded-lg border p-2 text-left ${aspectRatio === p.aspect ? 'border-[#0D806A]/60 bg-[#0D806A]/10' : 'border-white/10 bg-[#101C2C]'} hover:border-[#D4AF6A]/50`}>
                      <p className="text-[11px] font-semibold text-[#F5F1E8]">{p.label}</p>
                      <p className="text-[9px] text-[#AAB5C3]">{p.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <div>
                  <H>Aspect ratio</H>
                  <div className="grid grid-cols-3 gap-1">
                    {(['9:16', '1:1', '16:9'] as const).map((r) => (
                      <Chip key={r} active={aspectRatio === r} onClick={() => onChangeAspectRatio(r)}>{r}</Chip>
                    ))}
                  </div>
                </div>
                {onChangeResolution && (
                  <div>
                    <H>Export quality</H>
                    <div className="grid grid-cols-2 gap-1">
                      {(['720p', '1080p', '1440p', '2160p'] as const).map((r) => (
                        <Chip key={r} active={resolution === r} onClick={() => onChangeResolution(r)} title={r === '2160p' ? '4K needs the export_4k permission' : undefined}>
                          {r === '1440p' ? '2K' : r === '2160p' ? '4K' : r}
                        </Chip>
                      ))}
                    </div>
                  </div>
                )}
                {onChangeFps && (
                  <div>
                    <H>Frame rate</H>
                    <div className="grid grid-cols-3 gap-1">
                      {([24, 30, 60] as const).map((f) => (
                        <Chip key={f} active={fps === f} onClick={() => onChangeFps(f)}>{f} fps</Chip>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="space-y-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                <H>Timing</H>
                <Range label="Ayah transition length" value={design.transitionMs ?? 450} min={0} max={2000} step={50} suffix=" ms" onChange={(v) => onChangeDesign({ transitionMs: v })} />
                <Range label="Word highlight offset" value={design.highlightOffsetMs ?? 0} min={-600} max={600} step={20} suffix=" ms" onChange={(v) => onChangeDesign({ highlightOffsetMs: v })} />
                <Range label="Background blur" value={layout.backgroundBlur ?? 0} min={0} max={40} onChange={(v) => updateLayout({ backgroundBlur: v })} />
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <Toggle label="Auto-fit long Ayahs" checked={layout.autoFitText !== false} onChange={(v) => updateLayout({ autoFitText: v })} />
                <Toggle label="Safe zone guides" checked={Boolean(layout.safeZoneGuides)} onChange={(v) => updateLayout({ safeZoneGuides: v })} />
              </div>
              <div className="grid gap-1.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeDesign({
                      layout: { ...layout, lockedLayers: allLocked ? [] : ['arabic', 'translation', 'ayahBadge'] } as Layout,
                      elements: (design.elements ?? []).map((e) => ({ ...e, locked: !allLocked })),
                    })
                  }
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101C2C] py-2 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]/50"
                >
                  {allLocked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />} {allLocked ? 'Unlock all layers' : 'Lock all layers'}
                </button>
                <button type="button" onClick={() => onChangeDesign(applyLayoutPreset(design, 'center'))} className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101C2C] py-2 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]/50">
                  <Move className="h-3.5 w-3.5" /> Reset text positions
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(JSON.stringify({ ...design, branding: { ...branding, logoUrl: undefined } })).then(() => {
                      setCopied(true);
                      window.setTimeout(() => setCopied(false), 1500);
                    });
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101C2C] py-2 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]/50"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5" />} {copied ? 'Copied' : 'Copy design settings'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const raw = window.prompt('Paste design settings (JSON) copied from another project:');
                    if (!raw) return;
                    try {
                      const parsed = JSON.parse(raw) as Partial<ProjectDesignConfig>;
                      if (parsed && typeof parsed === 'object') onChangeDesign({ ...parsed, branding: { ...branding, ...(parsed.branding ?? {}), logoUrl: branding.logoUrl } as Branding });
                    } catch {
                      window.alert('That is not valid design JSON.');
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#101C2C] py-2 text-[11px] text-[#F5F1E8] hover:border-[#D4AF6A]/50"
                >
                  <Layers className="h-3.5 w-3.5" /> Paste design settings
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/** Images | Videos switch for the background section; Videos shows our moving backgrounds. */
function BackgroundChoice({
  design,
  templateMedia,
  onSelectPresetBackground,
}: {
  design: ProjectDesignConfig;
  templateMedia?: { video: string | null; still: string };
  onSelectPresetBackground: (url: string | null) => void;
}) {
  const preset = design.presetBackgroundUrl;
  const showsVideo = isVideoUrl(preset) || (!preset && Boolean(templateMedia?.video));
  const [kind, setKind] = useState<BackgroundKind>(showsVideo ? 'video' : 'image');
  return (
    <div className="space-y-2">
      <KindSwitch
        value={kind}
        onChange={(k) => {
          setKind(k);
          // Images: a moving background becomes the template's still picture (or the template default).
          if (k === 'image' && showsVideo) onSelectPresetBackground(templateMedia?.video ? templateMedia.still : null);
          // Videos: a video template goes back to its own video.
          if (k === 'video' && !isVideoUrl(preset) && templateMedia?.video) onSelectPresetBackground(null);
        }}
      />
      {templateMedia?.video && (
        <p className="text-[10.5px] text-[#8A97AA]">This template has a moving background. Choose Images to use its still picture instead.</p>
      )}
      {kind === 'video' && <BackgroundVideoPicker selected={design.presetBackgroundUrl} onPick={onSelectPresetBackground} gridClass="grid grid-cols-3 gap-2" />}
    </div>
  );
}
