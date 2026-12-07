import { useMemo, useRef, useState } from 'react';
import type { LookPreset } from '@quran-reels/scene';
import {
  EffectsSection,
  ElementLibrarySection,
  LooksSection,
  TextPresetsSection,
  TransitionsSection,
  type TextPreset,
} from '../scene/CreativeAssetSections.tsx';
import {
  Activity,
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Film,
  Frame,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Loader2,
  Mic,
  Minus,
  Moon,
  Music,
  Search,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import type { DesignElementItem, MediaAssetItem, ProjectDesignConfig, TemplateItem } from '@quran-reels/shared-types';
import { ELEMENT_PRESETS } from '../studio-design/DesignTabPanels.tsx';
import { getTemplatePreviewImage } from '../studio-design/templateVisuals.ts';

export type EditorLeftTab = 'media' | 'elements' | 'templates' | 'transitions' | 'effects';

interface EditorLeftAssetsPanelProps {
  activeTab: EditorLeftTab;
  onChangeTab: (tab: EditorLeftTab) => void;
  mediaAssets: MediaAssetItem[];
  mediaPreviewUrls?: Record<string, string>;
  templates: TemplateItem[];
  selectedTemplateId: string | null;
  selectedBackgroundMediaId: string | null;
  elements?: DesignElementItem[];
  design?: ProjectDesignConfig;
  onChangeDesign?: (patch: Partial<ProjectDesignConfig>) => void;
  onSelectTemplate: (tpl: TemplateItem) => void;
  onSelectBackgroundMedia: (mediaId: string | null, asset?: MediaAssetItem) => void;
  onUploadMedia: (file: File) => void;
  uploadingMedia: boolean;
  onSelectElementTrack: (trackType: string) => void;
  onToggleDesignElement?: (preset: (typeof ELEMENT_PRESETS)[number]) => void;
  mediaFilter?: 'all' | 'video' | 'image' | 'audio';
  onChangeMediaFilter?: (filter: 'all' | 'video' | 'image' | 'audio') => void;
  onAddLibraryElement?: (assetKey: string, label: string) => void;
  onAddTextPreset?: (preset: TextPreset) => void;
  onApplyLook?: (look: LookPreset) => void;
  previewImage?: string | null;
  accent?: string;
}

export function EditorLeftAssetsPanel({
  activeTab,
  onChangeTab,
  mediaAssets,
  mediaPreviewUrls = {},
  templates,
  selectedTemplateId,
  selectedBackgroundMediaId,
  elements = [],
  design,
  onChangeDesign,
  onSelectTemplate,
  onSelectBackgroundMedia,
  onUploadMedia,
  uploadingMedia,
  onSelectElementTrack,
  onToggleDesignElement,
  mediaFilter: controlledMediaFilter,
  onChangeMediaFilter,
  onAddLibraryElement,
  onAddTextPreset,
  onApplyLook,
  previewImage,
  accent = '#D4AF6A',
}: EditorLeftAssetsPanelProps) {
  const [search, setSearch] = useState('');
  const [internalMediaFilter, setInternalMediaFilter] = useState<'all' | 'video' | 'image' | 'audio'>('all');
  const mediaFilter = controlledMediaFilter ?? internalMediaFilter;
  const setMediaFilter = (f: 'all' | 'video' | 'image' | 'audio') => {
    setInternalMediaFilter(f);
    onChangeMediaFilter?.(f);
  };
  const fileRef = useRef<HTMLInputElement | null>(null);

  const filteredMedia = useMemo(() => {
    return mediaAssets.filter((m) => {
      if (mediaFilter !== 'all' && m.assetType !== mediaFilter) return false;
      if (search.trim()) {
        return m.mimeType.toLowerCase().includes(search.toLowerCase());
      }
      return true;
    });
  }, [mediaAssets, mediaFilter, search]);

  return (
    <aside
      aria-label="Editor Assets"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 lg:h-full lg:min-h-0 lg:overflow-y-auto lg:pt-0"
    >
      {/* Top 5 Tabs */}
      <div className="mb-2.5 grid grid-cols-5 gap-0.5 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-1 lg:sticky lg:top-0 lg:z-10 lg:mt-3 lg:shadow-[0_-12px_0_#101C2C]">
        {(
          [
            ['media', 'Media', Film],
            ['elements', 'Elements', Layers],
            ['templates', 'Templates', LayoutGrid],
            ['transitions', 'Trans.', Sparkles],
            ['effects', 'Effects', Sparkles],
          ] as const
        ).map(([id, label, Icon]) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTab(id)}
              className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition ${
                active
                  ? 'bg-[#0D806A] text-[#F5F1E8]'
                  : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
              }`}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === 'media' && (
        <>
          <div className="mb-2 flex items-center gap-1.5">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-[#AAB5C3]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search media..."
                className="w-full rounded-lg border border-[#D4AF6A]/20 bg-[#07111F] py-1.5 pl-7 pr-2 text-[11px] text-[#F5F1E8] placeholder-[#AAB5C3]/50 focus:border-[#D4AF6A] focus:outline-none"
              />
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/mp4,audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadMedia(f);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={uploadingMedia}
              onClick={() => fileRef.current?.click()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0D806A] bg-[#0D806A]/25 px-2.5 py-1.5 text-[11px] font-semibold text-[#F5F1E8] hover:bg-[#0D806A]/40 disabled:opacity-50"
            >
              {uploadingMedia ? <Loader2 className="h-3 w-3 animate-spin" /> : <Upload className="h-3 w-3" />}
              Upload
            </button>
          </div>

          <div className="mb-2.5 flex flex-wrap gap-1">
            {(['all', 'video', 'image', 'audio'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setMediaFilter(f)}
                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium capitalize ${
                  mediaFilter === f
                    ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#D4AF6A]'
                    : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="grid flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-1">
            {filteredMedia.length === 0 ? (
              <div className="col-span-2 flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4AF6A]/20 p-4 text-center text-[11px] text-[#AAB5C3]">
                <ImageIcon className="mb-1 h-5 w-5 text-[#D4AF6A]/60" />
                No uploaded media yet. Click Upload to add background images, videos, or audio.
              </div>
            ) : (
              filteredMedia.map((m) => {
                const selected = selectedBackgroundMediaId === m.id;
                const previewUrl = mediaPreviewUrls[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectBackgroundMedia(selected ? null : m.id, m)}
                    className={`relative flex h-[96px] w-full flex-col justify-between overflow-hidden rounded-xl border p-2 text-left transition ${
                      selected
                        ? 'border-[#D4AF6A] ring-1 ring-[#D4AF6A]'
                        : 'border-[#D4AF6A]/20 bg-[#07111F] hover:border-[#D4AF6A]/50'
                    }`}
                  >
                    {previewUrl && m.assetType === 'video' && (
                      <video
                        src={previewUrl}
                        preload="metadata"
                        muted
                        playsInline
                        className="absolute inset-0 h-full w-full object-cover opacity-75"
                      />
                    )}
                    {previewUrl && m.assetType === 'image' && (
                      <img
                        src={previewUrl}
                        alt={m.mimeType}
                        className="absolute inset-0 h-full w-full object-cover opacity-80"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#07111F]/90 via-[#07111F]/25 to-transparent" />
                    <div className="relative z-10 flex items-center justify-between">
                      {m.assetType === 'video' ? (
                        <Film className="h-3.5 w-3.5 text-[#D4AF6A]" />
                      ) : m.assetType === 'audio' ? (
                        <Music className="h-3.5 w-3.5 text-[#D4AF6A]" />
                      ) : (
                        <ImageIcon className="h-3.5 w-3.5 text-[#D4AF6A]" />
                      )}
                      {selected && <CheckCircle2 className="h-3.5 w-3.5 text-[#0D806A]" />}
                    </div>
                    <div className="relative z-10">
                      <p className="truncate text-[10px] font-semibold text-[#F5F1E8]">
                        {m.assetType.toUpperCase()} • {(m.sizeBytes / 1024).toFixed(0)} KB
                      </p>
                      <p className="truncate text-[9px] text-[#D4AF6A]">
                        {selected ? 'Active in Composition' : 'Click to Apply'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </>
      )}

      {activeTab === 'templates' && (
        <div className="grid flex-1 auto-rows-max grid-cols-2 gap-2 overflow-y-auto pr-1">
          {templates.map((tpl) => {
            const active = tpl.id === selectedTemplateId;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl)}
                className={`relative flex h-[142px] w-full flex-col justify-end overflow-hidden rounded-xl border p-2 text-left ${
                  active ? 'border-[#D4AF6A] ring-1 ring-[#D4AF6A]' : 'border-[#D4AF6A]/20'
                }`}
              >
                <img
                  src={getTemplatePreviewImage(tpl.id, tpl.category)}
                  alt={tpl.name}
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#07111F] via-transparent to-transparent" />
                <div className="relative z-10 flex items-center justify-between gap-1">
                  <span className="truncate text-[10px] font-semibold text-[#F5F1E8]">{tpl.name}</span>
                  {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0D806A]" />}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {activeTab === 'elements' && (onAddLibraryElement || onAddTextPreset) && (
        <div className="space-y-1 border-b border-[#D4AF6A]/15 pb-3">
          {onAddTextPreset && <TextPresetsSection onAdd={onAddTextPreset} />}
          {onAddLibraryElement && <ElementLibrarySection accent={accent} onAdd={onAddLibraryElement} />}
          <p className="pt-2 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Quran Reel Elements</p>
        </div>
      )}
      {activeTab === 'elements' && (
        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {ELEMENT_PRESETS.map((preset) => {
            const active = elements.some((e) => e.type === preset.type && e.enabled);
            const Icon =
              preset.type === 'bismillah_banner'
                ? BookOpen
                : preset.type === 'surah_header'
                  ? Award
                  : preset.type === 'arch_frame'
                    ? Frame
                    : preset.type === 'gold_divider'
                      ? Minus
                      : preset.type === 'progress_bar'
                        ? Activity
                        : preset.type === 'reciter_badge'
                          ? Mic
                          : preset.type === 'crescent_stars'
                            ? Moon
                            : BarChart3;
            return (
              <button
                key={preset.type}
                type="button"
                onClick={() => {
                  onToggleDesignElement?.(preset);
                  onSelectElementTrack('decorative_elements');
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  active
                    ? 'border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]'
                    : 'border-[#D4AF6A]/20 bg-[#07111F]/80 text-[#F5F1E8] hover:border-[#D4AF6A]/50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C]">
                    <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
                  </div>
                  <div>
                    <p className="font-medium">{preset.label}</p>
                    <p className="text-[10px] text-[#AAB5C3]">{preset.desc}</p>
                  </div>
                </div>
                {active && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0D806A]" />}
              </button>
            );
          })}
          <div className="pt-2">
            <p className="mb-1 text-[10px] font-semibold uppercase text-[#AAB5C3]">Quick Select Track</p>
            {(
              [
                ['arabic_text', 'Arabic Quran Text', Type],
                ['translation_text', 'Translation Text', Type],
                ['ayah_numbers', 'Ayah Number Badge', Sparkles],
                ['word_highlight_sync', 'Word Highlight Sync', Sparkles],
              ] as const
            ).map(([trackType, label, Icon]) => (
              <button
                key={trackType}
                type="button"
                onClick={() => onSelectElementTrack(trackType)}
                className="mb-1 flex w-full items-center gap-2 rounded-lg border border-white/10 bg-[#07111F]/60 px-2.5 py-1.5 text-left text-[11px] text-[#AAB5C3] hover:text-[#F5F1E8]"
              >
                <Icon className="h-3 w-3 text-[#D4AF6A]" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'transitions' && design && onChangeDesign && (
        <div className="flex-1 overflow-y-auto pr-1">
          <TransitionsSection design={design} onChange={onChangeDesign} />
        </div>
      )}

      {activeTab === 'effects' && design && onChangeDesign && (
        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
          {onApplyLook && <LooksSection activeId={design.lookPreset} onApply={onApplyLook} />}
          <EffectsSection design={design} previewImage={previewImage} onChange={onChangeDesign} />
        </div>
      )}
    </aside>
  );
}
