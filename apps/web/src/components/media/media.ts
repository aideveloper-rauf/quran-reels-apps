import { AudioLines, Baby, BookOpen, Disc3, Feather, Flag, GraduationCap, HandHeart, Heart, Landmark, Layers, MicVocal, MoonStar, Music, ScrollText, Sparkles, Users, type LucideIcon } from 'lucide-react';

export type Two = [string, string];
export type MediaKind = 'talks' | 'nasheeds';
export interface Channel {
  key: string;
  name: string;
  ar: string;
  role: Two;
  handle: string;
}
export interface MediaItem {
  id: string;
  ch: string;
  title: string;
  date: string;
  views: number;
  text?: string;
  cats: string[];
  lang: string;
}
export interface Playlist {
  id: string;
  ch: string;
  title: Two;
  cat: string;
  items: string[];
}
export interface MediaData {
  channels: Channel[];
  playlists: Playlist[];
  items: MediaItem[];
}
export interface Cat {
  key: string;
  label: Two;
  icon: LucideIcon;
}

export const CATS: Record<MediaKind, Cat[]> = {
  talks: [
    { key: 'all', label: ['All Talks', 'كل المحاضرات'], icon: MicVocal },
    { key: 'quran', label: ['Quran & Tafsir', 'القرآن والتفسير'], icon: BookOpen },
    { key: 'hadith', label: ['Hadith & Sunnah', 'الحديث والسنة'], icon: Layers },
    { key: 'aqidah', label: ['Aqidah & Faith', 'العقيدة والإيمان'], icon: MoonStar },
    { key: 'fiqh', label: ['Fiqh & Worship', 'الفقه والعبادة'], icon: Landmark },
    { key: 'character', label: ['Character & Ethics', 'الأخلاق والآداب'], icon: Feather },
    { key: 'family', label: ['Family & Society', 'الأسرة والمجتمع'], icon: Users },
    { key: 'youth', label: ['Youth & Students', 'الشباب والطلاب'], icon: GraduationCap },
    { key: 'seerah', label: ['Seerah & History', 'السيرة والتاريخ'], icon: ScrollText },
    { key: 'ramadan', label: ['Ramadan & Special', 'رمضان والمناسبات'], icon: Sparkles },
  ],
  nasheeds: [
    { key: 'all', label: ['All Audio', 'الكل'], icon: Music },
    { key: 'qasidah', label: ['Qasidah', 'قصائد'], icon: ScrollText },
    { key: 'madih', label: ['Madih (Praise)', 'مديح نبوي'], icon: Heart },
    { key: 'mawlid', label: ['Mawlid', 'المولد'], icon: MoonStar },
    { key: 'ramadan', label: ['Ramadan, Eid & Hajj', 'رمضان والعيد والحج'], icon: Sparkles },
    { key: 'kids', label: ["Children's Nasheeds", 'أناشيد الأطفال'], icon: Baby },
    { key: 'voice', label: ['Voice Only', 'بلا معازف'], icon: AudioLines },
    { key: 'ar', label: ['Arabic', 'العربية'], icon: Flag },
    { key: 'playlists', label: ['Albums & Playlists', 'ألبومات وقوائم'], icon: Disc3 },
    { key: 'saved', label: ['Favorites', 'المفضلة'], icon: HandHeart },
  ],
};

export const thumb = (id: string) => `/api/v1/media/v/${id}.jpg`;
export const hero = (id: string) => `/api/v1/media/h/${id}.jpg`;
export const face = (key: string) => `/api/v1/media/c/${key}.jpg`;
/** YouTube's own player, in its privacy mode. It is loaded only when the visitor presses play. */
export const embed = (id: string, next: string[]) => `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1${next.length ? `&playlist=${next.slice(0, 40).join(',')}` : ''}`;
export const inCat = (i: MediaItem, cat: string, saved: string[]) => cat === 'all' || (cat === 'saved' ? saved.includes(i.id) : cat === 'ar' ? i.lang === 'ar' : i.cats.includes(cat));
export const short = (n: number, lang: string) => new Intl.NumberFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export const day = (iso: string, lang: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
