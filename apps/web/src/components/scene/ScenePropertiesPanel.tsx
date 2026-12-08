import type { ReactNode } from 'react';
import { Bold, FlipHorizontal, Italic, RotateCcw } from 'lucide-react';
import {
  ANIMATION_PRESETS,
  ARABIC_FONTS,
  getLibraryElement,
  HIGHLIGHT_EFFECTS,
  TEXT_STYLE_PRESETS,
  TRANSLATION_FONTS,
  FONT_CATALOG,
  type Scene,
  type TextStyle,
} from '@quran-reels/scene';

/**
 * Inspector for the layer selected on the canvas. Every control writes the same fields the
 * scene engine reads, so changes appear instantly in the preview and identically in the MP4.
 *
 * Sizes are in design units (canvas short side = 288). The hint shows the real pixel size
 * in a 1080-wide export so creators can reason in familiar numbers.
 */

export interface TextLayerPatch {
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: number;
  italic?: boolean;
  color?: string;
  lineHeight?: number;
  letterSpacing?: number;
  strokeWidth?: number;
  strokeColor?: string;
  shadow?: boolean;
  glow?: number;
  glowColor?: string;
  gradient?: [string, string] | null;
  panel?: { color: string; opacity: number; radius: number; padding: number } | null;
  opacity?: number;
  rotation?: number;
  widthPct?: number;
  align?: 'left' | 'center' | 'right';
  stylePreset?: string;
}

interface Props {
  scene: Scene;
  selectedId: string;
  /** For text layers (arabic / translation / custom text clip). */
  onTextChange: (id: string, patch: TextLayerPatch) => void;
  onHighlightChange: (patch: { highlightEffect?: string; highlightColor?: string; autoWordHighlight?: boolean }) => void;
  onElementChange: (elementId: string, patch: Record<string, unknown>) => void;
  onBadgeChange: (patch: { scale?: number; color?: string; textColor?: string }) => void;
  onClipChange: (clipId: string, patch: Record<string, unknown>) => void;
  clipText?: string;
}

