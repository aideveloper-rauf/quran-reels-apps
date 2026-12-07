import { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Lock,
  Move,
  Palette,
  Sliders,
  Sparkles,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import type { EditorClip, EditorTrack, ProjectDesignConfig } from '@quran-reels/shared-types';
import { StudioSelect } from '../studio/StudioSelect.tsx';
import { FRAME_BORDER_OPTIONS, type FrameBorderId } from '../studio-design/frameBorders.ts';

export type EditorRightTab = 'properties' | 'animation' | 'effects' | 'audio';

interface EditorPropertiesPanelProps {
  selectedTrack: EditorTrack | null;
  selectedClip: EditorClip | null;
  design: ProjectDesignConfig;
  aspectRatio: '9:16' | '1:1' | '16:9';
  fontSize: number;
  textColor: string;
  highlightColor: string;
  alignment: 'left' | 'center' | 'right';
  lineSpacing: number;
  audioVolume: number;
  onChangeAspectRatio: (ratio: '9:16' | '1:1' | '16:9') => void;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
  onChangeFontSize: (size: number) => void;
  onChangeTextColor: (color: string) => void;
  onChangeHighlightColor: (color: string) => void;
  onChangeAlignment: (align: 'left' | 'center' | 'right') => void;
  onChangeLineSpacing: (spacing: number) => void;
  onChangeAudioVolume: (vol: number) => void;
  onUpdateClipBounds: (clipId: string, startMs: number, endMs: number) => void;
  onUpdateClipProperties?: (clipId: string, props: Record<string, unknown>) => void;
  activeTab?: EditorRightTab;
  onChangeTab?: (tab: EditorRightTab) => void;
  selectedCanvasTarget?: string | null;
  activeTool?: string;
  speed?: number;
  onChangeSpeed?: (spd: number) => void;
}

export function EditorPropertiesPanel({
  selectedTrack,
  selectedClip,
  design,
  aspectRatio,
  fontSize,
  textColor,
  highlightColor,
  alignment,
  lineSpacing,
  audioVolume,
  onChangeAspectRatio,
  onChangeDesign,
  onChangeFontSize,
  onChangeTextColor,
  onChangeHighlightColor,
  onChangeAlignment,
  onChangeLineSpacing,
  onChangeAudioVolume,
  onUpdateClipBounds,
  onUpdateClipProperties,
  activeTab: controlledTab,
  onChangeTab,
  selectedCanvasTarget,
  activeTool,
  speed = 1,
  onChangeSpeed,
}: EditorPropertiesPanelProps) {
  const [internalTab, setInternalTab] = useState<EditorRightTab>('properties');
  const tab = controlledTab ?? internalTab;
  const setTab = (next: EditorRightTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const typography = design.typography ?? {
    arabicFontFamily: 'Amiri' as const,
    arabicFontSize: 24,
    arabicLineHeight: 1.85,
    arabicLetterSpacing: 0,
    arabicColor: '#F5F1E8',
    arabicStrokeWidth: 0,
    arabicShadow: true,
    translationFontSize: 13,
    translationColor: '#D5DCE6',
    highlightColor: '',
  };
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

  return (
    <aside
      aria-label="Properties Panel"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 lg:h-[520px]"
    >
      {/* Top 4 Tabs */}
      <div className="mb-2.5 grid grid-cols-4 gap-0.5 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-1">
        {(
          [
            ['properties', 'Props', Sliders],
            ['animation', 'Animate', Sparkles],
            ['effects', 'Effects', Wand2],
            ['audio', 'Audio', Volume2],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-semibold transition ${
              tab === id
                ? 'bg-[#0D806A] text-[#F5F1E8]'
                : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            <Icon className="h-3 w-3 shrink-0" />
            <span className="truncate">{label}</span>
          </button>
        ))}
      </div>

      {/* Selected Layer Header */}
      <div className="mb-2.5 flex items-center justify-between rounded-lg border border-[#D4AF6A]/20 bg-[#07111F]/80 px-2.5 py-1.5 text-[11px]">
        <span className="flex items-center gap-1.5 font-semibold text-[#F5F1E8]">
          <Type className="h-3.5 w-3.5 text-[#D4AF6A]" />
          {selectedTrack?.label ?? 'Arabic Quran Text'}
        </span>
        {selectedTrack?.isLocked && (
          <span className="inline-flex items-center gap-1 text-[10px] text-[#D4AF6A]">
            <Lock className="h-3 w-3" />
            Protected
          </span>
        )}
      </div>

      <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs">
        {tab === 'properties' && (
          <>
            {/* Active Tool Quick Panel (Speed / Crop / Selected Element) */}
            {activeTool === 'speed' && onChangeSpeed && (
              <div className="space-y-1.5 rounded-xl border border-[#D4AF6A]/35 bg-[#07111F]/90 p-2.5">
                <div className="flex justify-between text-[11px]">
                  <span className="font-semibold text-[#D4AF6A]">Playback Speed</span>
                  <span className="font-mono text-[#F5F1E8]">{speed.toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.25}
                  value={speed}
                  onChange={(e) => onChangeSpeed(Number(e.target.value))}
                  className="h-1.5 w-full accent-[#0D806A]"
                />
              </div>
            )}

            {selectedCanvasTarget?.startsWith('el:') && (() => {
              const elId = selectedCanvasTarget.slice(3);
              const el = (design.elements ?? []).find((item) => item.id === elId);
              if (!el) return null;
              const updateEl = (patch: Partial<typeof el>) =>
                onChangeDesign({
                  elements: (design.elements ?? []).map((item) =>
                    item.id === elId ? { ...item, ...patch } : item,
                  ),
                });
              return (
                <div className="space-y-2 rounded-xl border border-[#0D806A]/45 bg-[#07111F]/85 p-2.5">
                  <p className="text-[11px] font-semibold text-[#6ee7b7]">
                    Element: {el.label}
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="mb-0.5 flex justify-between text-[9px] text-[#AAB5C3]">
                        <span>Scale</span>
                        <span className="font-mono text-[#D4AF6A]">{el.scale.toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={2.2}
                        step={0.05}
                        value={el.scale}
                        onChange={(e) => updateEl({ scale: Number(e.target.value) })}
                        className="w-full accent-[#0D806A]"
                      />
                    </div>
                    <div>
                      <div className="mb-0.5 flex justify-between text-[9px] text-[#AAB5C3]">
                        <span>Opacity</span>
                        <span className="font-mono text-[#D4AF6A]">{Math.round(el.opacity * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.2}
                        max={1}
                        step={0.05}
                        value={el.opacity}
                        onChange={(e) => updateEl({ opacity: Number(e.target.value) })}
                        className="w-full accent-[#0D806A]"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">X %</label>
                      <input
                        type="number"
                        min={8}
                        max={92}
                        value={Math.round(el.xPct)}
                        onChange={(e) => updateEl({ xPct: Number(e.target.value) })}
                        className="w-full rounded border border-white/15 bg-[#101C2C] px-1.5 py-0.5 text-[10px] text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">Y %</label>
                      <input
                        type="number"
                        min={8}
                        max={92}
                        value={Math.round(el.yPct)}
                        onChange={(e) => updateEl({ yPct: Number(e.target.value) })}
                        className="w-full rounded border border-white/15 bg-[#101C2C] px-1.5 py-0.5 text-[10px] text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">Color</label>
                      <input
                        type="color"
                        value={el.color}
                        onChange={(e) => updateEl({ color: e.target.value })}
                        className="h-6 w-full cursor-pointer rounded border border-white/15 bg-[#101C2C]"
                      />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Position & Size */}
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-2">
              <div>
                <label className="block text-[9px] text-[#AAB5C3]">Arabic X (%)</label>
                <input
                  type="number"
                  min={8}
                  max={92}
                  value={Math.round(layout.arabicX)}
                  onChange={(e) =>
                    onChangeDesign({ layout: { ...layout, arabicX: Number(e.target.value) } })
                  }
                  className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-0.5 font-mono text-[10px] text-[#F5F1E8]"
                />
              </div>
              <div>
                <label className="block text-[9px] text-[#AAB5C3]">Arabic Y (%)</label>
                <input
                  type="number"
                  min={8}
                  max={92}
                  value={Math.round(layout.arabicY)}
                  onChange={(e) =>
                    onChangeDesign({ layout: { ...layout, arabicY: Number(e.target.value) } })
                  }
                  className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-0.5 font-mono text-[10px] text-[#F5F1E8]"
                />
              </div>
            </div>
            {selectedClip &&
              typeof selectedClip.properties?.customText === 'string' &&
              onUpdateClipProperties && (
                <div className="space-y-2 rounded-xl border border-[#0D806A]/45 bg-[#07111F]/80 p-2.5">
                  <p className="text-[11px] font-semibold text-[#6ee7b7]">Custom Text Overlay</p>
                  <input
                    type="text"
                    value={String(selectedClip.properties.customText)}
                    onChange={(e) =>
                      onUpdateClipProperties(selectedClip.id, {
                        ...selectedClip.properties,
                        customText: e.target.value,
                      })
                    }
                    placeholder="Enter overlay text..."
                    className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-1 text-[11px] text-[#F5F1E8]"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">Size</label>
                      <input
                        type="number"
                        min={10}
                        max={48}
                        value={Number(selectedClip.properties.fontSize ?? 16)}
                        onChange={(e) =>
                          onUpdateClipProperties(selectedClip.id, {
                            ...selectedClip.properties,
                            fontSize: Number(e.target.value),
                          })
                        }
                        className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-1.5 py-0.5 text-[10px] text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">Y %</label>
                      <input
                        type="number"
                        min={8}
                        max={92}
                        value={Math.round(Number(selectedClip.properties.yPct ?? 82))}
                        onChange={(e) =>
                          onUpdateClipProperties(selectedClip.id, {
                            ...selectedClip.properties,
                            yPct: Number(e.target.value),
                          })
                        }
                        className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-1.5 py-0.5 text-[10px] text-[#F5F1E8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] text-[#AAB5C3]">Color</label>
                      <input
                        type="color"
                        value={String(selectedClip.properties.color ?? '#F5F1E8')}
                        onChange={(e) =>
                          onUpdateClipProperties(selectedClip.id, {
                            ...selectedClip.properties,
                            color: e.target.value,
                          })
                        }
                        className="h-6 w-full cursor-pointer rounded border border-[#D4AF6A]/25 bg-[#101C2C] p-0.5"
                      />
                    </div>
                  </div>
                </div>
              )}

            <div>
              <span className="mb-1 block text-[11px] text-[#AAB5C3]">Video Size / Aspect Ratio</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['9:16', '9:16 Reels'],
                    ['1:1', '1:1 Square'],
                    ['16:9', '16:9 Wide'],
                  ] as const
                ).map(([ratio, label]) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => onChangeAspectRatio(ratio)}
                    className={`rounded-lg border py-1 text-[10px] font-semibold transition ${
                      aspectRatio === ratio
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3] hover:text-[#F5F1E8]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">
                Font (Quran — Approved Registry)
              </label>
              <StudioSelect
                compact
                value={design.quranTextStyle}
                onChange={(val) =>
                  onChangeDesign({
                    quranTextStyle: val as ProjectDesignConfig['quranTextStyle'],
                  })
                }
                options={[
                  { value: 'uthmani-standard', label: 'Uthmani (Standard)' },
                  { value: 'uthmani-bold', label: 'Uthmani Bold' },
                  { value: 'classic-naskh', label: 'Classic Naskh' },
                ]}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Arabic Font Family</label>
              <StudioSelect
                compact
                value={typography.arabicFontFamily}
                onChange={(val) =>
                  onChangeDesign({
                    typography: {
                      ...typography,
                      arabicFontFamily: val as NonNullable<ProjectDesignConfig['typography']>['arabicFontFamily'],
                    },
                  })
                }
                options={[
                  { value: 'Amiri', label: 'Amiri (Uthmani)' },
                  { value: 'Scheherazade New', label: 'Scheherazade New' },
                  { value: 'Noto Naskh Arabic', label: 'Noto Naskh Arabic' },
                  { value: 'Lateef', label: 'Lateef Calligraphy' },
                  { value: 'Aref Ruqaa', label: 'Aref Ruqaa' },
                  { value: 'Reem Kufi', label: 'Reem Kufi' },
                ]}
              />
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] text-[#AAB5C3]">
                <span>Font Size</span>
                <span className="font-mono text-[#F5F1E8]">{fontSize}px</span>
              </div>
              <input
                type="range"
                min={18}
                max={48}
                value={fontSize}
                onChange={(e) => onChangeFontSize(Number(e.target.value))}
                className="h-1.5 w-full accent-[#0D806A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] text-[#AAB5C3]">
                  <Palette className="h-3 w-3 text-[#D4AF6A]" />
                  Text Color
                </label>
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => onChangeTextColor(e.target.value)}
                  className="h-8 w-full cursor-pointer rounded border border-[#D4AF6A]/25 bg-[#07111F] p-0.5"
                />
              </div>
              <div>
                <label className="mb-1 flex items-center gap-1 text-[11px] text-[#AAB5C3]">
                  <Sparkles className="h-3 w-3 text-[#D4AF6A]" />
                  Highlight Color
                </label>
                <input
                  type="color"
                  value={highlightColor}
                  onChange={(e) => onChangeHighlightColor(e.target.value)}
                  className="h-8 w-full cursor-pointer rounded border border-[#D4AF6A]/25 bg-[#07111F] p-0.5"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Highlight Style</label>
              <StudioSelect
                compact
                value={design.highlightEffect}
                onChange={(val) =>
                  onChangeDesign({
                    highlightEffect: val as ProjectDesignConfig['highlightEffect'],
                  })
                }
                options={[
                  { value: 'glow', label: 'Glow' },
                  { value: 'fill', label: 'Fill' },
                  { value: 'underline', label: 'Underline' },
                  { value: 'box', label: 'Box' },
                  { value: 'fade', label: 'Fade' },
                ]}
              />
            </div>

            <div>
              <span className="mb-1 block text-[11px] text-[#AAB5C3]">Alignment</span>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    ['left', AlignLeft],
                    ['center', AlignCenter],
                    ['right', AlignRight],
                  ] as const
                ).map(([val, Icon]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => onChangeAlignment(val)}
                    className={`flex items-center justify-center rounded-lg border py-1.5 ${
                      alignment === val
                        ? 'border-[#0D806A] bg-[#0D806A]/25 text-[#F5F1E8]'
                        : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-[11px] text-[#AAB5C3]">
                <span>Line Spacing</span>
                <span className="font-mono text-[#F5F1E8]">{lineSpacing.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.1}
                max={2.4}
                step={0.1}
                value={lineSpacing}
                onChange={(e) => onChangeLineSpacing(Number(e.target.value))}
                className="h-1.5 w-full accent-[#0D806A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Vignette</span>
                  <span className="font-mono text-[#F5F1E8]">{layout.vignetteIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={layout.vignetteIntensity}
                  onChange={(e) =>
                    onChangeDesign({
                      layout: { ...layout, vignetteIntensity: Number(e.target.value) },
                    })
                  }
                  className="h-1.5 w-full accent-[#D4AF6A]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Bg Blur</span>
                  <span className="font-mono text-[#F5F1E8]">{layout.backgroundBlur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={layout.backgroundBlur}
                  onChange={(e) =>
                    onChangeDesign({
                      layout: { ...layout, backgroundBlur: Number(e.target.value) },
                    })
                  }
                  className="h-1.5 w-full accent-[#D4AF6A]"
                />
              </div>
            </div>
          </>
        )}

        {tab === 'animation' && (
          <>
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Entrance / Transition</label>
              <StudioSelect
                compact
                value={design.animation}
                onChange={(val) =>
                  onChangeDesign({
                    animation: val as ProjectDesignConfig['animation'],
                  })
                }
                options={[
                  { value: 'smooth-fade', label: 'Smooth Fade (Recommended)' },
                  { value: 'gentle-slide', label: 'Gentle Slide' },
                  { value: 'subtle-scale', label: 'Subtle Scale' },
                  { value: 'none', label: 'None' },
                ]}
              />
            </div>

            {selectedClip && (
              <div className="space-y-2 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-2.5">
                <p className="flex items-center gap-1 text-[11px] font-semibold text-[#F5F1E8]">
                  <Move className="h-3 w-3 text-[#D4AF6A]" />
                  Clip Timing ({selectedClip.label})
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-[#AAB5C3]">Start (ms)</label>
                    <input
                      type="number"
                      min={0}
                      step={100}
                      disabled={selectedTrack?.isLocked}
                      value={selectedClip.startMs}
                      onChange={(e) =>
                        onUpdateClipBounds(
                          selectedClip.id,
                          Number(e.target.value),
                          selectedClip.endMs,
                        )
                      }
                      className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-1 font-mono text-[11px] text-[#F5F1E8] disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[#AAB5C3]">End (ms)</label>
                    <input
                      type="number"
                      min={100}
                      step={100}
                      disabled={selectedTrack?.isLocked}
                      value={selectedClip.endMs}
                      onChange={(e) =>
                        onUpdateClipBounds(
                          selectedClip.id,
                          selectedClip.startMs,
                          Number(e.target.value),
                        )
                      }
                      className="w-full rounded border border-[#D4AF6A]/25 bg-[#101C2C] px-2 py-1 font-mono text-[11px] text-[#F5F1E8] disabled:opacity-50"
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {tab === 'effects' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Vignette</span>
                  <span className="font-mono text-[#F5F1E8]">{layout.vignetteIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={90}
                  step={5}
                  value={layout.vignetteIntensity}
                  onChange={(e) =>
                    onChangeDesign({
                      layout: { ...layout, vignetteIntensity: Number(e.target.value) },
                    })
                  }
                  className="h-1.5 w-full accent-[#D4AF6A]"
                />
              </div>
              <div>
                <div className="mb-1 flex justify-between text-[10px] text-[#AAB5C3]">
                  <span>Bg Blur</span>
                  <span className="font-mono text-[#F5F1E8]">{layout.backgroundBlur}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={1}
                  value={layout.backgroundBlur}
                  onChange={(e) =>
                    onChangeDesign({
                      layout: { ...layout, backgroundBlur: Number(e.target.value) },
                    })
                  }
                  className="h-1.5 w-full accent-[#D4AF6A]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">
                Frame Border ({FRAME_BORDER_OPTIONS.length} Styles)
              </label>
              <StudioSelect
                compact
                value={layout.frameBorder}
                onChange={(v) =>
                  onChangeDesign({ layout: { ...layout, frameBorder: v as FrameBorderId } })
                }
                options={FRAME_BORDER_OPTIONS}
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 px-2.5 py-2 text-[11px]">
              <span>Light Particles Overlay</span>
              <input
                type="checkbox"
                checked={Boolean(design.particlesEnabled)}
                onChange={(e) => onChangeDesign({ particlesEnabled: e.target.checked })}
                className="h-4 w-4 accent-[#0D806A]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 px-2.5 py-2 text-[11px]">
              <span>Cinematic Effects</span>
              <input
                type="checkbox"
                checked={design.cinematicEffects}
                onChange={(e) => onChangeDesign({ cinematicEffects: e.target.checked })}
                className="h-4 w-4 accent-[#0D806A]"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 px-2.5 py-2 text-[11px]">
              <span>Reels Safe-Zone Guides</span>
              <input
                type="checkbox"
                checked={layout.safeZoneGuides}
                onChange={(e) =>
                  onChangeDesign({ layout: { ...layout, safeZoneGuides: e.target.checked } })
                }
                className="h-4 w-4 accent-[#0D806A]"
              />
            </label>
          </div>
        )}

        {tab === 'audio' && (
          <div className="space-y-3">
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-[#AAB5C3]">
                <span>Recitation Volume</span>
                <span className="font-mono text-[#F5F1E8]">{Math.round(audioVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={audioVolume}
                onChange={(e) => onChangeAudioVolume(Number(e.target.value))}
                className="h-1.5 w-full accent-[#0D806A]"
              />
            </div>

            <p className="rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 p-2.5 text-[11px] text-[#AAB5C3]">
              Recitation audio remains bound to its verified reciter, Qira&apos;at, and licensing metadata. Canonical recitation words cannot be altered.
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}
