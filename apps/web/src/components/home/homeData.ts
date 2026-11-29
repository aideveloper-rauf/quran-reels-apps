export interface TemplateCardSpec {
  id: string;
  templateId: string;
  name: string;
  surahNumber: number;
  ayahNumber: number;
  referenceLabel: string;
  translationFallback: string;
  durationLabel: string;
  imageUrl: string;
  gradientClass: string;
  accentColor: string;
}

export const TEMPLATE_CARDS: TemplateCardSpec[] = [
  {
    id: 'tpl-1',
    templateId: 'dark-luxury-v1',
    name: 'Golden Sunset Mosque',
    surahNumber: 1,
    ayahNumber: 2,
    referenceLabel: 'Surah Al-Fatihah (1:2)',
    translationFallback: 'All praise is for Allah, Lord of all worlds.',
    durationLabel: '0:30',
    imageUrl: '/images/hero-mosque.jpg',
    gradientClass: 'from-[#2A1B12] via-[#131C2E] to-[#07111F]',
    accentColor: '#D4AF6A',
  },
  {
    id: 'tpl-2',
    templateId: 'dark-luxury-v1',
    name: 'Crescent Night Sky',
    surahNumber: 57,
    ayahNumber: 4,
    referenceLabel: 'Surah Al-Hadid (57:4)',
    translationFallback: 'And He is with you wherever you are.',
    durationLabel: '0:45',
    imageUrl: '/images/tpl-night-moon.jpg',
    gradientClass: 'from-[#0D2136] via-[#0B1726] to-[#07111F]',
    accentColor: '#93C5FD',
  },
  {
    id: 'tpl-3',
    templateId: 'cinematic-nature-v1',
    name: 'Emerald Forest Falls',
    surahNumber: 2,
    ayahNumber: 153,
    referenceLabel: 'Surah Al-Baqarah (2:153)',
    translationFallback: 'Indeed, Allah is with the patient.',
    durationLabel: '0:30',
    imageUrl: '/images/tpl-waterfall.jpg',
    gradientClass: 'from-[#09382E] via-[#0A2224] to-[#07111F]',
    accentColor: '#34D399',
  },
  {
    id: 'tpl-4',
    templateId: 'dark-luxury-v1',
    name: 'Masjid Al-Haram Light',
    surahNumber: 94,
    ayahNumber: 6,
    referenceLabel: 'Surah Ash-Sharh (94:6)',
    translationFallback: 'So, indeed, with hardship comes ease.',
    durationLabel: '0:30',
    imageUrl: '/images/tpl-kaaba.jpg',
    gradientClass: 'from-[#2B2416] via-[#161D29] to-[#07111F]',
    accentColor: '#FBBF24',
  },
  {
    id: 'tpl-5',
    templateId: 'cinematic-nature-v1',
    name: 'Soft Dawn Reflection',
    surahNumber: 20,
    ayahNumber: 114,
    referenceLabel: 'Surah Ta-Ha (20:114)',
    translationFallback: 'My Lord, increase me in knowledge.',
    durationLabel: '0:30',
    imageUrl: '/images/tpl-blossom.jpg',
    gradientClass: 'from-[#2D1F33] via-[#181C2E] to-[#07111F]',
    accentColor: '#F9A8D4',
  },
  {
    id: 'tpl-6',
    templateId: 'dark-luxury-v1',
    name: 'Starlit Desert Horizon',
    surahNumber: 62,
    ayahNumber: 11,
    referenceLabel: 'Surah Al-Jumuah (62:11)',
    translationFallback: 'And Allah is the best of providers.',
    durationLabel: '0:30',
    imageUrl: '/images/phone-sunrise.jpg',
    gradientClass: 'from-[#241B12] via-[#121B28] to-[#07111F]',
    accentColor: '#D4AF6A',
  },
];

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-free',
    question: 'Is it really free?',
    answer:
      'Yes. AI Quran Reels Creator is a 100% free public service. To keep the platform sustainable for everyone worldwide, uploads and rendered exports use temporary 24-hour storage with fair-use limits.',
  },
  {
    id: 'faq-authentic',
    question: 'Is the Quran text authentic and accurate?',
    answer:
      'Yes. Canonical Quranic Arabic is served strictly read-only from our versioned, approved Uthmani database (e.g., Tanzil Uthmani). AI never generates, rewrites, or autocorrects Quranic Arabic, and every export must pass a deterministic verification gate.',
  },
  {
    id: 'faq-uploads',
    question: 'Can I upload my own recitation, video or images?',
    answer:
      'Yes. You can choose from our built-in reciter library or upload your own audio recitation, vertical video clips, and background images directly to private temporary storage.',
  },
  {
    id: 'faq-formats',
    question: 'What video formats and length are supported?',
    answer:
      'The studio exports vertical 9:16 MP4 videos (1080×1920, H.264 video, AAC audio) between 30 seconds and 3 minutes (180 seconds), ready for Instagram Reels, TikTok, Facebook Reels, YouTube Shorts, and Snapchat Spotlight.',
  },
];
