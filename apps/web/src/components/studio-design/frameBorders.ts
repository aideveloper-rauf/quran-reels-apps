import type { ProjectDesignConfig } from '@quran-reels/shared-types';

export type FrameBorderId = NonNullable<ProjectDesignConfig['layout']>['frameBorder'];

export const FRAME_BORDER_OPTIONS: Array<{
  value: FrameBorderId;
  label: string;
  sublabel: string;
}> = [
  { value: 'none', label: 'None (Full Bleed)', sublabel: 'No border frame' },
  { value: 'gold-thin', label: 'Thin Gold Frame', sublabel: 'Classic 1px gold line' },
  { value: 'islamic-arch', label: 'Islamic Arch', sublabel: 'Curved Mihrab top arch' },
  { value: 'double-line', label: 'Royal Double Line', sublabel: 'Double golden border' },
  { value: 'ornate-corner', label: 'Ornate Corner', sublabel: 'Gold corners & inner ring' },
  { value: 'classic-frame', label: 'Classic Manuscript', sublabel: 'Mushaf style frame' },
  { value: 'modern-minimal', label: 'Modern Minimal', sublabel: 'Clean frosted edge' },
  { value: 'glass-bezel', label: 'Glassmorphic Bezel', sublabel: 'Translucent glass rim' },
  { value: 'arabesque-gold', label: 'Arabesque Gold', sublabel: 'Thick gilded border' },
  { value: 'emerald-glow', label: 'Emerald Glow', sublabel: 'Luminous emerald rim' },
  { value: 'royal-double', label: 'Royal Double Arch', sublabel: 'Double arched frame' },
  { value: 'calligraphy-arch', label: 'Calligraphy Arch', sublabel: 'Tall pointed arch' },
  { value: 'mihrab-dome', label: 'Mihrab Dome', sublabel: 'Mosque dome silhouette' },
  { value: 'octagon-star', label: 'Octagon Starlight', sublabel: 'Geometric beveled frame' },
  { value: 'crescent-crest', label: 'Crescent Crest', sublabel: 'Night sky gold rim' },
  { value: 'vintage-parchment', label: 'Vintage Parchment', sublabel: 'Warm antique border' },
  { value: 'neon-teal', label: 'Neon Teal', sublabel: 'Vibrant teal accent' },
  { value: 'sapphire-edge', label: 'Sapphire Edge', sublabel: 'Deep blue crystal rim' },
  { value: 'ruby-velvet', label: 'Ruby Velvet', sublabel: 'Crimson luxury frame' },
  { value: 'amethyst-royal', label: 'Amethyst Royal', sublabel: 'Violet regal frame' },
  { value: 'dotted-gold', label: 'Dotted Gold', sublabel: 'Fine dotted ornament' },
  { value: 'dashed-safe', label: 'Dashed Editorial', sublabel: 'Subtle dashed border' },
];

export function getFrameBorderClass(border: FrameBorderId | undefined): string {
  switch (border) {
    case 'none':
      return '';
    case 'islamic-arch':
      return 'rounded-t-full border border-[#D4AF6A]/55';
    case 'double-line':
      return 'rounded-2xl border-2 border-double border-[#D4AF6A]/65';
    case 'ornate-corner':
      return 'rounded-xl border-2 border-[#D4AF6A]/50 ring-1 ring-inset ring-[#D4AF6A]/30';
    case 'classic-frame':
      return 'rounded-lg border-[3px] border-double border-[#D4AF6A]/70 shadow-[inset_0_0_16px_rgba(212,175,106,0.2)]';
    case 'modern-minimal':
      return 'rounded-2xl border border-white/25';
    case 'glass-bezel':
      return 'rounded-3xl border-2 border-white/30 shadow-[inset_0_0_24px_rgba(255,255,255,0.12)]';
    case 'arabesque-gold':
      return 'rounded-2xl border-[3px] border-[#D4AF6A]/75 shadow-[0_0_20px_rgba(212,175,106,0.25)]';
    case 'emerald-glow':
      return 'rounded-2xl border-2 border-[#0D806A]/80 shadow-[0_0_22px_rgba(13,128,106,0.45)]';
    case 'royal-double':
      return 'rounded-t-full border-[3px] border-double border-[#D4AF6A]/70';
    case 'calligraphy-arch':
      return 'rounded-t-[120px] rounded-b-xl border-2 border-[#D4AF6A]/60';
    case 'mihrab-dome':
      return 'rounded-t-[999px] rounded-b-2xl border-2 border-[#D4AF6A]/65 shadow-[inset_0_0_20px_rgba(212,175,106,0.18)]';
    case 'octagon-star':
      return 'rounded-3xl border-2 border-[#D4AF6A]/55 ring-2 ring-inset ring-[#0D806A]/40';
    case 'crescent-crest':
      return 'rounded-2xl border border-[#D4AF6A]/60 shadow-[inset_0_0_30px_rgba(212,175,106,0.18)]';
    case 'vintage-parchment':
      return 'rounded-lg border-2 border-amber-200/45 shadow-[inset_0_0_24px_rgba(245,158,11,0.15)]';
    case 'neon-teal':
      return 'rounded-2xl border-2 border-teal-400/75 shadow-[0_0_20px_rgba(45,212,191,0.4)]';
    case 'sapphire-edge':
      return 'rounded-2xl border-2 border-sky-400/70 shadow-[0_0_18px_rgba(56,189,248,0.35)]';
    case 'ruby-velvet':
      return 'rounded-2xl border-2 border-rose-400/70 shadow-[0_0_18px_rgba(244,63,94,0.35)]';
    case 'amethyst-royal':
      return 'rounded-2xl border-2 border-violet-400/70 shadow-[0_0_18px_rgba(167,139,250,0.35)]';
    case 'dotted-gold':
      return 'rounded-2xl border-2 border-dotted border-[#D4AF6A]/70';
    case 'dashed-safe':
      return 'rounded-2xl border border-dashed border-[#D4AF6A]/60';
    case 'gold-thin':
    default:
      return 'rounded-2xl border border-[#D4AF6A]/35';
  }
}
