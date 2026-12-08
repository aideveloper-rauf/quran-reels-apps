import { useState, type ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Award,
  Clock,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Shapes,
  Sliders,
  Sparkles,
  Star,
  Type,
} from 'lucide-react';
import type { ProjectDesignConfig } from '@quran-reels/shared-types';

export const DEFAULT_DESIGN_LAYERS: NonNullable<ProjectDesignConfig['layers']> = [
  { id: 'ayah_number', label: 'Ayah Number', visible: true },
  { id: 'arabic', label: 'Arabic Quran Text', visible: true },
  { id: 'translation', label: 'Translation Text', visible: true },
  { id: 'divider', label: 'Decorative Divider', visible: true },
  { id: 'background', label: 'Background Image / Video', visible: true },
  { id: 'vignette', label: 'Overlay / Vignette', visible: true },
  { id: 'highlight', label: 'Word Highlight (Sync)', visible: true },
];

export type DesignQuickActionId =
  | 'add_text'
  | 'add_image'
  | 'add_video'
  | 'add_shape'
  | 'add_icon'
  | 'add_dua'
  | 'add_logo'
  | 'add_timer';

interface DesignLayersOptionsPanelProps {
  design: ProjectDesignConfig;
  showTranslation: boolean;
  onToggleShowTranslation: (val: boolean) => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
  onQuickAction?: (action: DesignQuickActionId) => void;
  onGenerateWithAi?: () => void;
  /** Real layer stack (shared LayersPanel). Replaces the legacy list when provided. */
  layersContent?: ReactNode;
  /** Inspector for the selected canvas layer, shown above the project toggles. */
  propertiesContent?: ReactNode;
  tab?: 'layers' | 'properties';
  onTabChange?: (tab: 'layers' | 'properties') => void;
  /** Real AI assistant (replaces the legacy one-click preset button). */
  aiSlot?: ReactNode;
}

