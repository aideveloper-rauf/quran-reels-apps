import { useState } from 'react';
import { ARABIC_FONTS } from '@quran-reels/scene';
import {
  Image as ImageIcon,
  Layers,
  Move,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type {
  DesignElementItem,
  MediaAssetItem,
  ProjectDesignConfig,
} from '@quran-reels/shared-types';
import { StudioSelect } from '../studio/StudioSelect.tsx';
import { CURATED_BACKGROUNDS } from './templateVisuals.ts';
import { BACKGROUND_VIDEOS } from './backgroundVideos.ts';
import { BackgroundVideoPicker, KindSwitch, VIDEO_STILLS, type BackgroundKind } from './BackgroundVideoPicker.tsx';
import { isVideoUrl } from './templateDefaults.ts';
import { FRAME_BORDER_OPTIONS } from './frameBorders.ts';

export const ELEMENT_PRESETS: Array<{
  type: DesignElementItem['type'];
  label: string;
  defaultY: number;
  desc: string;
}> = [
  { type: 'bismillah_banner', label: 'Bismillah Calligraphy', defaultY: 14, desc: 'Sacred opening calligraphy header' },
  { type: 'surah_header', label: 'Surah Title Badge', defaultY: 10, desc: 'Surah name & Ayah range pill' },
  { type: 'arch_frame', label: 'Islamic Arch Frame', defaultY: 50, desc: 'Ornamental golden arch border' },
  { type: 'gold_divider', label: 'Golden Divider', defaultY: 58, desc: 'Symmetric Islamic flourish line' },
  { type: 'progress_bar', label: 'Ayah Progress Bar', defaultY: 88, desc: 'Live playback progress indicator' },
  { type: 'reciter_badge', label: 'Reciter Credit', defaultY: 82, desc: 'Verified Qari attribution badge' },
  { type: 'crescent_stars', label: 'Crescent & Stars', defaultY: 16, desc: 'Subtle celestial accent' },
  { type: 'waveform_viz', label: 'Audio Waveform', defaultY: 77, desc: 'Animated recitation bars' },
];

export function DesignLayoutTabPanel({
  design,
  onChangeDesign,
}: {
  design: ProjectDesignConfig;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}) {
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

  const updateLayout = (patch: Partial<typeof layout>) =>
    onChangeDesign({ layout: { ...layout, ...patch } });

  return (
    <section className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 text-xs lg:col-span-6">
      <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <Move className="h-4 w-4 text-[#D4AF6A]" />
            Layout, Frame &amp; Drag-and-Drop Canvas
          </h2>
          <p className="text-[11px] text-[#AAB5C3]">
            Drag Arabic text, Translation, Ayah badge, or Elements directly on the phone preview.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            updateLayout({
              arabicX: 50,
              arabicY: 46,
              translationX: 50,
              translationY: 70,
              ayahBadgeX: 50,
              ayahBadgeY: 20,
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#07111F] px-2.5 py-1 text-[11px] text-[#AAB5C3] hover:text-[#F5F1E8]"
        >
          <RotateCcw className="h-3 w-3" /> Reset Positions
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-[11px] text-[#AAB5C3]">
            Frame Border Style ({FRAME_BORDER_OPTIONS.length} Styles)
          </label>
          <StudioSelect
            value={layout.frameBorder}
            onChange={(v) => updateLayout({ frameBorder: v as typeof layout.frameBorder })}
            options={FRAME_BORDER_OPTIONS}
          />
        </div>

        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#07111F] px-3 py-2">
          <div>
            <p className="font-medium text-[#F5F1E8]">Reels Safe-Zone Guides</p>
            <p className="text-[10px] text-[#AAB5C3]">Show TikTok / IG / Shorts UI margins</p>
          </div>
          <input
            type="checkbox"
            checked={layout.safeZoneGuides}
            onChange={(e) => updateLayout({ safeZoneGuides: e.target.checked })}
            className="h-4 w-4 accent-[#0D806A]"
          />
        </div>

        <div className="rounded-xl border border-white/10 bg-[#07111F] p-3">
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-[#AAB5C3]">Vignette &amp; Dim Overlay</span>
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

        <div className="rounded-xl border border-white/10 bg-[#07111F] p-3">
          <div className="mb-1 flex justify-between text-[11px]">
            <span className="text-[#AAB5C3]">Background Blur</span>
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

      {/* AI Design Assistant & Visual Effects */}
      <div className="rounded-xl border border-[#D4AF6A]/25 bg-gradient-to-r from-[#162235] to-[#0b2421] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#F5F1E8]">
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF6A]" />
              AI Design Assistant
            </p>
            <p className="text-[10px] text-[#AAB5C3]">
              Auto-apply balanced Islamic Reel layouts, gold accents, and glow presets.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onChangeDesign({
                themeColor: 'gold',
                highlightEffect: 'glow',
                animation: 'smooth-fade',
                particlesEnabled: true,
                layout: {
                  ...layout,
                  arabicX: 50,
                  arabicY: 45,
                  translationX: 50,
                  translationY: 72,
                  ayahBadgeX: 50,
                  ayahBadgeY: 18,
                  vignetteIntensity: 48,
                  frameBorder: 'mihrab-dome',
                },
              })
            }
            className="rounded-lg bg-gradient-to-r from-[#D4AF6A] to-[#c29749] px-3 py-1.5 text-[11px] font-bold text-[#07111F] shadow hover:opacity-95"
          >
            Generate with AI
          </button>
        </div>
      </div>

      {/* Effects & Branding */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#07111F] px-3 py-2">
          <div>
            <p className="font-medium text-[#F5F1E8]">Light Particles Overlay</p>
            <p className="text-[10px] text-[#AAB5C3]">Subtle ambient golden dust</p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(design.particlesEnabled)}
            onChange={(e) => onChangeDesign({ particlesEnabled: e.target.checked })}
            className="h-4 w-4 accent-[#0D806A]"
          />
        </div>

        <div className="rounded-xl border border-white/10 bg-[#07111F] px-3 py-2">
          <label className="mb-1 block text-[10px] text-[#AAB5C3]">Channel / Watermark Branding</label>
          <input
            type="text"
            value={design.branding?.watermarkText ?? ''}
            onChange={(e) =>
              onChangeDesign({
                branding: {
                  watermarkText: e.target.value,
                  watermarkPosition: design.branding?.watermarkPosition ?? 'bottom-center',
                  showChannelBadge: Boolean(e.target.value),
                },
              })
            }
            placeholder="@YourQuranChannel"
            className="w-full rounded-lg border border-white/15 bg-[#101C2C] px-2.5 py-1 text-[11px] text-[#F5F1E8]"
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-white/10 bg-[#07111F] p-3 text-[11px]">
        <div>
          <p className="font-semibold text-[#D4AF6A]">Arabic Text</p>
          <p className="font-mono text-[#AAB5C3]">
            X: {Math.round(layout.arabicX)}% · Y: {Math.round(layout.arabicY)}%
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#D4AF6A]">Translation</p>
          <p className="font-mono text-[#AAB5C3]">
            X: {Math.round(layout.translationX)}% · Y: {Math.round(layout.translationY)}%
          </p>
        </div>
        <div>
          <p className="font-semibold text-[#D4AF6A]">Ayah Badge</p>
          <p className="font-mono text-[#AAB5C3]">
            X: {Math.round(layout.ayahBadgeX)}% · Y: {Math.round(layout.ayahBadgeY)}%
          </p>
        </div>
      </div>
    </section>
  );
}

export function DesignElementsTabPanel({
  design,
  onChangeDesign,
}: {
  design: ProjectDesignConfig;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}) {
  const elements = design.elements ?? [];
  const [selectedElId, setSelectedElId] = useState<string | null>(elements[0]?.id ?? null);

  const toggleOrAddElement = (preset: (typeof ELEMENT_PRESETS)[number]) => {
    const existing = elements.find((e) => e.type === preset.type);
    if (existing) {
      const next = elements.map((e) =>
        e.id === existing.id ? { ...e, enabled: !e.enabled } : e,
      );
      onChangeDesign({ elements: next });
      setSelectedElId(existing.id);
    } else {
      const newEl: DesignElementItem = {
        id: `el-${preset.type}`,
        type: preset.type,
        label: preset.label,
        enabled: true,
        xPct: 50,
        yPct: preset.defaultY,
        scale: 1,
        opacity: 0.95,
        color: '#D4AF6A',
      };
      onChangeDesign({ elements: [...elements, newEl] });
      setSelectedElId(newEl.id);
    }
  };

  const activeEl = elements.find((e) => e.id === selectedElId) ?? elements[0] ?? null;

  const updateEl = (id: string, patch: Partial<DesignElementItem>) => {
    onChangeDesign({
      elements: elements.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    });
  };

  return (
    <section className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 text-xs lg:col-span-6">
      <div className="flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <Sparkles className="h-4 w-4 text-[#D4AF6A]" />
            Islamic &amp; Video Elements (Drag &amp; Drop)
          </h2>
          <p className="text-[11px] text-[#AAB5C3]">
            Click any element to add it to the phone preview, then drag it anywhere or customize below.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ELEMENT_PRESETS.map((preset) => {
          const item = elements.find((e) => e.type === preset.type);
          const enabled = Boolean(item?.enabled);
          return (
            <button
              key={preset.type}
              type="button"
              onClick={() => toggleOrAddElement(preset)}
              className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                enabled
                  ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]'
                  : 'border-white/10 bg-[#07111F] text-[#AAB5C3] hover:border-[#D4AF6A]/40 hover:text-[#F5F1E8]'
              }`}
            >
              <div className="mb-1 flex w-full items-center justify-between">
                <Layers className="h-3.5 w-3.5 text-[#D4AF6A]" />
                <Plus className={`h-3.5 w-3.5 ${enabled ? 'rotate-45 text-emerald-300' : 'text-[#AAB5C3]'}`} />
              </div>
              <p className="text-[11px] font-semibold">{preset.label}</p>
              <p className="text-[10px] text-[#AAB5C3]">{preset.desc}</p>
            </button>
          );
        })}
      </div>

      {activeEl && (
        <div className="space-y-2.5 rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] p-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#D4AF6A]">Customize: {activeEl.label}</span>
            <button
              type="button"
              onClick={() =>
                onChangeDesign({ elements: elements.filter((e) => e.id !== activeEl.id) })
              }
              className="inline-flex items-center gap-1 text-[11px] text-rose-300 hover:underline"
            >
              <Trash2 className="h-3 w-3" /> Remove
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                <span>Scale</span>
                <span>{activeEl.scale.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={activeEl.scale}
                onChange={(e) => updateEl(activeEl.id, { scale: Number(e.target.value) })}
                className="w-full accent-[#0D806A]"
              />
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                <span>Opacity</span>
                <span>{Math.round(activeEl.opacity * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={activeEl.opacity}
                onChange={(e) => updateEl(activeEl.id, { opacity: Number(e.target.value) })}
                className="w-full accent-[#0D806A]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Accent Color</label>
              <input
                type="color"
                value={activeEl.color}
                onChange={(e) => updateEl(activeEl.id, { color: e.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

export function DesignBackgroundTabPanel({
  design,
  mediaAssets,
  selectedBackgroundMediaId,
  uploadingMedia,
  onSelectPresetBackground,
  onSelectBackgroundMedia,
  onUploadBackground,
  onChangeDesign,
}: {
  design: ProjectDesignConfig;
  mediaAssets: MediaAssetItem[];
  selectedBackgroundMediaId: string | null;
  uploadingMedia: boolean;
  onSelectPresetBackground: (url: string | null) => void;
  onSelectBackgroundMedia: (id: string | null) => void;
  onUploadBackground: (file: File) => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}) {
  const [cat, setCat] = useState<'All' | 'Masjid' | 'Nature' | 'Night' | 'Luxury' | 'Scenes'>('All');
  const [kind, setKind] = useState<BackgroundKind>(isVideoUrl(design.presetBackgroundUrl) ? 'video' : 'image');
  const pictures: Array<{ id: string; name: string; category: string; imageUrl?: string; gradientCss?: string }> = [
    ...CURATED_BACKGROUNDS,
    ...VIDEO_STILLS.map((v) => ({ ...v, category: 'Scenes' })),
  ];
  const filtered = pictures.filter((b) => cat === 'All' || b.category === cat);
  const uploads = mediaAssets.filter((m) => (kind === 'video' ? m.assetType === 'video' : m.assetType !== 'video'));

  return (
    <section className="space-y-3 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 text-xs lg:col-span-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <ImageIcon className="h-4 w-4 text-[#D4AF6A]" />
            Background Gallery ({pictures.length + BACKGROUND_VIDEOS.length + mediaAssets.length} Available)
          </h2>
          <p className="text-[11px] text-[#AAB5C3]">
            Choose a picture or a moving video background, or upload your own MP4/JPG/PNG background.
          </p>
        </div>
        <KindSwitch value={kind} onChange={setKind} />
        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#D4AF6A] px-3 py-1.5 text-[11px] font-bold text-[#07111F] hover:bg-[#e1be7c]">
          <Upload className="h-3.5 w-3.5" />
          {uploadingMedia ? 'Uploading...' : 'Upload Background'}
          <input
            type="file"
            accept="image/*,video/mp4,video/webm"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadBackground(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {kind === 'video' && (
        <BackgroundVideoPicker
          selected={selectedBackgroundMediaId ? null : design.presetBackgroundUrl}
          onPick={(url) => {
            onSelectBackgroundMedia(null);
            onSelectPresetBackground(url);
          }}
        />
      )}
      {kind === 'image' && (
      <div className="flex flex-wrap gap-1.5">
        {(['All', 'Masjid', 'Nature', 'Night', 'Luxury', 'Scenes'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
              cat === c
                ? 'border border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                : 'border border-white/10 bg-[#07111F] text-[#AAB5C3]'
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      )}

      <div className="grid max-h-[340px] grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
        {kind === 'image' && filtered.map((bg) => {
          const val = bg.imageUrl ?? bg.gradientCss ?? '';
          const active = !selectedBackgroundMediaId && design.presetBackgroundUrl === val;
          return (
            <button
              key={bg.id}
              type="button"
              onClick={() => {
                onSelectBackgroundMedia(null);
                onSelectPresetBackground(val);
              }}
              className={`group relative aspect-[9/14] overflow-hidden rounded-xl border text-left transition ${
                active ? 'border-[#D4AF6A] ring-2 ring-[#D4AF6A]/40' : 'border-white/15 hover:border-[#D4AF6A]/60'
              }`}
            >
              {bg.imageUrl ? (
                <img src={bg.imageUrl} alt={bg.name} className="h-full w-full object-cover" />
              ) : (
                <div className="h-full w-full" style={{ background: bg.gradientCss }} />
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-2">
                <p className="truncate text-[11px] font-semibold text-[#F5F1E8]">{bg.name}</p>
                <p className="text-[9px] text-[#D4AF6A]">{bg.category}</p>
              </div>
            </button>
          );
        })}

        {uploads.map((m) => {
          const active = selectedBackgroundMediaId === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onSelectPresetBackground(null);
                onSelectBackgroundMedia(m.id);
                onChangeDesign({});
              }}
              className={`relative flex aspect-[9/14] flex-col justify-end overflow-hidden rounded-xl border bg-[#07111F] p-2 text-left ${
                active ? 'border-[#0D806A] ring-2 ring-[#0D806A]/40' : 'border-white/15'
              }`}
            >
              <span className="rounded bg-[#0D806A]/30 px-1.5 py-0.5 text-[9px] text-emerald-300">
                Uploaded
              </span>
              <p className="mt-1 truncate text-[11px] font-semibold text-[#F5F1E8]">
                {m.assetType.toUpperCase()} • {m.id.slice(0, 8)}
              </p>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DesignTextStyleTabPanel({
  design,
  onChangeDesign,
}: {
  design: ProjectDesignConfig;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}) {
  const [subTab, setSubTab] = useState<
    'arabic' | 'translation' | 'ayah' | 'typography' | 'effects' | 'animation' | 'advanced'
  >('arabic');
  const [preset, setPreset] = useState<'classic' | 'elegant' | 'modern' | 'glow'>('elegant');
  const [textEffect, setTextEffect] = useState<'none' | 'shadow' | 'glow' | 'outline' | '3d' | 'gradient'>('glow');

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

  const updateTypo = (patch: Partial<typeof typo>) =>
    onChangeDesign({ typography: { ...typo, ...patch } });

  function applyTextPreset(p: 'classic' | 'elegant' | 'modern' | 'glow') {
    setPreset(p);
    if (p === 'classic') {
      updateTypo({ arabicFontFamily: 'Amiri', arabicColor: '#F5F1E8', highlightColor: '#D4AF6A', arabicShadow: true });
      onChangeDesign({ highlightEffect: 'underline', quranTextStyle: 'classic-naskh' });
    } else if (p === 'elegant') {
      updateTypo({ arabicFontFamily: 'Aref Ruqaa', arabicColor: '#FFFFFF', highlightColor: '#FFD700', arabicShadow: true });
      onChangeDesign({ highlightEffect: 'glow', quranTextStyle: 'uthmani-standard' });
    } else if (p === 'modern') {
      updateTypo({ arabicFontFamily: 'Noto Naskh Arabic', arabicColor: '#F5F1E8', highlightColor: '#14B8A6', arabicShadow: false });
      onChangeDesign({ highlightEffect: 'fill', quranTextStyle: 'uthmani-bold' });
    } else {
      updateTypo({ arabicFontFamily: 'Scheherazade New', arabicColor: '#FFFFFF', highlightColor: '#D4AF6A', arabicShadow: true });
      onChangeDesign({ highlightEffect: 'glow', quranTextStyle: 'uthmani-bold' });
    }
  }

  return (
    <section className="space-y-2.5 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 text-xs lg:col-span-6">
      {/* Header + Preset */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4AF6A]/20 pb-2">
        <div>
          <h2 className="flex items-center gap-1.5 text-sm font-bold text-[#F5F1E8]">
            <Type className="h-4 w-4 text-[#D4AF6A]" />
            Arabic &amp; Translation Text Style Studio
          </h2>
          <p className="text-[10px] text-[#AAB5C3]">
            Customize Arabic calligraphy, translation, ayah number style, and text effects.
          </p>
        </div>
        <StudioSelect
          compact
          className="w-40"
          value={preset}
          onChange={(v) => applyTextPreset(v as typeof preset)}
          options={[
            { value: 'elegant', label: 'Preset: Elegant Quran' },
            { value: 'classic', label: 'Preset: Classic Mushaf' },
            { value: 'modern', label: 'Preset: Modern Clean' },
            { value: 'glow', label: 'Preset: Luminous Glow' },
          ]}
        />
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1">
        {(
          [
            ['arabic', 'Arabic Text'],
            ['translation', 'Translation'],
            ['ayah', 'Ayah Number'],
            ['typography', 'Typography'],
            ['effects', 'Effects'],
            ['animation', 'Animation'],
            ['advanced', 'Advanced'],
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`rounded-lg border px-2.5 py-1 text-[10px] font-semibold transition ${
              subTab === id
                ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                : 'border-white/10 bg-[#07111F] text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {(subTab === 'arabic' || subTab === 'typography') && (
        <div className="space-y-2.5">
          {/* Font & Calligraphy 6-Card Selector */}
          <div className="rounded-xl border border-white/10 bg-[#07111F]/70 p-2.5">
            <p className="mb-1.5 text-[11px] font-semibold text-[#F5F1E8]">Font &amp; Calligraphy</p>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {ARABIC_FONTS.map((f) => [f.family, f.label.replace(/ \(.*\)$/, '')] as const).map(([font, shortLabel]) => {
                const active = typo.arabicFontFamily === font;
                return (
                  <button
                    key={font}
                    type="button"
                    onClick={() => updateTypo({ arabicFontFamily: font })}
                    className={`rounded-lg border p-1.5 text-center transition ${
                      active
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-white/10 bg-[#101C2C] text-[#AAB5C3] hover:border-[#D4AF6A]/45'
                    }`}
                  >
                    <p dir="rtl" style={{ fontFamily: `'${font}', serif` }} className="text-sm">
                      القرآن
                    </p>
                    <p className="mt-0.5 truncate text-[9px]">{shortLabel}</p>
                  </button>
                );
              })}
            </div>

            {/* Sliders */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <div className="mb-0.5 flex justify-between text-[10px] text-[#AAB5C3]">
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
                <div className="mb-0.5 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Line Height</span>
                  <span className="font-mono text-[#D4AF6A]">{typo.arabicLineHeight.toFixed(2)}</span>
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
              <div>
                <div className="mb-0.5 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Letter Spacing</span>
                  <span className="font-mono text-[#D4AF6A]">{typo.arabicLetterSpacing}px</span>
                </div>
                <input
                  type="range"
                  min={-2}
                  max={6}
                  value={typo.arabicLetterSpacing}
                  onChange={(e) => updateTypo({ arabicLetterSpacing: Number(e.target.value) })}
                  className="w-full accent-[#0D806A]"
                />
              </div>
              <div>
                <div className="mb-0.5 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Outline</span>
                  <span className="font-mono text-[#D4AF6A]">{typo.arabicStrokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={3}
                  step={0.5}
                  value={typo.arabicStrokeWidth}
                  onChange={(e) => updateTypo({ arabicStrokeWidth: Number(e.target.value) })}
                  className="w-full accent-[#0D806A]"
                />
              </div>
            </div>
          </div>

          {/* Colors & Quick Style */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <div className="rounded-lg border border-white/10 bg-[#07111F] p-2">
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Text Color</label>
              <input
                type="color"
                value={typo.arabicColor}
                onChange={(e) => updateTypo({ arabicColor: e.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
            <div className="rounded-lg border border-white/10 bg-[#07111F] p-2">
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Highlight (Sync)</label>
              <input
                type="color"
                value={typo.highlightColor || '#D4AF6A'}
                onChange={(e) => updateTypo({ highlightColor: e.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
            <div className="rounded-lg border border-white/10 bg-[#07111F] p-2">
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Script Weight</label>
              <button
                type="button"
                onClick={() =>
                  onChangeDesign({
                    quranTextStyle:
                      design.quranTextStyle === 'uthmani-bold' ? 'uthmani-standard' : 'uthmani-bold',
                  })
                }
                className={`w-full rounded py-1 text-[10px] font-bold ${
                  design.quranTextStyle === 'uthmani-bold'
                    ? 'bg-[#0D806A] text-[#F5F1E8]'
                    : 'bg-[#101C2C] text-[#AAB5C3]'
                }`}
              >
                {design.quranTextStyle === 'uthmani-bold' ? 'Bold Active' : 'Bold Off'}
              </button>
            </div>
            <div className="rounded-lg border border-white/10 bg-[#07111F] p-2">
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Shadow &amp; Glow</label>
              <button
                type="button"
                onClick={() => updateTypo({ arabicShadow: !typo.arabicShadow })}
                className={`w-full rounded py-1 text-[10px] font-semibold ${
                  typo.arabicShadow ? 'bg-[#0D806A] text-[#F5F1E8]' : 'bg-[#101C2C] text-[#AAB5C3]'
                }`}
              >
                {typo.arabicShadow ? 'Shadow On' : 'Shadow Off'}
              </button>
            </div>
          </div>
        </div>
      )}

      {subTab === 'translation' && (
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#07111F]/70 p-3">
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
                <span>Translation Size</span>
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
              <label className="mb-1 block text-[10px] text-[#AAB5C3]">Translation Color</label>
              <input
                type="color"
                value={typo.translationColor}
                onChange={(e) => updateTypo({ translationColor: e.target.value })}
                className="h-7 w-full cursor-pointer rounded border border-white/15 bg-transparent"
              />
            </div>
          </div>
        </div>
      )}

      {subTab === 'ayah' && (
        <div className="rounded-xl border border-white/10 bg-[#07111F]/70 p-3">
          <label className="flex items-center justify-between">
            <span>Show Ayah Number Diamond Badge</span>
            <input
              type="checkbox"
              checked={design.showAyahNumber}
              onChange={(e) => onChangeDesign({ showAyahNumber: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
        </div>
      )}

      {(subTab === 'effects' || subTab === 'animation' || subTab === 'advanced') && (
        <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-[#07111F]/70 p-3">
          <div>
            <p className="mb-1.5 text-[10px] font-semibold text-[#AAB5C3]">Quick Text Presets</p>
            <div className="grid grid-cols-2 gap-1">
              {(['classic', 'elegant', 'modern', 'glow'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyTextPreset(p)}
                  className={`rounded-lg border py-1.5 text-[10px] capitalize ${
                    preset === p
                      ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                      : 'border-white/10 bg-[#101C2C] text-[#AAB5C3]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-[10px] font-semibold text-[#AAB5C3]">Text Effects</p>
            <div className="grid grid-cols-3 gap-1">
              {(['none', 'shadow', 'glow', 'outline', '3d', 'gradient'] as const).map((eff) => (
                <button
                  key={eff}
                  type="button"
                  onClick={() => {
                    setTextEffect(eff);
                    updateTypo({
                      arabicShadow: eff !== 'none',
                      arabicStrokeWidth: eff === 'outline' ? 1.5 : 0,
                    });
                    if (eff === 'glow') onChangeDesign({ highlightEffect: 'glow' });
                  }}
                  className={`rounded-lg border py-1.5 text-[10px] capitalize ${
                    textEffect === eff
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
    </section>
  );
}
