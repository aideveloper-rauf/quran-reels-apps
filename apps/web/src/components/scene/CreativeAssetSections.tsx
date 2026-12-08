import { useMemo, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import type { ProjectDesignConfig } from '@quran-reels/shared-types';
import {
  ELEMENT_LIBRARY,
  FILTER_PRESETS,
  filterCss,
  LOOK_PRESETS,
  TEXT_STYLE_PRESETS,
  TRANSITION_PRESETS,
  type LibraryElement,
  type LookPreset,
} from '@quran-reels/scene';

const CARD =
  'rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/80 text-[#F5F1E8] transition hover:border-[#D4AF6A]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF6A]';
const CARD_ACTIVE = 'rounded-xl border border-[#0D806A] bg-[#0D806A]/20 text-[#F5F1E8]';

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 mt-3 text-[11px] font-semibold uppercase tracking-wide text-[#D4AF6A] first:mt-0">{children}</p>;
}

export function LibraryPreview({ el, color = '#D4AF6A' }: { el: LibraryElement; color?: string }) {
  const vbH = (100 * el.aspect).toFixed(2);
  return (
    <svg
      viewBox={`0 0 100 ${vbH}`}
      className="max-h-10 w-full"
      style={{ color, overflow: 'visible' }}
      // Library SVG is static, trusted data bundled with the app (not user input).
      dangerouslySetInnerHTML={{ __html: el.svg.replace(/id="g"/g, `id="pv-${el.key}"`).replace(/url\(#g\)/g, `url(#pv-${el.key})`) }}
    />
  );
}

/* --------------------------------- Elements -------------------------------- */

export function ElementLibrarySection({
  accent,
  onAdd,
}: {
  accent: string;
  onAdd: (assetKey: string, label: string) => void;
}) {
  const [cat, setCat] = useState<'all' | LibraryElement['category']>('all');
  const [q, setQ] = useState('');
  const items = useMemo(
    () =>
      ELEMENT_LIBRARY.filter(
        (e) => (cat === 'all' || e.category === cat) && e.label.toLowerCase().includes(q.trim().toLowerCase()),
      ),
    [cat, q],
  );
  const cats: Array<['all' | LibraryElement['category'], string]> = [
    ['all', 'All'],
    ['ornament', 'Islamic'],
    ['shape', 'Shapes'],
    ['frame', 'Frames'],
    ['divider', 'Dividers'],
    ['sticker', 'Stickers'],
    ['icon', 'Icons'],
  ];
  return (
    <div>
      <SectionTitle>Shapes, Ornaments &amp; Stickers</SectionTitle>
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search elements…"
        aria-label="Search elements"
        className="mb-2 w-full rounded-lg border border-[#D4AF6A]/25 bg-[#07111F] px-2.5 py-1.5 text-xs text-[#F5F1E8] placeholder:text-[#6B7A8C]"
      />
      <div className="mb-2 flex flex-wrap gap-1">
        {cats.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setCat(id)}
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${cat === id ? 'bg-[#0D806A] text-white' : 'bg-[#101C2C] text-[#AAB5C3] hover:text-[#F5F1E8]'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {items.map((el) => (
          <button
            key={el.key}
            type="button"
            draggable
            onDragStart={(e) => e.dataTransfer.setData('application/x-qr-element', JSON.stringify({ key: el.key, label: el.label }))}
            onClick={() => onAdd(el.key, el.label)}
            title={`Add ${el.label}`}
            className={`${CARD} flex flex-col items-center gap-1 p-2`}
          >
            <div className="flex h-10 w-full items-center justify-center">
              <LibraryPreview el={el} color={accent} />
            </div>
            <span className="w-full truncate text-center text-[9px] text-[#AAB5C3]">{el.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ----------------------------------- Text ---------------------------------- */

export interface TextPreset {
  id: string;
  label: string;
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  stylePreset?: string;
  yPct: number;
}

export const TEXT_PRESETS: TextPreset[] = [
  { id: 'heading', label: 'Heading', text: 'Surah Al-Ikhlas', fontFamily: 'Playfair Display', fontSize: 22, fontWeight: 700, stylePreset: 'gold-gradient', yPct: 12 },
  { id: 'subtitle', label: 'Subtitle', text: 'Recited by …', fontFamily: 'Inter', fontSize: 12, stylePreset: 'soft-white', yPct: 18 },
  { id: 'caption', label: 'Caption Box', text: 'Share the reward', fontFamily: 'Poppins', fontSize: 12, fontWeight: 700, stylePreset: 'glass-panel', yPct: 84 },
  { id: 'arabic-title', label: 'Arabic Title', text: 'سورة الإخلاص', fontFamily: 'Aref Ruqaa', fontSize: 26, stylePreset: 'gold-glow', yPct: 12 },
  { id: 'dua', label: 'Du’a Card', text: 'رَبَّنَا تَقَبَّلْ مِنَّا', fontFamily: 'Amiri', fontSize: 18, stylePreset: 'parchment', yPct: 84 },
  { id: 'handle', label: 'Channel Handle', text: '@YourChannel', fontFamily: 'Montserrat', fontSize: 9, fontWeight: 700, stylePreset: 'soft-white', yPct: 94 },
];

export function TextPresetsSection({ onAdd }: { onAdd: (preset: TextPreset) => void }) {
  return (
    <div>
      <SectionTitle>Text Presets</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {TEXT_PRESETS.map((p) => {
          const style = TEXT_STYLE_PRESETS.find((s) => s.id === p.stylePreset);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => onAdd(p)}
              className={`${CARD} flex min-h-[54px] flex-col items-center justify-center gap-0.5 p-2`}
              title={`Add ${p.label}`}
            >
              <span
                dir="auto"
                className="max-w-full truncate"
                style={{
                  fontFamily: `'${p.fontFamily}', serif`,
                  fontWeight: p.fontWeight ?? 400,
                  fontSize: 14,
                  color: style?.gradient ? style.gradient[0] : (style?.color ?? '#F5F1E8'),
                  textShadow: style?.glow ? `0 0 8px ${style.glowColor}` : undefined,
                  background: style?.panel ? style.panel.color : undefined,
                  borderRadius: style?.panel ? 6 : undefined,
                  padding: style?.panel ? '1px 8px' : undefined,
                }}
              >
                {p.text}
              </span>
              <span className="text-[9px] text-[#AAB5C3]">{p.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---------------------------------- Looks ---------------------------------- */

export function LooksSection({ activeId, onApply }: { activeId?: string; onApply: (look: LookPreset) => void }) {
  return (
    <div>
      <SectionTitle>One-Click Looks</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {LOOK_PRESETS.map((look) => (
          <button
            key={look.id}
            type="button"
            onClick={() => onApply(look)}
            className={`${activeId === look.id ? CARD_ACTIVE : CARD} p-2 text-left`}
          >
            <span className="block truncate text-[13px]" dir="rtl" style={{ fontFamily: `'${look.arabicFont}', serif`, color: look.highlightColor }}>
              بِسْمِ ٱللَّهِ
            </span>
            <span className="block truncate text-[10px] font-semibold">{look.label}</span>
            <span className="block truncate text-[9px] text-[#AAB5C3]" style={{ fontFamily: `'${look.translationFont}', serif` }}>
              {look.arabicFont}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------- Transitions ------------------------------ */

export function TransitionsSection({
  design,
  onChange,
}: {
  design: ProjectDesignConfig;
  onChange: (patch: Partial<ProjectDesignConfig>) => void;
}) {
  const legacy =
    design.animation === 'none' ? 'cut' : design.animation === 'gentle-slide' ? 'slide-up' : design.animation === 'subtle-scale' ? 'zoom' : 'crossfade';
  const active = design.transition ?? legacy;
  const ms = design.transitionMs ?? 450;
  return (
    <div>
      <SectionTitle>Ayah Transitions</SectionTitle>
      <div className="grid grid-cols-2 gap-1.5">
        {TRANSITION_PRESETS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange({ transition: t.id })}
            className={`${active === t.id ? CARD_ACTIVE : CARD} flex items-center justify-between px-2.5 py-2 text-xs`}
          >
            <span className="font-semibold">{t.label}</span>
            {active === t.id && <CheckCircle2 className="h-3.5 w-3.5 text-[#34D399]" />}
          </button>
        ))}
      </div>
      <label className="mt-3 block text-[11px] text-[#AAB5C3]">
        Duration: <span className="font-mono text-[#F5F1E8]">{ms} ms</span>
        <input
          type="range"
          min={0}
          max={1500}
          step={50}
          value={ms}
          onChange={(e) => onChange({ transitionMs: Number(e.target.value) })}
          className="mt-1 w-full accent-[#D4AF6A]"
        />
      </label>
      <p className="mt-1 text-[10px] text-[#6B7A8C]">Applied between every Ayah and rendered frame-accurately in the MP4.</p>
    </div>
  );
}

/* ------------------------------ Effects & Filters --------------------------- */

export function EffectsSection({
  design,
  previewImage,
  onChange,
}: {
  design: ProjectDesignConfig;
  previewImage?: string | null;
  onChange: (patch: Partial<ProjectDesignConfig>) => void;
}) {
  const layout = design.layout;
  const setLayout = (patch: Partial<NonNullable<ProjectDesignConfig['layout']>>) =>
    onChange({ layout: { ...(layout as NonNullable<ProjectDesignConfig['layout']>), ...patch } });
  const activeFilter = design.filter ?? 'none';
  const thumb = previewImage && !previewImage.includes('gradient(') ? previewImage : null;
  return (
    <div>
      <SectionTitle>Colour Filters</SectionTitle>
      <div className="grid grid-cols-4 gap-1.5">
        {FILTER_PRESETS.map((f) => (
          <button
            key={f.id}
            type="button"
            onClick={() => onChange({ filter: f.id })}
            className={`${activeFilter === f.id ? CARD_ACTIVE : CARD} overflow-hidden p-0.5`}
            title={f.label}
          >
            <div
              className="h-10 w-full rounded-lg bg-gradient-to-br from-amber-700 via-sky-800 to-emerald-700 bg-cover bg-center"
              style={{ backgroundImage: thumb ? `url(${thumb})` : undefined, filter: filterCss(f) }}
            />
            <span className="block truncate py-0.5 text-center text-[9px]">{f.label}</span>
          </button>
        ))}
      </div>

      <SectionTitle>Background Effects</SectionTitle>
      <div className="space-y-2.5 rounded-xl border border-[#D4AF6A]/15 bg-[#07111F]/60 p-2.5">
        <label className="block text-[11px] text-[#AAB5C3]">
          Vignette <span className="font-mono text-[#F5F1E8]">{layout?.vignetteIntensity ?? 45}%</span>
          <input type="range" min={0} max={100} value={layout?.vignetteIntensity ?? 45} onChange={(e) => setLayout({ vignetteIntensity: Number(e.target.value) })} className="mt-1 w-full accent-[#D4AF6A]" />
        </label>
        <label className="block text-[11px] text-[#AAB5C3]">
          Background blur <span className="font-mono text-[#F5F1E8]">{layout?.backgroundBlur ?? 0}</span>
          <input type="range" min={0} max={20} step={0.5} value={layout?.backgroundBlur ?? 0} onChange={(e) => setLayout({ backgroundBlur: Number(e.target.value) })} className="mt-1 w-full accent-[#D4AF6A]" />
        </label>
        <label className="flex items-center justify-between text-[11px] text-[#D5DCE6]">
          Light particles
          <input type="checkbox" checked={Boolean(design.particlesEnabled)} onChange={(e) => onChange({ particlesEnabled: e.target.checked })} className="accent-[#0D806A]" />
        </label>
        <label className="flex items-center justify-between text-[11px] text-[#D5DCE6]">
          Safe-zone guides (editor only)
          <input type="checkbox" checked={Boolean(layout?.safeZoneGuides)} onChange={(e) => setLayout({ safeZoneGuides: e.target.checked })} className="accent-[#0D806A]" />
        </label>
      </div>
    </div>
  );
}

export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex items-center gap-1 rounded-lg bg-[#0D806A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0f967d]">
      <Plus className="h-3 w-3" /> {label}
    </button>
  );
}
