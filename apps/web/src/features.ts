/**
 * The platform's sections (docs/PUBLIC-PLATFORM-EXPANSION-PLAN.md). Navigation and homepage cards
 * are built from this list, so a section that is not ready yet is never a dead link: its address
 * shows an honest "coming soon" page until it goes live.
 *
 * A section goes live when it is listed in VITE_LIVE_FEATURES (comma-separated keys) at build time,
 * or when it is ready in code (`ready: true`).
 */
import type { LucideIcon } from 'lucide-react';
import {
  AudioLines,
  BookOpen,
  Feather,
  GraduationCap,
  Hand,
  Headphones,
  Layers,
  Mic,
  Music,
  Newspaper,
  ScrollText,
  Trophy,
  Users,
} from 'lucide-react';

export type FeatureKey =
  | 'quran'
  | 'listen'
  | 'adhkar'
  | 'duas'
  | 'manzil'
  | 'qiraat'
  | 'hadith'
  | 'news'
  | 'talks'
  | 'kids'
  | 'quiz'
  | 'nasheeds'
  | 'ummah';

export interface Feature {
  key: FeatureKey;
  label: string;
  /** Short label for the top bar. */
  navLabel: string;
  path: string;
  icon: LucideIcon;
  /** One sentence describing the section. */
  blurb: string;
  /** Where the content comes from, shown on the coming-soon page. */
  source?: string;
  /** Built and usable today. */
  ready?: boolean;
}

export const FEATURES: Record<FeatureKey, Feature> = {
  quran: { key: 'quran', label: 'Read the Quran', navLabel: 'Quran', path: '/quran', icon: BookOpen, blurb: 'All 114 surahs in verified Uthmani script, with translations and tafsir.', ready: true },
  listen: { key: 'listen', label: 'Listen to Recitation', navLabel: 'Listen', path: '/listen', icon: Headphones, blurb: 'Beautiful recitations with word-by-word highlighting where timing is verified.', ready: true },
  adhkar: {
    key: 'adhkar',
    ready: true,
    label: 'Daily Adhkar',
    navLabel: 'Daily Adhkar',
    path: '/daily-adhkar',
    icon: Feather,
    blurb: 'Morning, evening and after-prayer remembrance with a counter and your daily progress.',
    source: 'Each dhikr shows its reference from the Quran and Sunnah.',
  },
  duas: {
    key: 'duas',
    ready: true,
    label: 'Duas',
    navLabel: 'Duas',
    path: '/duas',
    icon: Hand,
    blurb: 'Duas from the Quran and Sunnah by topic, with Arabic, transliteration and translation.',
    source: 'Every dua shows its source reference.',
  },
  manzil: {
    key: 'manzil',
    ready: true,
    label: 'Manzil',
    navLabel: 'Manzil',
    path: '/manzil',
    icon: Layers,
    blurb: 'The seven Manzil portions for completing the Quran in a week, with recitation.',
    source: 'Taken directly from our verified Uthmani Quran text.',
  },
  qiraat: {
    key: 'qiraat',
    ready: true,
    label: "Qira'at Learning",
    navLabel: "Qira'at",
    path: '/qiraat',
    icon: AudioLines,
    blurb: "Learn the authentic Qira'at (readings) of the Quran and hear the differences.",
    source: 'Narrations (riwayat) from reviewed published editions.',
  },
  hadith: {
    key: 'hadith',
    ready: true,
    label: 'Hadith Library',
    navLabel: 'Hadith',
    path: '/hadith',
    icon: ScrollText,
    blurb: 'Hadith collections in Arabic, English and Urdu, each with its book, number and grade.',
    source: 'Sahih al-Bukhari, Sahih Muslim and the other major collections, with gradings shown.',
  },
  news: {
    key: 'news',
    ready: true,
    label: 'Islamic World News',
    navLabel: 'Islamic News',
    path: '/news',
    icon: Newspaper,
    blurb: 'News of the Muslim world from named publishers, by subject and region.',
    source: 'Headlines and summaries link back to the original publisher.',
  },
  talks: {
    key: 'talks',
    ready: true,
    label: 'Islamic Talks & Bayans',
    navLabel: 'Talks & Bayans',
    path: '/talks',
    icon: Mic,
    blurb: 'Lectures, bayans and reminders from official channels of trusted scholars.',
    source: 'Played from the scholars’ own official channels.',
  },
  kids: {
    key: 'kids',
    ready: true,
    label: "Children's Quran Lessons",
    navLabel: "Children's Quran",
    path: '/kids/quran',
    icon: GraduationCap,
    blurb: 'Quran reading, tajweed and Islamic learning for children, safe and private.',
    source: 'Lessons reviewed by a qualified teacher. No public leaderboards for children.',
  },
  quiz: {
    key: 'quiz',
    ready: true,
    label: 'Islamic Quiz & Competitions',
    navLabel: 'Quizzes',
    path: '/competitions',
    icon: Trophy,
    blurb: 'Quran, hadith and Seerah quizzes, with daily, weekly and monthly challenges.',
    source: 'Every answer names its ayah or hadith.',
  },
  nasheeds: {
    key: 'nasheeds',
    ready: true,
    label: 'Qasidah & Nasheeds',
    navLabel: 'Qasidah & Nasheeds',
    path: '/nasheeds',
    icon: Music,
    blurb: 'Qasidahs and nasheeds from the artists’ own channels.',
    source: 'Played from the artists’ own official channels.',
  },
  ummah: {
    key: 'ummah',
    ready: true,
    label: 'Islamic Ummah',
    navLabel: 'Ummah',
    path: '/ummah',
    icon: Users,
    blurb: 'Stories, initiatives and positive news from the global Muslim Ummah.',
    source: 'Moderated community content.',
  },
};

const LIVE_FROM_ENV = new Set(
  String(import.meta.env.VITE_LIVE_FEATURES ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
);

export function isLive(key: FeatureKey): boolean {
  return Boolean(FEATURES[key].ready) || LIVE_FROM_ENV.has(key);
}

/** Top-bar order (spec §1.2). */
// Menu order chosen by the owner (18 Dec 2026): Home, Quran, Listen, Hadith, Kids, News, Talks, Qira'at,
// Daily Adhkar, Duas, Manzil, Learn, Ummah.
export const PRIMARY_NAV: FeatureKey[] = ['quran', 'listen', 'hadith', 'kids', 'news', 'talks', 'qiraat', 'adhkar', 'duas', 'manzil'];
/** Under Learn, after the Learning Hub itself. */
export const LEARN_MENU: FeatureKey[] = ['quiz', 'nasheeds'];

/** Sections that are not built yet: their addresses show the coming-soon page. */
export function upcomingFeatures(): Feature[] {
  return (Object.keys(FEATURES) as FeatureKey[]).filter((k) => !isLive(k)).map((k) => FEATURES[k]);
}
