import { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  Check,
  Image as ImageIcon,
  Layers,
  LayoutTemplate,
  Move,
  Palette,
  RotateCcw,
  Sliders,
  Sparkles,
  Type,
  Wand2,
} from 'lucide-react';
import type {
  DesignElementItem,
  ProjectDesignConfig,
} from '@quran-reels/shared-types';
import { StudioSelect } from '../studio/StudioSelect.tsx';
import { CURATED_BACKGROUNDS } from './templateVisuals.ts';
import { ELEMENT_PRESETS } from './DesignTabPanels.tsx';
import { FRAME_BORDER_OPTIONS, type FrameBorderId } from './frameBorders.ts';

export type DesignConfigSection =
  | 'layout'
  | 'quran_text'
  | 'translation'
  | 'typography'
  | 'colors'
  | 'background'
  | 'elements'
  | 'effects'
  | 'visualizer'
  | 'branding'
  | 'ai'
  | 'advanced';

const CONFIG_SECTIONS: Array<{
  id: DesignConfigSection;
  label: string;
  Icon: typeof Move;
}> = [
  { id: 'layout', label: 'Layout & Canvas', Icon: LayoutTemplate },
  { id: 'quran_text', label: 'Quran Text', Icon: Type },
  { id: 'translation', label: 'Translation', Icon: Layers },
  { id: 'typography', label: 'Typography', Icon: Type },
  { id: 'colors', label: 'Colors & Theme', Icon: Palette },
  { id: 'background', label: 'Background', Icon: ImageIcon },
  { id: 'elements', label: 'Visual Elements', Icon: Sparkles },
  { id: 'effects', label: 'Effects & Motion', Icon: Wand2 },
  { id: 'visualizer', label: 'Audio Visualizer', Icon: Activity },
  { id: 'branding', label: 'Branding & Watermark', Icon: Award },
  { id: 'ai', label: 'AI Enhance', Icon: Sparkles },
  { id: 'advanced', label: 'Advanced', Icon: Sliders },
];

const QUICK_FRAME_CARDS: Array<{ id: FrameBorderId; label: string; previewClass: string }> = [
  { id: 'classic-frame', label: 'Classic', previewClass: 'border-2 border-double border-[#D4AF6A]/70 rounded-md' },
  { id: 'gold-thin', label: 'Gold', previewClass: 'border border-[#D4AF6A] rounded-lg' },
  { id: 'islamic-arch', label: 'Islamic', previewClass: 'border border-[#D4AF6A]/80 rounded-t-full' },
  { id: 'modern-minimal', label: 'Modern', previewClass: 'border border-white/30 rounded-lg' },
  { id: 'glass-bezel', label: 'Glass', previewClass: 'border-2 border-white/35 bg-white/5 rounded-xl' },
  { id: 'ornate-corner', label: 'Ornate', previewClass: 'border-2 border-[#D4AF6A]/80 ring-1 ring-inset ring-[#D4AF6A]/40 rounded-lg' },
];

const QUICK_BORDER_CARDS: Array<{ id: FrameBorderId; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'gold-thin', label: 'Thin' },
  { id: 'glass-bezel', label: 'Rounded' },
  { id: 'arabesque-gold', label: 'Arabesque' },
  { id: 'mihrab-dome', label: 'Islamic' },
  { id: 'emerald-glow', label: 'Glow' },
];

const THEME_SWATCHES: Array<{ id: ProjectDesignConfig['themeColor']; label: string; hex: string }> = [
  { id: 'gold', label: 'Gold', hex: '#D4AF6A' },
  { id: 'emerald', label: 'Emerald', hex: '#0D806A' },
  { id: 'teal', label: 'Teal', hex: '#14B8A6' },
  { id: 'sapphire', label: 'Sapphire', hex: '#3B82F6' },
  { id: 'ruby', label: 'Ruby', hex: '#E11D48' },
  { id: 'amethyst', label: 'Amethyst', hex: '#8B5CF6' },
];

interface DesignStudioPanelProps {
  aspectRatio: '9:16' | '1:1' | '16:9';
  showTranslation: boolean;
  design: ProjectDesignConfig;
  initialSection?: DesignConfigSection;
  onChangeAspectRatio: (ratio: '9:16' | '1:1' | '16:9') => void;
  onChangeShowTranslation: (v: boolean) => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
  onSelectPresetBackground: (url: string | null) => void;
  onResetDesign: () => void;
}