const LABEL = 'mb-1 flex items-center justify-between text-[11px] text-[#AAB5C3]';
const INPUT = 'w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2 py-1.5 text-xs text-[#F5F1E8]';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2.5 rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/60 p-2.5">
      <h4 className="text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A]">{title}</h4>
      {children}
    </section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = '',
  hint,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  hint?: string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className={LABEL}>
        <span>{label}</span>
        <span className="flex items-center gap-1">
          {hint && <span className="text-[9px] text-[#6B7A8C]">{hint}</span>}
          <input
            type="number"
            value={Number(value.toFixed(2))}
            min={min}
            max={max}
            step={step}
            onChange={(e) => {
              const v = Number(e.target.value);
              if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
            }}
            className="w-14 rounded border border-[#D4AF6A]/25 bg-[#07111F] px-1 py-0.5 text-right font-mono text-[10px] text-[#F5F1E8]"
            aria-label={`${label} value`}
          />
          <span className="text-[10px]">{suffix}</span>
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#D4AF6A]"
        aria-label={label}
      />
    </label>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hex = /^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff';
  return (
    <label className="flex items-center justify-between gap-2 text-[11px] text-[#AAB5C3]">
      <span>{label}</span>
      <span className="flex items-center gap-1.5">
        <input type="color" value={hex} onChange={(e) => onChange(e.target.value)} className="h-6 w-8 cursor-pointer rounded border border-[#D4AF6A]/30 bg-transparent" aria-label={label} />
        <input value={value} onChange={(e) => onChange(e.target.value)} className="w-20 rounded border border-[#D4AF6A]/25 bg-[#07111F] px-1.5 py-0.5 font-mono text-[10px] text-[#F5F1E8]" aria-label={`${label} hex`} />
      </span>
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between text-[11px] text-[#D5DCE6]">
      {label}
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-[#0D806A]" />
    </label>
  );
}

function px1080(units: number): string {
  return `≈${Math.round(units * (1080 / 288))}px @1080`;
}

export function TextControls({
  style,
  fonts,
  onChange,
}: {
  style: TextStyle;
  fonts: typeof FONT_CATALOG;
  onChange: (patch: TextLayerPatch) => void;
}) {
  return (
    <>
      <Group title="Font & Size">
        <select value={style.fontFamily} onChange={(e) => onChange({ fontFamily: e.target.value })} className={INPUT} aria-label="Font family" style={{ fontFamily: `'${style.fontFamily}'` }}>
          {fonts.map((f) => (
            <option key={f.family} value={f.family} style={{ fontFamily: `'${f.family}'` }}>
              {f.label}
            </option>
          ))}
        </select>
        <div className="flex gap-1">
          <button type="button" aria-pressed={style.fontWeight >= 700} onClick={() => onChange({ fontWeight: style.fontWeight >= 700 ? 400 : 700 })} className={`rounded-lg border p-1.5 ${style.fontWeight >= 700 ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F7E3A3]' : 'border-[#D4AF6A]/25 text-[#AAB5C3]'}`} title="Bold">
            <Bold className="h-3.5 w-3.5" />
          </button>
          <button type="button" aria-pressed={style.italic} onClick={() => onChange({ italic: !style.italic })} className={`rounded-lg border p-1.5 ${style.italic ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F7E3A3]' : 'border-[#D4AF6A]/25 text-[#AAB5C3]'}`} title="Italic">
            <Italic className="h-3.5 w-3.5" />
          </button>
          {(['left', 'center', 'right'] as const).map((a) => (
            <button key={a} type="button" aria-pressed={style.align === a} onClick={() => onChange({ align: a })} className={`flex-1 rounded-lg border px-1 text-[10px] capitalize ${style.align === a ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F7E3A3]' : 'border-[#D4AF6A]/25 text-[#AAB5C3]'}`}>
              {a}
            </button>
          ))}
        </div>
        <Slider label="Font size" value={style.fontSize} min={4} max={160} step={0.5} hint={px1080(style.fontSize)} onChange={(v) => onChange({ fontSize: v })} />
        <Slider label="Line height" value={style.lineHeight} min={0.8} max={4} step={0.05} onChange={(v) => onChange({ lineHeight: v })} />
        <Slider label="Letter spacing" value={style.letterSpacing} min={-5} max={20} step={0.1} onChange={(v) => onChange({ letterSpacing: v })} />
        <Slider label="Text box width" value={style.widthPct} min={10} max={100} suffix="%" onChange={(v) => onChange({ widthPct: v })} />
      </Group>

      <Group title="Style Presets">
        <div className="grid grid-cols-2 gap-1">
          {TEXT_STYLE_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange({ stylePreset: p.id, color: p.color, strokeWidth: p.strokeWidth, strokeColor: p.strokeColor, shadow: p.shadow, glow: p.glow, glowColor: p.glowColor, gradient: p.gradient ?? null, panel: p.panel ?? null })}
              className="truncate rounded-lg border border-[#D4AF6A]/20 bg-[#101C2C] px-2 py-1.5 text-[10px] font-semibold hover:border-[#D4AF6A]/60"
              style={{
                color: p.gradient ? p.gradient[0] : (p.color ?? '#F5F1E8'),
                textShadow: p.glow ? `0 0 6px ${p.glowColor}` : undefined,
                WebkitTextStroke: p.strokeWidth ? `0.5px ${p.strokeColor}` : undefined,
                background: p.panel ? p.panel.color : undefined,
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </Group>

      <Group title="Colour & Effects">
        <ColorField label="Text colour" value={style.color} onChange={(v) => onChange({ color: v, gradient: null })} />
        <Toggle label="Gradient fill" checked={Boolean(style.gradient)} onChange={(v) => onChange({ gradient: v ? ['#FFF1C1', '#C8962E'] : null })} />
        {style.gradient && (
          <>
            <ColorField label="Gradient top" value={style.gradient[0]} onChange={(v) => onChange({ gradient: [v, style.gradient![1]] })} />
            <ColorField label="Gradient bottom" value={style.gradient[1]} onChange={(v) => onChange({ gradient: [style.gradient![0], v] })} />
          </>
        )}
        <Slider label="Outline" value={style.strokeWidth} min={0} max={6} step={0.1} onChange={(v) => onChange({ strokeWidth: v })} />
        {style.strokeWidth > 0 && <ColorField label="Outline colour" value={style.strokeColor} onChange={(v) => onChange({ strokeColor: v })} />}
        <Toggle label="Drop shadow" checked={style.shadow} onChange={(v) => onChange({ shadow: v })} />
        <Slider label="Glow" value={style.glow} min={0} max={60} step={1} onChange={(v) => onChange({ glow: v })} />
        {style.glow > 0 && <ColorField label="Glow colour" value={style.glowColor} onChange={(v) => onChange({ glowColor: v })} />}
        <Toggle label="Background panel" checked={Boolean(style.panel)} onChange={(v) => onChange({ panel: v ? { color: '#07111F', opacity: 0.55, radius: 10, padding: 8 } : null })} />
        {style.panel && (
          <>
            <ColorField label="Panel colour" value={style.panel.color} onChange={(v) => onChange({ panel: { ...style.panel!, color: v } })} />
            <Slider label="Panel opacity" value={style.panel.opacity} min={0} max={1} step={0.05} onChange={(v) => onChange({ panel: { ...style.panel!, opacity: v } })} />
            <Slider label="Corner radius" value={style.panel.radius} min={0} max={40} onChange={(v) => onChange({ panel: { ...style.panel!, radius: v } })} />
          </>
        )}
      </Group>

      <Group title="Transform">
        <Slider label="Rotation" value={style.rotation} min={-180} max={180} suffix="°" onChange={(v) => onChange({ rotation: v })} />
        <Slider label="Opacity" value={style.opacity} min={0} max={1} step={0.05} onChange={(v) => onChange({ opacity: v })} />
        <button type="button" onClick={() => onChange({ rotation: 0, opacity: 1 })} className="inline-flex items-center gap-1 text-[10px] text-[#AAB5C3] hover:text-[#F5F1E8]">
          <RotateCcw className="h-3 w-3" /> Reset transform
        </button>
      </Group>
    </>
  );
}

function AnimSelect({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-[11px] text-[#AAB5C3]">
      {label}
      <select value={value} onChange={(e) => onChange(e.target.value)} className={`${INPUT} mt-1`}>
        {ANIMATION_PRESETS.map((a) => (
          <option key={a.id} value={a.id}>
            {a.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ScenePropertiesPanel({
  scene,
  selectedId,
  onTextChange,
  onHighlightChange,
  onElementChange,
  onBadgeChange,
  onClipChange,
  clipText,
}: Props) {
  const title =
    selectedId === 'arabic'
      ? 'Arabic Quran Text'
      : selectedId === 'translation'
        ? 'Translation'
        : selectedId === 'ayahBadge'
          ? 'Ayah Number Badge'
          : selectedId.startsWith('clip:')
            ? 'Text Layer'
            : 'Element';

  return (
    <div className="space-y-2.5" aria-label={`${title} properties`}>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[#F5F1E8]">{title}</h3>
        <span className="rounded-full border border-[#0D806A]/50 bg-[#0D806A]/15 px-2 py-0.5 text-[9px] font-semibold text-[#6ee7b7]">
          WYSIWYG · renders identically
        </span>
      </div>

      {selectedId === 'arabic' && (
        <>
          <p className="rounded-lg border border-[#D4AF6A]/20 bg-[#D4AF6A]/5 p-2 text-[10px] text-[#D5DCE6]">
            Canonical Quran text is locked. You can style it, but the words themselves cannot be edited.
          </p>
          <Group title="Word Highlight (Sync)">
            <Toggle label="Word-by-word highlight" checked={scene.arabic.autoWordHighlight} onChange={(v) => onHighlightChange({ autoWordHighlight: v })} />
            <div className="grid grid-cols-3 gap-1">
              {HIGHLIGHT_EFFECTS.map((h) => (
                <button key={h.id} type="button" onClick={() => onHighlightChange({ highlightEffect: h.id })} className={`rounded-lg border px-1 py-1 text-[10px] ${scene.arabic.highlightEffect === h.id ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#F7E3A3]' : 'border-[#D4AF6A]/20 text-[#AAB5C3]'}`}>
                  {h.label}
                </button>
              ))}
            </div>
            <ColorField label="Highlight colour" value={scene.arabic.highlightColor} onChange={(v) => onHighlightChange({ highlightColor: v })} />
          </Group>
          <TextControls style={scene.arabic.style} fonts={ARABIC_FONTS} onChange={(p) => onTextChange('arabic', p)} />
        </>
      )}

      {selectedId === 'translation' && (
        <TextControls style={scene.translation.style} fonts={TRANSLATION_FONTS} onChange={(p) => onTextChange('translation', p)} />
      )}

      {selectedId.startsWith('clip:') &&
        (() => {
          const clip = scene.customTexts.find((c) => c.id === selectedId.slice(5));
          if (!clip) return null;
          return (
            <>
              <Group title="Text">
                <textarea
                  value={clipText ?? clip.text}
                  onChange={(e) => onClipChange(clip.id, { customText: e.target.value.slice(0, 500) })}
                  rows={3}
                  dir="auto"
                  className={INPUT}
                  aria-label="Text content"
                />
              </Group>
              <Group title="Animation">
                <AnimSelect label="In" value={clip.animIn} onChange={(v) => onClipChange(clip.id, { animIn: v })} />
                <AnimSelect label="Out" value={clip.animOut} onChange={(v) => onClipChange(clip.id, { animOut: v })} />
              </Group>
              <TextControls style={clip.style} fonts={FONT_CATALOG} onChange={(p) => onTextChange(selectedId, p)} />
            </>
          );
        })()}

      {selectedId === 'ayahBadge' && (
        <Group title="Badge">
          <Slider label="Size" value={scene.ayahBadge.scale} min={0.2} max={6} step={0.05} suffix="×" onChange={(v) => onBadgeChange({ scale: v })} />
          <ColorField label="Medallion colour" value={scene.ayahBadge.color} onChange={(v) => onBadgeChange({ color: v })} />
          <ColorField label="Number colour" value={scene.ayahBadge.textColor} onChange={(v) => onBadgeChange({ textColor: v })} />
        </Group>
      )}

      {selectedId.startsWith('el:') &&
        (() => {
          const el = scene.elements.find((e) => e.id === selectedId.slice(3));
          if (!el) return null;
          const lib = el.type === 'library' ? getLibraryElement(el.assetKey) : undefined;
          return (
            <>
              {el.type === 'text' && el.text && (
                <Group title="Text">
                  <textarea
                    value={el.text.content}
                    onChange={(e) => onElementChange(el.id, { text: e.target.value.slice(0, 500) })}
                    rows={3}
                    dir="auto"
                    className={`${INPUT} resize-y`}
                    aria-label="Text content"
                  />
                  <TextControls
                    style={el.text.style}
                    fonts={FONT_CATALOG}
                    onChange={(p) => onElementChange(el.id, { textStyle: { ...el.text!.style, ...Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) } })}
                  />
                </Group>
              )}
              {el.type === 'timer' && (
                <Group title="Timer style">
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['elapsed', 'Elapsed 0:12 / 1:00'],
                        ['remaining', 'Countdown -0:48'],
                        ['ring', 'Progress ring'],
                        ['bar', 'Progress bar'],
                        ['ayah-counter', 'Ayah 2 / 7'],
                      ] as const
                    ).map(([v, l]) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => onElementChange(el.id, { variant: v })}
                        className={`rounded-lg border px-2 py-1.5 text-left text-[10px] ${el.variant === v ? 'border-[#D4AF6A] bg-[#D4AF6A]/15 text-[#F5F1E8]' : 'border-white/10 text-[#AAB5C3] hover:border-[#D4AF6A]/50'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </Group>
              )}
              <Group title={el.type === 'text' ? 'Box' : el.type === 'timer' ? 'Timer' : lib?.label ?? 'Element'}>
                <ColorField label="Colour" value={el.color} onChange={(v) => onElementChange(el.id, { color: v })} />
                <Slider label="Size" value={el.scale} min={0.05} max={12} step={0.05} suffix="×" onChange={(v) => onElementChange(el.id, { scale: v })} />
                <Slider label="Rotation" value={el.rotation} min={-180} max={180} suffix="°" onChange={(v) => onElementChange(el.id, { rotation: v })} />
                <Slider label="Opacity" value={el.opacity} min={0} max={1} step={0.05} onChange={(v) => onElementChange(el.id, { opacity: v })} />
                <button type="button" onClick={() => onElementChange(el.id, { flipX: !el.flipX })} className="inline-flex items-center gap-1 rounded-lg border border-[#D4AF6A]/25 px-2 py-1 text-[10px] text-[#D5DCE6] hover:border-[#D4AF6A]">
                  <FlipHorizontal className="h-3 w-3" /> Flip horizontally
                </button>
              </Group>
              <Group title="Timing & Animation">
                <AnimSelect label="Entrance" value={el.animIn} onChange={(v) => onElementChange(el.id, { animIn: v })} />
                <Slider label="Appears at" value={(el.startMs ?? 0) / 1000} min={0} max={scene.durationMs / 1000} step={0.1} suffix="s" onChange={(v) => onElementChange(el.id, { startMs: Math.round(v * 1000) })} />
                <Slider label="Disappears at" value={(el.endMs ?? scene.durationMs) / 1000} min={0} max={scene.durationMs / 1000} step={0.1} suffix="s" onChange={(v) => onElementChange(el.id, { endMs: Math.round(v * 1000) })} />
              </Group>
            </>
          );
        })()}
    </div>
  );
}
