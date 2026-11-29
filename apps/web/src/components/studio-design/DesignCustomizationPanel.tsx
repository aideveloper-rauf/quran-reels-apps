import { Music, Palette, Sparkles } from 'lucide-react';
import type { ProjectDesignConfig } from '@quran-reels/shared-types';

interface DesignCustomizationPanelProps {
  aspectRatio: '9:16' | '1:1' | '16:9';
  onChangeAspectRatio: (ratio: '9:16' | '1:1' | '16:9') => void;
  design: ProjectDesignConfig;
  onChangeDesign: (patch: Partial<ProjectDesignConfig>) => void;
}

const THEME_COLORS: Array<{
  id: ProjectDesignConfig['themeColor'];
  label: string;
  hex: string;
}> = [
  { id: 'gold', label: 'Gold', hex: '#D4AF6A' },
  { id: 'emerald', label: 'Emerald', hex: '#0D806A' },
  { id: 'teal', label: 'Teal', hex: '#14B8A6' },
  { id: 'sapphire', label: 'Sapphire', hex: '#3B82F6' },
  { id: 'ruby', label: 'Ruby', hex: '#E11D48' },
  { id: 'amethyst', label: 'Amethyst', hex: '#8B5CF6' },
];

const HIGHLIGHT_EFFECTS: Array<{
  id: ProjectDesignConfig['highlightEffect'];
  label: string;
}> = [
  { id: 'glow', label: 'Glow' },
  { id: 'fill', label: 'Fill' },
  { id: 'underline', label: 'Underline' },
  { id: 'box', label: 'Box' },
  { id: 'fade', label: 'Fade' },
];

