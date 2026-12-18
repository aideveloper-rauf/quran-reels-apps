const CATEGORY_IMAGE_MAP: Record<string, string> = {
  dark_luxury: '/images/tpl-night-moon.jpg',
  classic: '/images/hero-arch-mosque.jpg',
  modern: '/images/phone-sunrise.jpg',
  cinematic_nature: '/images/tpl-waterfall.jpg',
  nature: '/images/tpl-waterfall.jpg',
  mosque_architecture: '/images/hero-mosque.jpg',
  masjid: '/images/tpl-kaaba.jpg',
  minimal_arabic: '/images/tpl-desert.jpg',
  minimal: '/images/tpl-desert.jpg',
  reflection_inspiration: '/images/tpl-blossom.jpg',
  gardens: '/images/tpl-blossom.jpg',
  sea_sky: '/images/phone-sunrise.jpg',
};

const FALLBACK_IMAGES = [
  '/images/tpl-night-moon.jpg',
  '/images/hero-arch-mosque.jpg',
  '/images/tpl-desert.jpg',
  '/images/tpl-waterfall.jpg',
  '/images/tpl-kaaba.jpg',
  '/images/tpl-blossom.jpg',
  '/images/phone-sunrise.jpg',
  '/images/hero-mosque.jpg',
];

export function getTemplatePreviewImage(templateId: string | null | undefined, category?: string): string {
  if (category) {
    const key = category.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    if (CATEGORY_IMAGE_MAP[key]) return CATEGORY_IMAGE_MAP[key];
  }
  if (!templateId) return '/images/tpl-night-moon.jpg';
  let hash = 0;
  for (let i = 0; i < templateId.length; i++) {
    hash = (hash * 31 + templateId.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_IMAGES[hash % FALLBACK_IMAGES.length];
}

export interface CuratedBackgroundItem {
  id: string;
  name: string;
  category: 'Masjid' | 'Nature' | 'Night' | 'Luxury';
  imageUrl?: string;
  gradientCss?: string;
}

export const CURATED_BACKGROUNDS: CuratedBackgroundItem[] = [
  { id: 'bg-kaaba', name: 'Makkah Sanctuary', category: 'Masjid', imageUrl: '/images/tpl-kaaba.jpg' },
  { id: 'bg-mosque-hero', name: 'Sunset Masjid Dome', category: 'Masjid', imageUrl: '/images/hero-mosque.jpg' },
  { id: 'bg-arch-mosque', name: 'Golden Arch Courtyard', category: 'Masjid', imageUrl: '/images/hero-arch-mosque.jpg' },
  { id: 'bg-rehal', name: 'Sacred Quran Rehal', category: 'Luxury', imageUrl: '/images/quran-rehal.jpg' },
  { id: 'bg-night-moon', name: 'Crescent Night Sky', category: 'Night', imageUrl: '/images/tpl-night-moon.jpg' },
  { id: 'bg-desert', name: 'Tahajjud Desert Stars', category: 'Night', imageUrl: '/images/tpl-desert.jpg' },
  { id: 'bg-waterfall', name: 'Emerald Waterfall', category: 'Nature', imageUrl: '/images/tpl-waterfall.jpg' },
  { id: 'bg-blossom', name: 'Serene Dawn Blossom', category: 'Nature', imageUrl: '/images/tpl-blossom.jpg' },
  { id: 'bg-sunrise', name: 'Fajr Ocean Horizon', category: 'Nature', imageUrl: '/images/phone-sunrise.jpg' },
  {
    id: 'bg-grad-midnight-gold',
    name: 'Midnight Navy & Gold',
    category: 'Luxury',
    gradientCss: 'radial-gradient(circle at 50% 25%, #162945 0%, #07111F 65%, #030811 100%)',
  },
  {
    id: 'bg-grad-emerald',
    name: 'Emerald Sanctuary Glow',
    category: 'Luxury',
    gradientCss: 'radial-gradient(circle at 50% 30%, #0D806A 0%, #092727 55%, #050D17 100%)',
  },
  {
    id: 'bg-grad-sapphire',
    name: 'Deep Sapphire Night',
    category: 'Night',
    gradientCss: 'linear-gradient(160deg, #0b1e3b 0%, #061021 55%, #02060d 100%)',
  },
  {
    id: 'bg-grad-crimson',
    name: 'Royal Ruby Velvet',
    category: 'Luxury',
    gradientCss: 'radial-gradient(circle at 50% 28%, #5b1829 0%, #1c0b16 60%, #070a12 100%)',
  },
  {
    id: 'bg-grad-amethyst',
    name: 'Amethyst Dusk',
    category: 'Night',
    gradientCss: 'linear-gradient(175deg, #2d1b4e 0%, #131129 55%, #070b14 100%)',
  },
  {
    id: 'bg-grad-olive',
    name: 'Madinah Olive Dusk',
    category: 'Nature',
    gradientCss: 'radial-gradient(circle at 50% 22%, #244234 0%, #0c1a17 65%, #050b0e 100%)',
  },
  {
    id: 'bg-grad-obsidian',
    name: 'Pure Obsidian Minimal',
    category: 'Luxury',
    gradientCss: 'linear-gradient(180deg, #111827 0%, #05080f 100%)',
  },
];

export function formatTemplateCategory(category: string): string {
  if (!category || category.toLowerCase() === 'all') return 'All';
  return category
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
