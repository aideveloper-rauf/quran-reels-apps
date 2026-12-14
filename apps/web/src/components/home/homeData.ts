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

export type FaqTopic = 'read' | 'learn' | 'create' | 'trust';

export interface FaqItem {
  id: string;
  topic: FaqTopic;
  question: string;
  answer: string;
}

export const FAQ_TOPICS: Array<{ key: FaqTopic | 'all'; label: string }> = [
  { key: 'all', label: 'All questions' },
  { key: 'read', label: 'Read & listen' },
  { key: 'learn', label: 'Learn' },
  { key: 'create', label: 'Create videos' },
  { key: 'trust', label: 'Trust & free' },
];

/** Answers describe what the site really does; they also feed the FAQPage data for search and AI answers. */
export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-read-online',
    topic: 'read',
    question: 'Can I read and listen to the Quran online for free without an account?',
    answer:
      'Yes. All 114 surahs can be read and listened to free on Quran Studio, with no sign-in and no ads. Open the home page or the Quran Listen & Read page, choose a surah and press play.',
  },
  {
    id: 'faq-word-by-word',
    topic: 'read',
    question: 'Does the Quran reader highlight each word as it is recited?',
    answer:
      'Yes. Choose Word by Word to see every Arabic word highlighted in time with the recitation, or Ayah by Ayah to follow verse by verse. Tap any word or ayah number to listen from that point.',
  },
  {
    id: 'faq-reciters',
    topic: 'read',
    question: 'Which reciters and translations are available?',
    answer:
      'You can listen to well-known reciters such as Mishary Rashid Alafasy, Mahmoud Khalil Al-Husary and Mohamed Siddiq Al-Minshawi, and read translations in many languages, including English, Tamil, Sinhala, Urdu, Indonesian, French, Turkish and Bengali, plus tafsir such as Ibn Kathir.',
  },
  {
    id: 'faq-download',
    topic: 'read',
    question: 'Can I download a surah recitation as MP3?',
    answer:
      'Yes. Press Download under Quick Actions to save the whole surah recitation by the reciter you selected as an MP3 file.',
  },
  {
    id: 'faq-memorize',
    topic: 'read',
    question: 'Can I use Quran Studio to memorize the Quran (hifz)?',
    answer:
      'Yes. The full reader has a memorization mode that repeats each ayah as many times as you choose and can hide the text to test yourself, plus repeat-ayah, repeat-range, speed control, bookmarks and a sleep timer.',
  },
  {
    id: 'faq-languages',
    topic: 'read',
    question: 'Is Quran Studio available in Arabic and other languages?',
    answer:
      'Yes. The website can be shown in Arabic (right to left) or English, with its menus also in Urdu, Indonesian, Turkish and French. Quran translations are available in many more languages, and the Arabic Quran text is always the original.',
  },
  {
    id: 'faq-app',
    topic: 'read',
    question: 'Is there a free Quran Studio app?',
    answer:
      'Yes. Quran Studio works in any browser and can be installed on your phone or computer like an app: open the site and choose Install (or Add to Home Screen). It is free, with no ads.',
  },
  {
    id: 'faq-hadith',
    topic: 'learn',
    question: 'Can I read hadith on Quran Studio?',
    answer:
      "Yes. The Hadith Library has Sahih al-Bukhari, Sahih Muslim, Jami' at-Tirmidhi, Sunan Abu Dawud, Sunan Ibn Majah, Sunan an-Nasa'i, Mishkat al-Masabih and more in Arabic, with translations in English, Urdu, Tamil, Bengali, Indonesian, Turkish, French and Russian for many books. You can also search hadith by meaning.",
  },
  {
    id: 'faq-duas',
    topic: 'learn',
    question: 'Does Quran Studio have duas and daily adhkar?',
    answer:
      'Yes. Daily Adhkar has the morning, evening, after-prayer and sleep remembrances, and the Dua Library has authentic duas for every situation, each with the Arabic, transliteration, meaning and source reference, plus a tasbeeh counter.',
  },
  {
    id: 'faq-kids',
    topic: 'learn',
    question: 'Is there Quran learning for kids?',
    answer:
      "Yes. Children's Quran has the short surahs to listen to and memorise and everyday duas for children, and the Islamic Quiz is a fun way for the whole family to test what they know.",
  },
  {
    id: 'faq-create-video',
    topic: 'create',
    question: 'How do I make a Quran video for TikTok, Reels or YouTube Shorts?',
    answer:
      'Open the Creator Studio and sign in free. Choose the surah and ayahs, pick a reciter or upload your own recitation, choose a background and style, check the word timing, then export a vertical 9:16 MP4 ready to post.',
  },
  {
    id: 'faq-formats',
    topic: 'create',
    question: 'What video formats and length are supported?',
    answer:
      'The studio exports vertical 9:16 MP4 videos (1080×1920, H.264 video, AAC audio) between 30 seconds and 3 minutes (180 seconds), ready for Instagram Reels, TikTok, Facebook Reels, YouTube Shorts, and Snapchat Spotlight.',
  },
  {
    id: 'faq-uploads',
    topic: 'create',
    question: 'Can I upload my own recitation, video or images?',
    answer:
      'Yes. You can choose from our built-in reciter library or upload your own audio recitation, vertical video clips, and background images directly to private temporary storage.',
  },
  {
    id: 'faq-authentic',
    topic: 'trust',
    question: 'Is the Quran text authentic and accurate?',
    answer:
      'Yes. Canonical Quranic Arabic is served strictly read-only from our versioned, approved Uthmani database (e.g., Tanzil Uthmani). AI never generates, rewrites, or autocorrects Quranic Arabic, and every export must pass a deterministic verification gate.',
  },
  {
    id: 'faq-free',
    topic: 'trust',
    question: 'Is it really free?',
    answer:
      'Yes. Quran Studio is a 100% free public service. To keep the platform sustainable for everyone worldwide, uploads and rendered exports use temporary 24-hour storage with fair-use limits.',
  },
];
