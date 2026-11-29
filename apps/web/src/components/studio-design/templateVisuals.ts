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

export function formatTemplateCategory(category: string): string {
  if (!category || category.toLowerCase() === 'all') return 'All';
  return category
    .split(/[_-]+/)
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
}