export function DesignLayersOptionsPanel({
  design,
  showTranslation,
  onToggleShowTranslation,
  onChangeDesign,
  onQuickAction,
  onGenerateWithAi,
  layersContent,
  propertiesContent,
  tab,
  onTabChange,
  aiSlot,
}: DesignLayersOptionsPanelProps) {
  const [localTab, setLocalTab] = useState<'layers' | 'properties'>('layers');
  const rightTab = tab ?? localTab;
  const setRightTab = (t: 'layers' | 'properties') => {
    setLocalTab(t);
    onTabChange?.(t);
  };
  const layers = design.layers && design.layers.length > 0 ? design.layers : DEFAULT_DESIGN_LAYERS;

  function toggleLayer(id: string) {
    const updated = layers.map((l) => (l.id === id ? { ...l, visible: !l.visible } : l));
    onChangeDesign({ layers: updated });
  }

  function moveLayer(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= layers.length) return;
    const copy = [...layers];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    onChangeDesign({ layers: copy });
  }

  return (
    <aside aria-label="Layers, Properties and Quick Actions" className="flex h-full min-h-[520px] flex-col gap-2.5">
      {/* Layers / Properties Tabbed Panel */}
      <section className="flex min-h-0 flex-1 flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3">
        <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-1">
          <button
            type="button"
            onClick={() => setRightTab('layers')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
              rightTab === 'layers' ? 'bg-[#0D806A] text-[#F5F1E8]' : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Layers
          </button>
          <button
            type="button"
            onClick={() => setRightTab('properties')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
              rightTab === 'properties' ? 'bg-[#0D806A] text-[#F5F1E8]' : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            <Sliders className="h-3.5 w-3.5" />
            Properties
          </button>
        </div>

        {rightTab === 'layers' && layersContent ? (
          <div className="flex min-h-0 flex-1 flex-col">{layersContent}</div>
        ) : rightTab === 'layers' ? (
          <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto pr-0.5">
            {layers.map((layer, idx) => (
              <li
                key={layer.id}
                className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/75 px-2 py-1.5 text-[11px]"
              >
                <span
                  className={`flex min-w-0 items-center gap-1.5 truncate ${
                    layer.visible ? 'text-[#F5F1E8]' : 'text-[#AAB5C3]/50 line-through'
                  }`}
                >
                  <GripVertical className="h-3 w-3 shrink-0 text-[#AAB5C3]/40" aria-hidden="true" />
                  <span className="truncate">{layer.label}</span>
                </span>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button
                    type="button"
                    aria-label={`Move ${layer.label} up`}
                    disabled={idx === 0}
                    onClick={() => moveLayer(idx, -1)}
                    className="rounded p-0.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-25"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Move ${layer.label} down`}
                    disabled={idx === layers.length - 1}
                    onClick={() => moveLayer(idx, 1)}
                    className="rounded p-0.5 text-[#AAB5C3] hover:text-[#F5F1E8] disabled:opacity-25"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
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
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto pr-0.5 text-xs">
            {propertiesContent && <div className="border-b border-[#D4AF6A]/15 pb-3">{propertiesContent}</div>}
            {propertiesContent && <p className="text-[10px] font-semibold uppercase tracking-wide text-[#D4AF6A]">Project options</p>}
            {(
              [
                ['Auto Word Highlight (from Sync)', design.autoWordHighlight, () => onChangeDesign({ autoWordHighlight: !design.autoWordHighlight })],
                ['Show Translation', showTranslation, () => onToggleShowTranslation(!showTranslation)],
                ['Show Ayah Number', design.showAyahNumber, () => onChangeDesign({ showAyahNumber: !design.showAyahNumber })],
                ['Use Arabic Calligraphy', design.useArabicCalligraphy, () => onChangeDesign({ useArabicCalligraphy: !design.useArabicCalligraphy })],
                ['Cinematic Effects', design.cinematicEffects, () => onChangeDesign({ cinematicEffects: !design.cinematicEffects })],
                ['Light Particles Overlay', Boolean(design.particlesEnabled), () => onChangeDesign({ particlesEnabled: !design.particlesEnabled })],
              ] as const
            ).map(([label, checked, onToggle]) => (
              <div key={label} className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-[#F5F1E8]">{label}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-label={label}
                  onClick={onToggle}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                    checked ? 'bg-[#0D806A]' : 'bg-[#1e2d40]'
                  }`}
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#F5F1E8] transition-transform ${
                      checked ? 'translate-x-4.5' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Quick Actions 8-Button Grid */}
      <section className="rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3">
        <p className="mb-2 text-[11px] font-bold text-[#F5F1E8]">Quick Actions</p>
        <div className="grid grid-cols-4 gap-1.5">
          {(
            [
              ['add_text', 'Add Text', Type],
              ['add_image', 'Add Image', ImageIcon],
              ['add_video', 'Add Video', Film],
              ['add_shape', 'Add Shape', Shapes],
              ['add_icon', 'Add Icon', Star],
              ['add_dua', "Add Du'a", Sparkles],
              ['add_logo', 'Add Logo', Award],
              ['add_timer', 'Add Timer', Clock],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => onQuickAction?.(id)}
              className="flex flex-col items-center gap-1 rounded-lg border border-white/10 bg-[#07111F] py-1.5 text-[9px] text-[#AAB5C3] transition hover:border-[#D4AF6A]/50 hover:text-[#F5F1E8]"
            >
              <Icon className="h-3.5 w-3.5 text-[#D4AF6A]" />
              <span className="truncate">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* AI Design Assist Card */}
      <section className="rounded-2xl border border-[#D4AF6A]/35 bg-gradient-to-r from-[#162235] to-[#0b2421] p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="flex items-center gap-1 text-xs font-bold text-[#F5F1E8]">
              <Sparkles className="h-3.5 w-3.5 text-[#D4AF6A]" />
              AI Design Assist
            </p>
            <p className="text-[10px] text-[#AAB5C3]">
              Suggest styles, colors &amp; layouts for your Surah.
            </p>
          </div>
          {!aiSlot && (
            <button
              type="button"
              onClick={onGenerateWithAi}
              className="shrink-0 rounded-xl bg-gradient-to-r from-[#8B5CF6] to-[#D946EF] px-3 py-1.5 text-[11px] font-bold text-white shadow hover:opacity-95"
            >
              Generate with AI
            </button>
          )}
        </div>
        {aiSlot && <div className="mt-2">{aiSlot}</div>}
      </section>
    </aside>
  );
}