export function DesignCustomizationPanel({
  aspectRatio,
  onChangeAspectRatio,
  design,
  onChangeDesign,
}: DesignCustomizationPanelProps) {
  return (
    <section
      aria-label="Design Customization"
      className="flex flex-col gap-3.5 rounded-2xl border border-[#D4AF6A]/30 bg-[#101C2C] p-3.5 lg:h-[560px] lg:overflow-y-auto"
    >
      <div className="flex items-center gap-2 border-b border-[#D4AF6A]/20 pb-2">
        <Palette className="h-4 w-4 text-[#D4AF6A]" />
        <h2 className="text-xs font-bold text-[#F5F1E8]">Design Customization</h2>
      </div>

      {/* Aspect Ratio */}
      <div>
        <span className="mb-1.5 block text-[11px] font-medium text-[#AAB5C3]">Aspect Ratio</span>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['9:16', '9:16', '(Reels)'],
              ['1:1', '1:1', '(Square)'],
              ['16:9', '16:9', '(Landscape)'],
            ] as const
          ).map(([val, title, sub]) => {
            const active = aspectRatio === val;
            return (
              <button
                key={val}
                type="button"
                onClick={() => onChangeAspectRatio(val)}
                className={`rounded-xl border px-2 py-2 text-center transition ${
                  active
                    ? 'border-[#D4AF6A] bg-[#0D806A]/20 text-[#F5F1E8]'
                    : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3] hover:border-[#D4AF6A]/45'
                }`}
              >
                <p className="text-xs font-bold">{title}</p>
                <p className="text-[9px] opacity-80">{sub}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Theme Color */}
      <div>
        <span className="mb-1.5 block text-[11px] font-medium text-[#AAB5C3]">Theme Color</span>
        <div className="flex flex-wrap items-center gap-2">
          {THEME_COLORS.map((c) => {
            const active = design.themeColor === c.id;
            return (
              <button
                key={c.id}
                type="button"
                aria-label={`Theme color ${c.label}`}
                onClick={() => onChangeDesign({ themeColor: c.id })}
                className={`h-7 w-7 rounded-full border-2 transition ${
                  active
                    ? 'scale-110 border-[#F5F1E8] ring-2 ring-[#D4AF6A]/60'
                    : 'border-transparent opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: c.hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Quran Text Style */}
      <div>
        <label htmlFor="quran-text-style" className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">
          Quran Text Style (Typography Only)
        </label>
        <select
          id="quran-text-style"
          value={design.quranTextStyle}
          onChange={(e) =>
            onChangeDesign({
              quranTextStyle: e.target.value as ProjectDesignConfig['quranTextStyle'],
            })
          }
          className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
        >
          <option value="uthmani-standard">Uthmani (Standard)</option>
          <option value="uthmani-bold">Uthmani Bold</option>
          <option value="classic-naskh">Classic Naskh</option>
        </select>
      </div>

      {/* Translation Style */}
      <div>
        <label htmlFor="translation-style" className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">
          Translation Style
        </label>
        <select
          id="translation-style"
          value={design.translationStyle}
          onChange={(e) =>
            onChangeDesign({
              translationStyle: e.target.value as ProjectDesignConfig['translationStyle'],
            })
          }
          className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
        >
          <option value="clean-modern">Clean Modern</option>
          <option value="italic-serif">Italic Serif</option>
          <option value="minimal-subtle">Minimal Subtle</option>
        </select>
      </div>

      {/* Word Highlight Effect */}
      <div>
        <span className="mb-1.5 flex items-center gap-1 text-[11px] font-medium text-[#AAB5C3]">
          <Sparkles className="h-3 w-3 text-[#D4AF6A]" />
          Word Highlight Effect
        </span>
        <div className="grid grid-cols-5 gap-1">
          {HIGHLIGHT_EFFECTS.map((eff) => {
            const active = design.highlightEffect === eff.id;
            return (
              <button
                key={eff.id}
                type="button"
                onClick={() => onChangeDesign({ highlightEffect: eff.id })}
                className={`rounded-lg border py-1.5 text-center text-[10px] font-semibold transition ${
                  active
                    ? 'border-[#D4AF6A] bg-[#D4AF6A]/20 text-[#D4AF6A]'
                    : 'border-[#D4AF6A]/20 bg-[#07111F] text-[#AAB5C3] hover:text-[#F5F1E8]'
                }`}
              >
                {eff.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Animation */}
      <div>
        <label htmlFor="design-animation" className="mb-1 block text-[11px] font-medium text-[#AAB5C3]">
          Animation
        </label>
        <select
          id="design-animation"
          value={design.animation}
          onChange={(e) =>
            onChangeDesign({
              animation: e.target.value as ProjectDesignConfig['animation'],
            })
          }
          className="w-full rounded-xl border border-[#D4AF6A]/25 bg-[#07111F] px-3 py-2 text-xs text-[#F5F1E8] focus:border-[#D4AF6A] focus:outline-none"
        >
          <option value="smooth-fade">Smooth Fade (Recommended)</option>
          <option value="gentle-slide">Gentle Slide</option>
          <option value="subtle-scale">Subtle Scale</option>
          <option value="none">None</option>
        </select>
      </div>

      {/* Background Audio Optional */}
      <div className="flex items-center justify-between rounded-xl border border-[#D4AF6A]/20 bg-[#07111F]/70 px-3 py-2 text-xs">
        <span className="flex items-center gap-2 text-[#F5F1E8]">
          <Music className="h-3.5 w-3.5 text-[#D4AF6A]" />
          Background Audio (Optional)
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={design.backgroundAudioEnabled}
          aria-label="Toggle Background Audio"
          onClick={() => onChangeDesign({ backgroundAudioEnabled: !design.backgroundAudioEnabled })}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
            design.backgroundAudioEnabled ? 'bg-[#0D806A]' : 'bg-[#1e2d40]'
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-[#F5F1E8] transition-transform ${
              design.backgroundAudioEnabled ? 'translate-x-4.5' : 'translate-x-1'
            }`}
          />
        </button>
      </div>
    </section>
  );
}
