import { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Crown,
  Image as ImageIcon,
  Loader2,
  Play,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import type { MediaAssetItem, TemplateItem } from '@quran-reels/shared-types';
import { formatTemplateCategory } from './templateVisuals.ts';
import { templateImage } from './templateDefaults.ts';

interface TemplateLibraryPanelProps {
  mode: 'templates' | 'background';
  templates: TemplateItem[];
  selectedTemplateId: string | null;
  onSelectTemplate: (tpl: TemplateItem) => void;
  mediaAssets: MediaAssetItem[];
  selectedBackgroundMediaId: string | null;
  onSelectBackgroundMedia: (mediaId: string | null) => void;
  onUploadBackground: (file: File) => void;
  onDeleteMedia: (mediaId: string) => void;
  uploadingMedia: boolean;
  uploadError: string | null;
  searchQuery: string;
}

const TEMPLATE_GRADIENTS: Record<string, string> = {
  classic: 'from-[#0d1f35] via-[#122b44] to-[#07111F]',
  modern: 'from-[#0b272a] via-[#0d3b3e] to-[#07111F]',
  nature: 'from-[#10261e] via-[#133a2e] to-[#07111F]',
  masjid: 'from-[#1f1912] via-[#2c2317] to-[#07111F]',
  minimal: 'from-[#101C2C] via-[#152438] to-[#07111F]',
};

export function TemplateLibraryPanel({
  mode,
  templates,
  selectedTemplateId,
  onSelectTemplate,
  mediaAssets,
  selectedBackgroundMediaId,
  onSelectBackgroundMedia,
  onUploadBackground,
  onDeleteMedia,
  uploadingMedia,
  uploadError,
  searchQuery,
}: TemplateLibraryPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState('All');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const categories = useMemo(() => {
    const cats = Array.from(new Set(templates.map((t) => t.category))).sort();
    return ['All', ...cats];
  }, [templates]);

  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const catOk =
        categoryFilter === 'All' || t.category.toLowerCase() === categoryFilter.toLowerCase();
      const q = searchQuery.trim().toLowerCase();
      const qOk =
        !q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q);
      return catOk && qOk;
    });
  }, [categoryFilter, searchQuery, templates]);

  if (mode === 'background') {
    return (
      <section
        aria-label="Background Library"
        className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[560px]"
      >
        <div className="mb-3 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
          <h2 className="flex items-center gap-2 text-xs font-bold text-[#F5F1E8]">
            <ImageIcon className="h-4 w-4 text-[#D4AF6A]" />
            Background Library
          </h2>
          <button
            type="button"
            onClick={() => onSelectBackgroundMedia(null)}
            className="text-[11px] font-medium text-[#D4AF6A] hover:underline"
          >
            Use Template Default
          </button>
        </div>

        {/* Upload Zone */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,video/mp4"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onUploadBackground(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploadingMedia}
          onClick={() => fileInputRef.current?.click()}
          className="mb-3 flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#D4AF6A]/40 bg-[#07111F]/70 p-3 text-center transition hover:border-[#D4AF6A] disabled:opacity-50"
        >
          {uploadingMedia ? (
            <Loader2 className="h-5 w-5 animate-spin text-[#D4AF6A]" />
          ) : (
            <UploadCloud className="h-5 w-5 text-[#D4AF6A]" />
          )}
          <span className="text-xs font-semibold text-[#F5F1E8]">
            {uploadingMedia ? 'Uploading Background...' : 'Upload Background Image / Video'}
          </span>
          <span className="text-[10px] text-[#AAB5C3]">JPG, PNG, WEBP, or MP4</span>
        </button>

        {uploadError && (
          <p className="mb-2 rounded-lg border border-rose-500/35 bg-rose-950/30 p-2 text-[11px] text-rose-200">
            {uploadError}
          </p>
        )}

        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          <button
            type="button"
            onClick={() => onSelectBackgroundMedia(null)}
            className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-xs ${
              selectedBackgroundMediaId === null
                ? 'border-[#0D806A] bg-[#0D806A]/15 text-[#F5F1E8]'
                : 'border-[#D4AF6A]/15 bg-[#07111F]/70 text-[#AAB5C3] hover:border-[#D4AF6A]/40'
            }`}
          >
            <span>Template Built-in Background</span>
            {selectedBackgroundMediaId === null && (
              <CheckCircle2 className="h-4 w-4 text-[#0D806A]" />
            )}
          </button>

          {mediaAssets.map((m) => {
            const selected = selectedBackgroundMediaId === m.id;
            return (
              <div
                key={m.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBackgroundMedia(m.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBackgroundMedia(m.id);
                  }
                }}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-2.5 text-xs ${
                  selected
                    ? 'border-[#0D806A] bg-[#0D806A]/15'
                    : 'border-[#D4AF6A]/15 bg-[#07111F]/70 hover:border-[#D4AF6A]/40'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-[#F5F1E8]">
                    {m.assetType === 'video' ? 'Video Background' : 'Image Background'}
                  </p>
                  <p className="text-[10px] text-[#AAB5C3]">
                    {m.mimeType} • {(m.sizeBytes / 1024).toFixed(0)} KB
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {selected && <CheckCircle2 className="h-4 w-4 text-[#0D806A]" />}
                  <button
                    type="button"
                    aria-label="Delete media asset"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteMedia(m.id);
                    }}
                    className="rounded p-1 text-[#AAB5C3] hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Video Templates"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[560px]"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-[#D4AF6A]/20 pb-2">
        <h2 className="flex items-center gap-2 text-xs font-bold text-[#F5F1E8]">
          <Crown className="h-4 w-4 text-[#D4AF6A]" />
          Video Templates
        </h2>
        <span className="text-[11px] text-[#AAB5C3]">{filteredTemplates.length} available</span>
      </div>

      {/* Category Pills */}
      <div className="mb-3 flex flex-wrap gap-1.5">
        {categories.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize transition ${
                active
                  ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                  : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3] hover:border-[#D4AF6A]/45'
              }`}
            >
              {cat === 'All' ? `All (${templates.length})` : formatTemplateCategory(cat)}
            </button>
          );
        })}
      </div>

      {/* Template Cards Grid */}
      <div className="grid flex-1 auto-rows-max grid-cols-2 gap-2.5 overflow-y-auto pr-1">
        {filteredTemplates.length === 0 ? (
          <div className="col-span-2 flex h-40 items-center justify-center rounded-xl border border-dashed border-[#D4AF6A]/20 text-xs text-[#AAB5C3]">
            No templates match this category.
          </div>
        ) : (
          filteredTemplates.map((tpl) => {
            const active = tpl.id === selectedTemplateId;
            const previewImg = templateImage(tpl);

            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onSelectTemplate(tpl)}
                className={`group relative flex h-[176px] w-full flex-col justify-between overflow-hidden rounded-xl border p-2 text-left transition ${
                  active
                    ? 'border-[#D4AF6A] ring-2 ring-[#D4AF6A]/50'
                    : 'border-[#D4AF6A]/25 hover:border-[#D4AF6A]/65'
                }`}
              >
                <img
                  src={previewImg}
                  alt={tpl.name}
                  className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-b from-[#07111F]/65 via-[#07111F]/25 to-[#07111F]/85"
                />

                <div className="relative z-10 flex items-start justify-between">
                  <span className="rounded bg-[#07111F]/75 px-1.5 py-0.5 text-[9px] font-medium text-[#D4AF6A]">
                    {formatTemplateCategory(tpl.category)}
                  </span>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0D806A] text-[#F5F1E8] shadow">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                  )}
                </div>

                <div className="relative z-10 my-auto text-center">
                  <p dir="rtl" className="font-arabic text-sm text-[#F5F1E8] drop-shadow">
                    بِسْمِ اللَّهِ
                  </p>
                </div>

                <div className="relative z-10 flex items-end justify-between gap-1">
                  <div className="min-w-0">
                    <p className="truncate text-[11px] font-semibold text-[#F5F1E8] drop-shadow">
                      {tpl.name}
                    </p>
                    <p className="text-[9px] text-[#AAB5C3]">{tpl.aspectRatio}</p>
                  </div>
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#F5F1E8]/30 bg-[#07111F]/80 text-[#F5F1E8]">
                    <Play className="h-2.5 w-2.5 fill-current" />
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>
    </section>
  );
}
