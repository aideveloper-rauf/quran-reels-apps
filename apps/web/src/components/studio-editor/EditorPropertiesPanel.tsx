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
} from 'lucide-react';
import type { EditorClip, EditorTrack, ProjectDesignConfig } from '@quran-reels/shared-types';

type RightPanelTab = 'properties' | 'animation' | 'audio';

interface EditorPropertiesPanelProps {
  selectedTrack: EditorTrack | null;
  selectedClip: EditorClip | null;
  design: ProjectDesignConfig;
  fontSize: number;
  textColor: string;
  highlightColor: string;
  alignment: 'left' | 'center' | 'right';
  lineSpacing: number;
  audioVolume: number;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
  onChangeFontSize: (size: number) => void;
  onChangeTextColor: (color: string) => void;
  onChangeHighlightColor: (color: string) => void;
  onChangeAlignment: (align: 'left' | 'center' | 'right') => void;
  onChangeLineSpacing: (spacing: number) => void;
  onChangeAudioVolume: (vol: number) => void;
  onUpdateClipBounds: (clipId: string, startMs: number, endMs: number) => void;
}

export function EditorPropertiesPanel({
  selectedTrack,
  selectedClip,
  design,
  fontSize,
  textColor,
  highlightColor,
  alignment,
  lineSpacing,
  audioVolume,
  onChangeDesign,
  onChangeFontSize,
  onChangeTextColor,
  onChangeHighlightColor,
  onChangeAlignment,
  onChangeLineSpacing,
  onChangeAudioVolume,
  onUpdateClipBounds,
}: EditorPropertiesPanelProps) {
  const [tab, setTab] = useState<RightPanelTab>('properties');

  return (
    <aside
      aria-label="Properties Panel"
      className="flex flex-col rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3 lg:h-[420px]"
    >
      {/* Top Tabs */}
      <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl border border-[#D4AF6A]/20 bg-[#07111F] p-1">
        {(
          [
            ['properties', 'Properties', Sliders],
            ['animation', 'Animation', Sparkles],
            ['audio', 'Audio', Volume2],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition ${
              tab === id
                ? 'bg-[#0D806A] text-[#F5F1E8]'
                : 'text-[#AAB5C3] hover:text-[#F5F1E8]'
            }`}
          >
            <Icon className="h-3 w-3" />
            {label}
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
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">
                Font (Quran — Approved Registry)
              </label>
              <select
                value={design.quranTextStyle}
                onChange={(e) =>
                  onChangeDesign({
                    quranTextStyle: e.target.value as ProjectDesignConfig['quranTextStyle'],
                  })
                }
                className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[11px] text-[#F5F1E8]"
              >
                <option value="uthmani-standard">Uthmani (Standard)</option>
                <option value="uthmani-bold">Uthmani Bold</option>
                <option value="classic-naskh">Classic Naskh</option>
              </select>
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
              <select
                value={design.highlightEffect}
                onChange={(e) =>
                  onChangeDesign({
                    highlightEffect: e.target.value as ProjectDesignConfig['highlightEffect'],
                  })
                }
                className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[11px] text-[#F5F1E8]"
              >
                <option value="glow">Glow</option>
                <option value="fill">Fill</option>
                <option value="underline">Underline</option>
                <option value="box">Box</option>
                <option value="fade">Fade</option>
              </select>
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
          </>
        )}

        {tab === 'animation' && (
          <>
            <div>
              <label className="mb-1 block text-[11px] text-[#AAB5C3]">Entrance / Transition</label>
              <select
                value={design.animation}
                onChange={(e) =>
                  onChangeDesign({
                    animation: e.target.value as ProjectDesignConfig['animation'],
                  })
                }
                className="w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-[11px] text-[#F5F1E8]"
              >
                <option value="smooth-fade">Smooth Fade (Recommended)</option>
                <option value="gentle-slide">Gentle Slide</option>
                <option value="subtle-scale">Subtle Scale</option>
                <option value="none">None</option>
              </select>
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