export function DesignStudioPanel({
  aspectRatio,
  showTranslation,
  design,
  initialSection = 'layout',
  onChangeAspectRatio,
  onChangeShowTranslation,
  onChangeDesign,
  onSelectPresetBackground,
  onResetDesign,
}: DesignStudioPanelProps) {
  const [section, setSection] = useState<DesignConfigSection>(initialSection);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);
  const [presetName, setPresetName] = useState('elegant-dark');

  const layout = design.layout ?? {
    arabicX: 50,
    arabicY: 46,
    translationX: 50,
    translationY: 70,
    ayahBadgeX: 50,
    ayahBadgeY: 20,
    safeZoneGuides: false,
    vignetteIntensity: 45,
    backgroundBlur: 0,
    kenBurnsZoom: true,
    frameBorder: 'gold-thin' as const,
  };

  const typo = design.typography ?? {
    arabicFontFamily: 'Amiri' as const,
    arabicFontSize: 28,
    arabicLineHeight: 1.85,
    arabicLetterSpacing: 0,
    arabicColor: '#F5F1E8',
    arabicStrokeWidth: 0,
    arabicShadow: true,
    translationFontSize: 13,
    translationColor: '#D5DCE6',
    highlightColor: '#D4AF6A',
  };

  const updateLayout = (patch: Partial<typeof layout>) =>
    onChangeDesign({ layout: { ...layout, ...patch } });

  const updateTypo = (patch: Partial<typeof typo>) =>
    onChangeDesign({ typography: { ...typo, ...patch } });

  function applyPreset(id: string) {
    setPresetName(id);
    if (id === 'elegant-dark') {
      onChangeDesign({
        themeColor: 'gold',
        highlightEffect: 'glow',
        animation: 'smooth-fade',
        particlesEnabled: true,
        layout: { ...layout, frameBorder: 'mihrab-dome', vignetteIntensity: 50, arabicY: 45 },
      });
    } else if (id === 'emerald-noor') {
      onChangeDesign({
        themeColor: 'emerald',
        highlightEffect: 'fill',
        animation: 'gentle-slide',
        layout: { ...layout, frameBorder: 'emerald-glow', vignetteIntensity: 40, arabicY: 46 },
      });
    } else if (id === 'minimal-light') {
      onChangeDesign({
        themeColor: 'teal',
        highlightEffect: 'underline',
        particlesEnabled: false,
        layout: { ...layout, frameBorder: 'modern-minimal', vignetteIntensity: 25, arabicY: 48 },
      });
    }
  }

  function toggleElement(preset: (typeof ELEMENT_PRESETS)[number]) {
    const existing = (design.elements ?? []).find((el) => el.type === preset.type);
    if (existing) {
      onChangeDesign({
        elements: (design.elements ?? []).map((el) =>
          el.id === existing.id ? { ...el, enabled: !el.enabled } : el,
        ),
      });
    } else {
      const created: DesignElementItem = {
        id: `el-${preset.type}-${Date.now().toString(36)}`,
        type: preset.type,
        label: preset.label,
        enabled: true,
        xPct: 50,
        yPct: preset.defaultY,
        scale: 1,
        opacity: 1,
        color: typo.highlightColor || '#D4AF6A',
      };
      onChangeDesign({ elements: [...(design.elements ?? []), created] });
    }
  }

  return (
    <section
      aria-label="Design Configuration Studio"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 text-xs lg:col-span-6 lg:h-[560px]"
    >
      {/* Top Bar */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <Sparkles className="h-4 w-4 text-[#D4AF6A]" />
            Design Configuration
          </h2>
          <p className="text-[10px] text-[#AAB5C3]">
            Customize layout, text, visuals, and effects for your Quran video.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StudioSelect
            compact
            className="w-40"
            value={presetName}
            onChange={applyPreset}
            options={[
              { value: 'elegant-dark', label: 'Presets: Elegant Dark' },
              { value: 'emerald-noor', label: 'Presets: Emerald Noor' },
              { value: 'minimal-light', label: 'Presets: Minimal Clean' },
            ]}
          />
          <button
            type="button"
            onClick={onResetDesign}
            title="Reset positions & design"
            className="rounded-lg border border-white/15 bg-[#07111F] p-1.5 text-[#AAB5C3] hover:text-[#F5F1E8]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 2-Column Inner Studio: Left 12-Category Rail + Right Controls */}
      <div className="grid min-h-0 flex-1 gap-2.5 sm:grid-cols-12">
        {/* Left Category Rail */}
        <nav
          aria-label="Design configuration sections"
          className="flex flex-row gap-1 overflow-x-auto sm:col-span-4 sm:flex-col sm:overflow-y-auto sm:pr-1"
        >
          {CONFIG_SECTIONS.map(({ id, label, Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-[11px] font-medium transition ${
                  active
                    ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]'
                    : 'border-transparent bg-[#07111F]/65 text-[#AAB5C3] hover:border-[#D4AF6A]/25 hover:text-[#F5F1E8]'
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-[#6ee7b7]' : 'text-[#D4AF6A]'}`} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Section Controls */}
        <div className="min-h-0 overflow-y-auto rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-3 sm:col-span-8">
          {section === 'layout' && (
            <div className="space-y-3">
              <div>
                <p className="text-xs font-bold text-[#F5F1E8]">Layout, Frame &amp; Canvas</p>
                <p className="text-[10px] text-[#AAB5C3]">
                  Set the video layout, safe area, and visual positioning.
                </p>
              </div>

              {/* Frame Style Visual Cards */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#AAB5C3]">Frame Style</p>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {QUICK_FRAME_CARDS.map((card) => {
                    const selected = layout.frameBorder === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => updateLayout({ frameBorder: card.id })}
                        className={`relative flex flex-col items-center gap-1 rounded-lg border p-1.5 transition ${
                          selected
                            ? 'border-[#0D806A] bg-[#0D806A]/20'
                            : 'border-white/10 bg-[#101C2C] hover:border-[#D4AF6A]/40'
                        }`}
                      >
                        <div className={`h-7 w-10 bg-[#07111F] ${card.previewClass}`} />
                        <span className="text-[9px] text-[#F5F1E8]">{card.label}</span>
                        {selected && (
                          <Check className="absolute right-1 top-1 h-2.5 w-2.5 text-[#6ee7b7]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Layout & Position Presets + Safe Zone */}
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div>
                  <p className="mb-1 text-[11px] font-medium text-[#AAB5C3]">Layout &amp; Position</p>
                  <div className="grid grid-cols-4 gap-1">
                    {(
                      [
                        ['Center', 46, 70],
                        ['Top', 32, 58],
                        ['Bottom', 62, 82],
                        ['Custom', layout.arabicY, layout.translationY],
                      ] as const
                    ).map(([lbl, ay, ty]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => updateLayout({ arabicX: 50, arabicY: ay, translationX: 50, translationY: ty })}
                        className="rounded-lg border border-white/15 bg-[#101C2C] py-1.5 text-[10px] font-medium text-[#F5F1E8] hover:border-[#0D806A]"
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border border-white/10 bg-[#101C2C] px-2.5 py-2">
                  <div>
                    <p className="text-[11px] font-medium text-[#F5F1E8]">Safe Zone (Reels)</p>
                    <p className="text-[9px] text-[#AAB5C3]">IG / TikTok / Shorts guides</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={layout.safeZoneGuides}
                    onChange={(e) => updateLayout({ safeZoneGuides: e.target.checked })}
                    className="h-4 w-4 accent-[#0D806A]"
                  />
                </div>
              </div>

              {/* Border & Decoration (22 styles dropdown + visual cards) */}
              <div>
                <p className="mb-1.5 text-[11px] font-medium text-[#AAB5C3]">
                  Border &amp; Decoration ({FRAME_BORDER_OPTIONS.length} Styles)
                </p>
                <div className="mb-2 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                  {QUICK_BORDER_CARDS.map((b) => {
                    const active = layout.frameBorder === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => updateLayout({ frameBorder: b.id })}
                        className={`rounded-lg border py-1.5 text-[10px] font-medium transition ${
                          active
                            ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#6ee7b7]'
                            : 'border-white/10 bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'
                        }`}
                      >
                        {b.label}
                      </button>
                    );
                  })}
                </div>
                <StudioSelect
                  compact
                  value={layout.frameBorder}
                  onChange={(v) => updateLayout({ frameBorder: v as FrameBorderId })}
                  options={FRAME_BORDER_OPTIONS}
                />
              </div>

              {/* Text Readability & Contrast */}
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 bg-[#101C2C] p-2.5 text-[10px]">
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="text-[#F5F1E8]">Text Shadow</span>
                  <input
                    type="checkbox"
                    checked={typo.arabicShadow}
                    onChange={(e) => updateTypo({ arabicShadow: e.target.checked })}
                    className="accent-[#0D806A]"
                  />
                </label>
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="text-[#F5F1E8]">Auto Word Glow</span>
                  <input
                    type="checkbox"
                    checked={design.autoWordHighlight}
                    onChange={(e) => onChangeDesign({ autoWordHighlight: e.target.checked })}
                    className="accent-[#0D806A]"
                  />
                </label>
              </div>
            </div>
          )}

          {section === 'quran_text' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Quran Text Styling</p>
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Uthmani Script Style</label>
                <StudioSelect
                  compact
                  value={design.quranTextStyle}
                  onChange={(v) =>
                    onChangeDesign({ quranTextStyle: v as ProjectDesignConfig['quranTextStyle'] })
                  }
                  options={[
                    { value: 'uthmani-standard', label: 'Uthmani (Standard)' },
                    { value: 'uthmani-bold', label: 'Uthmani Bold' },
                    { value: 'classic-naskh', label: 'Classic Naskh' },
                  ]}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                    <span>Font Size</span>
                    <span className="font-mono text-[#D4AF6A]">{typo.arabicFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={18}
                    max={48}
                    value={typo.arabicFontSize}
                    onChange={(e) => updateTypo({ arabicFontSize: Number(e.target.value) })}
                    className="w-full accent-[#0D806A]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                    <span>Line Height</span>
                    <span className="font-mono text-[#D4AF6A]">{typo.arabicLineHeight}</span>
                  </div>
                  <input
                    type="range"
                    min={1.3}
                    max={2.6}
                    step={0.05}
                    value={typo.arabicLineHeight}
                    onChange={(e) => updateTypo({ arabicLineHeight: Number(e.target.value) })}
                    className="w-full accent-[#0D806A]"
                  />
                </div>
              </div>
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#101C2C] px-3 py-2">
                <span>Show Ayah Number Badge</span>
                <input
                  type="checkbox"
                  checked={design.showAyahNumber}
                  onChange={(e) => onChangeDesign({ showAyahNumber: e.target.checked })}
                  className="accent-[#0D806A]"
                />
              </label>
            </div>
          )}

          {section === 'translation' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Translation Styling</p>
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#101C2C] px-3 py-2">
                <span>Show Translation on Video</span>
                <input
                  type="checkbox"
                  checked={showTranslation}
                  onChange={(e) => onChangeShowTranslation(e.target.checked)}
                  className="accent-[#0D806A]"
                />
              </label>
              <StudioSelect
                compact
                value={design.translationStyle}
                onChange={(v) =>
                  onChangeDesign({ translationStyle: v as ProjectDesignConfig['translationStyle'] })
                }
                options={[
                  { value: 'clean-modern', label: 'Clean Modern Sans' },
                  { value: 'italic-serif', label: 'Classic Italic Serif' },
                  { value: 'minimal-subtle', label: 'Minimal Subtle' },
                ]}
              />
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                    <span>Size</span>
                    <span className="font-mono text-[#D4AF6A]">{typo.translationFontSize}px</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={22}
                    value={typo.translationFontSize}
                    onChange={(e) => updateTypo({ translationFontSize: Number(e.target.value) })}
                    className="w-full accent-[#0D806A]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Color</label>
                  <input
                    type="color"
                    value={typo.translationColor}
                    onChange={(e) => updateTypo({ translationColor: e.target.value })}
                    className="h-7 w-full cursor-pointer rounded border border-white/15 bg-[#101C2C]"
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'typography' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Advanced Arabic Typography</p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {(
                  [
                    'Amiri',
                    'Scheherazade New',
                    'Noto Naskh Arabic',
                    'Lateef',
                    'Aref Ruqaa',
                    'Reem Kufi',
                  ] as const
                ).map((font) => (
                  <button
                    key={font}
                    type="button"
                    onClick={() => updateTypo({ arabicFontFamily: font })}
                    className={`rounded-lg border p-2 text-center transition ${
                      typo.arabicFontFamily === font
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'
                    }`}
                  >
                    <p dir="rtl" style={{ fontFamily: `'${font}', serif` }} className="text-sm">
                      القرآن
                    </p>
                    <p className="mt-0.5 truncate text-[9px]">{font}</p>
                  </button>
                ))}
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[#AAB5C3]">Word Highlight Effect</label>
                <div className="grid grid-cols-5 gap-1">
                  {(['glow', 'fill', 'underline', 'box', 'fade'] as const).map((eff) => (
                    <button
                      key={eff}
                      type="button"
                      onClick={() => onChangeDesign({ highlightEffect: eff })}
                      className={`rounded-lg border py-1.5 text-[10px] capitalize ${
                        design.highlightEffect === eff
                          ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#D4AF6A]'
                          : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'
                      }`}
                    >
                      {eff}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {section === 'colors' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Colors &amp; Theme</p>
              <div className="flex flex-wrap gap-2">
                {THEME_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    onClick={() => {
                      onChangeDesign({ themeColor: sw.id });
                      updateTypo({ highlightColor: sw.hex });
                    }}
                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] ${
                      design.themeColor === sw.id
                        ? 'border-[#F5F1E8] bg-[#101C2C]'
                        : 'border-white/15 bg-[#07111F]'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.hex }} />
                    {sw.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Arabic Text Color</label>
                  <input
                    type="color"
                    value={typo.arabicColor}
                    onChange={(e) => updateTypo({ arabicColor: e.target.value })}
                    className="h-8 w-full cursor-pointer rounded border border-white/15 bg-[#101C2C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[10px] text-[#AAB5C3]">Highlight Color</label>
                  <input
                    type="color"
                    value={typo.highlightColor || '#D4AF6A'}
                    onChange={(e) => updateTypo({ highlightColor: e.target.value })}
                    className="h-8 w-full cursor-pointer rounded border border-white/15 bg-[#101C2C]"
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'background' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Curated Backgrounds</p>
              <div className="grid grid-cols-3 gap-2">
                {CURATED_BACKGROUNDS.slice(0, 9).map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => onSelectPresetBackground(bg.imageUrl ?? bg.gradientCss ?? null)}
                    className="overflow-hidden rounded-lg border border-white/15 bg-[#101C2C] text-left hover:border-[#D4AF6A]"
                  >
                    {bg.imageUrl ? (
                      <img src={bg.imageUrl} alt={bg.name} className="h-12 w-full object-cover" />
                    ) : (
                      <div className="h-12 w-full" style={{ background: bg.gradientCss }} />
                    )}
                    <p className="truncate px-1.5 py-1 text-[9px] text-[#F5F1E8]">{bg.name}</p>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                    <span>Vignette</span>
                    <span className="font-mono text-[#D4AF6A]">{layout.vignetteIntensity}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={90}
                    value={layout.vignetteIntensity}
                    onChange={(e) => updateLayout({ vignetteIntensity: Number(e.target.value) })}
                    className="w-full accent-[#0D806A]"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                    <span>Bg Blur</span>
                    <span className="font-mono text-[#D4AF6A]">{layout.backgroundBlur}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={16}
                    value={layout.backgroundBlur}
                    onChange={(e) => updateLayout({ backgroundBlur: Number(e.target.value) })}
                    className="w-full accent-[#0D806A]"
                  />
                </div>
              </div>
            </div>
          )}

          {section === 'elements' && (
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#F5F1E8]">Visual Elements</p>
              <div className="grid grid-cols-2 gap-1.5">
                {ELEMENT_PRESETS.map((preset) => {
                  const enabled = Boolean(
                    (design.elements ?? []).find((el) => el.type === preset.type)?.enabled,
                  );
                  return (
                    <button
                      key={preset.type}
                      type="button"
                      onClick={() => toggleElement(preset)}
                      className={`rounded-lg border p-2 text-left transition ${
                        enabled
                          ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]'
                          : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'
                      }`}
                    >
                      <p className="text-[11px] font-semibold">{preset.label}</p>
                      <p className="text-[9px] opacity-75">{preset.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {section === 'effects' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Effects &amp; Motion</p>
              <StudioSelect
                compact
                value={design.animation}
                onChange={(v) =>
                  onChangeDesign({ animation: v as ProjectDesignConfig['animation'] })
                }
                options={[
                  { value: 'smooth-fade', label: 'Smooth Fade' },
                  { value: 'gentle-slide', label: 'Gentle Slide' },
                  { value: 'subtle-scale', label: 'Subtle Zoom Scale' },
                  { value: 'none', label: 'None' },
                ]}
              />
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#101C2C] px-3 py-2">
                <span>Light Particles Overlay</span>
                <input
                  type="checkbox"
                  checked={Boolean(design.particlesEnabled)}
                  onChange={(e) => onChangeDesign({ particlesEnabled: e.target.checked })}
                  className="accent-[#0D806A]"
                />
              </label>
              <label className="flex items-center justify-between rounded-lg border border-white/10 bg-[#101C2C] px-3 py-2">
                <span>Cinematic Effects</span>
                <input
                  type="checkbox"
                  checked={design.cinematicEffects}
                  onChange={(e) => onChangeDesign({ cinematicEffects: e.target.checked })}
                  className="accent-[#0D806A]"
                />
              </label>
            </div>
          )}

          {section === 'visualizer' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Audio Visualizer</p>
              <button
                type="button"
                onClick={() => toggleElement(ELEMENT_PRESETS[7])}
                className="w-full rounded-xl border border-[#0D806A]/50 bg-[#0D806A]/20 py-2.5 text-xs font-semibold text-[#6ee7b7]"
              >
                Toggle Audio Waveform Visualizer on Canvas
              </button>
            </div>
          )}

          {section === 'branding' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Branding &amp; Logo Upload</p>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#101C2C] p-2.5">
                {design.branding?.logoUrl ? (
                  <img
                    src={design.branding.logoUrl}
                    alt="Brand logo"
                    className="h-10 w-10 rounded-full border border-[#D4AF6A]/50 object-cover"
                  />
                ) : (
                  <div className="flex h-10 w-10 items-center justify-center rounded-full border border-dashed border-[#D4AF6A]/40 text-[10px] text-[#AAB5C3]">
                    Logo
                  </div>
                )}
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <label className="cursor-pointer rounded-lg border border-[#D4AF6A]/40 bg-[#07111F] px-3 py-1.5 text-[11px] font-semibold text-[#D4AF6A] hover:border-[#D4AF6A]">
                    Upload Brand Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            onChangeDesign({
                              branding: {
                                watermarkText: design.branding?.watermarkText ?? '',
                                logoUrl: reader.result,
                                watermarkPosition: design.branding?.watermarkPosition ?? 'bottom-center',
                                showChannelBadge: true,
                              },
                            });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {design.branding?.logoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        onChangeDesign({
                          branding: {
                            watermarkText: design.branding?.watermarkText ?? '',
                            logoUrl: undefined,
                            watermarkPosition: design.branding?.watermarkPosition ?? 'bottom-center',
                            showChannelBadge: Boolean(design.branding?.watermarkText),
                          },
                        })
                      }
                      className="rounded-lg border border-rose-400/35 px-2.5 py-1 text-[10px] text-rose-300 hover:bg-rose-950/30"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <input
                type="text"
                value={design.branding?.watermarkText ?? ''}
                onChange={(e) =>
                  onChangeDesign({
                    branding: {
                      watermarkText: e.target.value,
                      logoUrl: design.branding?.logoUrl,
                      watermarkPosition: design.branding?.watermarkPosition ?? 'bottom-center',
                      showChannelBadge: Boolean(e.target.value || design.branding?.logoUrl),
                    },
                  })
                }
                placeholder="@YourQuranChannel"
                className="w-full rounded-xl border border-white/15 bg-[#101C2C] px-3 py-2 text-xs text-[#F5F1E8]"
              />
              <StudioSelect
                compact
                value={design.branding?.watermarkPosition ?? 'bottom-center'}
                onChange={(v) =>
                  onChangeDesign({
                    branding: {
                      watermarkText: design.branding?.watermarkText ?? '',
                      logoUrl: design.branding?.logoUrl,
                      watermarkPosition: v as NonNullable<ProjectDesignConfig['branding']>['watermarkPosition'],
                      showChannelBadge: Boolean(design.branding?.watermarkText || design.branding?.logoUrl),
                    },
                  })
                }
                options={[
                  { value: 'bottom-center', label: 'Bottom Center' },
                  { value: 'bottom-left', label: 'Bottom Left' },
                  { value: 'bottom-right', label: 'Bottom Right' },
                  { value: 'top-left', label: 'Top Left' },
                  { value: 'top-right', label: 'Top Right' },
                ]}
              />
            </div>
          )}

          {section === 'ai' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">AI Design Enhance</p>
              <button
                type="button"
                onClick={() => applyPreset('elegant-dark')}
                className="w-full rounded-xl bg-gradient-to-r from-[#D4AF6A] to-[#c29749] py-2.5 text-xs font-bold text-[#07111F]"
              >
                Apply AI Luxury Gold &amp; Mihrab Preset
              </button>
            </div>
          )}

          {section === 'advanced' && (
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#F5F1E8]">Aspect Ratio &amp; Advanced</p>
              <div className="grid grid-cols-3 gap-1.5">
                {(['9:16', '1:1', '16:9'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onChangeAspectRatio(r)}
                    className={`rounded-lg border py-2 text-xs font-semibold ${
                      aspectRatio === r
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
