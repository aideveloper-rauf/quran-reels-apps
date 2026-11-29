import { Eye, EyeOff, Layers, Sliders } from 'lucide-react';
import type { ProjectDesignConfig } from '@quran-reels/shared-types';

export const DEFAULT_DESIGN_LAYERS: NonNullable<ProjectDesignConfig['layers']> = [
  { id: 'arabic', label: 'Arabic Quran Text', visible: true },
  { id: 'translation', label: 'Translation Text', visible: true },
  { id: 'ayah_number', label: 'Ayah Number', visible: true },
  { id: 'divider', label: 'Decorative Divider', visible: true },
  { id: 'background', label: 'Background Image', visible: true },
  { id: 'vignette', label: 'Overlay / Vignette', visible: true },
  { id: 'highlight', label: 'Word Highlight (Sync)', visible: true },
];

interface DesignLayersOptionsPanelProps {
  design: ProjectDesignConfig;
  showTranslation: boolean;
  onToggleShowTranslation: (val: boolean) => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}

export function DesignLayersOptionsPanel({
  design,
  showTranslation,
  onToggleShowTranslation,
  onChangeDesign,
}: DesignLayersOptionsPanelProps) {
  const layers = design.layers && design.layers.length > 0 ? design.layers : DEFAULT_DESIGN_LAYERS;

  function toggleLayer(id: string) {
    const updated = layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    onChangeDesign({ layers: updated });
  }

  return (
    <aside aria-label="Layers and Options" className="flex flex-col gap-3 lg:h-[560px]">
      {/* Layers & Timeline */}
      <section className="flex-1 overflow-y-auto rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
        <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-2 text-xs font-bold text-[#F5F1E8]">
          <Layers className="h-4 w-4 text-[#D4AF6A]" />
          Layers &amp; Timeline
        </h2>
        <ul className="space-y-1.5">
          {layers.map((layer) => (
            <li
              key={layer.id}
              className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/75 px-2.5 py-2 text-xs"
            >
              <span className={layer.visible ? 'text-[#F5F1E8]' : 'text-[#AAB5C3]/50 line-through'}>
                {layer.label}
              </span>
              <button
                type="button"
                aria-label={`Toggle ${layer.label}`}
                onClick={() => toggleLayer(layer.id)}
                className={`rounded p-1 transition ${
                  layer.visible
                    ? 'text-[#0D806A] hover:bg-[#0D806A]/15'
                    : 'text-[#AAB5C3]/50 hover:text-[#F5F1E8]'
                }`}
              >
                {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/* Options */}
      <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5">
        <h2 className="mb-2.5 flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-2 text-xs font-bold text-[#F5F1E8]">
          <Sliders className="h-4 w-4 text-[#D4AF6A]" />
          Options
        </h2>
        <div className="space-y-2 text-xs">
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-[#F5F1E8]">Auto Word Highlight (from Sync)</span>
            <input
              type="checkbox"
              checked={design.autoWordHighlight}
              onChange={(e) => onChangeDesign({ autoWordHighlight: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-[#F5F1E8]">Show Translation</span>
            <input
              type="checkbox"
              checked={showTranslation}
              onChange={(e) => onToggleShowTranslation(e.target.checked)}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-[#F5F1E8]">Show Ayah Number</span>
            <input
              type="checkbox"
              checked={design.showAyahNumber}
              onChange={(e) => onChangeDesign({ showAyahNumber: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-[#F5F1E8]">Use Arabic Calligraphy</span>
            <input
              type="checkbox"
              checked={design.useArabicCalligraphy}
              onChange={(e) => onChangeDesign({ useArabicCalligraphy: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between">
            <span className="text-[#F5F1E8]">Cinematic Effects</span>
            <input
              type="checkbox"
              checked={design.cinematicEffects}
              onChange={(e) => onChangeDesign({ cinematicEffects: e.target.checked })}
              className="h-4 w-4 accent-[#0D806A]"
            />
          </label>
        </div>
      </section>
    </aside>
  );
}
