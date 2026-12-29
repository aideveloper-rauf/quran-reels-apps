/**
 * Quran Listen & Read: reference data and the listener's own data (bookmarks, progress,
 * playlists, preferences), stored in this browser so nobody needs an account.
 */
import { getLang } from '../../site/lang.ts';
import { isMachineTafsir } from '../../services/api.ts';
import { applyQuranFont, DEFAULT_QURAN_FONT } from '../quran-text/quranFont.ts';

/** First ayah of each Juz' (Hafs), [surah, ayah]. Verified against Qurani.ai juz passages. */
export const JUZ_STARTS: Array<[number, number]> = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41],
  [9, 93], [11, 6], [12, 53], [15, 1], [17, 1], [18, 75], [21, 1], [23, 1], [25, 21], [27, 56],
  [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1],
];

/** Juz' containing an ayah. */
export function juzOf(surah: number, ayah: number): number {
  let juz = 1;
  for (let i = 0; i < JUZ_STARTS.length; i += 1) {
    const [s, a] = JUZ_STARTS[i];
    if (surah > s || (surah === s && ayah >= a)) juz = i + 1;
  }
  return juz;
}

export const DEFAULT_RECITER = 'ar.alafasy.hafs';
export const STUDIO_AVAILABLE = import.meta.env.VITE_STUDIO_ENABLED !== 'false';
/** Our own uploaded recordings. The live server has none, so the choice is shown only where a build asks for it. */
export const LIBRARY_AVAILABLE = import.meta.env.VITE_LIBRARY_AUDIO === 'true';
/** One translation is shown at a time (kept as a list for stored preferences). */
export const DEFAULT_TRANSLATIONS = ['en.sahih'];
export const DEFAULT_TAFSIR = 'en.mukhtasar';
export const TRANSLITERATION_EDITION = 'en.transliteration';

/** Quick translation-language switch in the header (first edition of each language). */
export const LANGUAGE_PRESETS: Array<{ code: string; label: string; edition: string }> = [
  { code: 'en', label: 'English', edition: 'en.sahih' },
  { code: 'ta', label: 'தமிழ் (Tamil)', edition: 'ta.tamil' },
  { code: 'si', label: 'සිංහල (Sinhala)', edition: 'si.naseemismail' },
  { code: 'ur', label: 'اردو (Urdu)', edition: 'ur.jalandhry' },
  { code: 'id', label: 'Indonesia', edition: 'id.indonesian' },
  { code: 'fr', label: 'Français', edition: 'fr.hamidullah' },
  { code: 'tr', label: 'Türkçe', edition: 'tr.diyanet' },
  { code: 'bn', label: 'বাংলা (Bangla)', edition: 'bn.bengali' },
];

export type ListenMode = 'word' | 'ayah' | 'audio';
export type RepeatMode = 'none' | 'ayah' | 'surah' | 'range';

export interface ListenPrefs {
  mode: ListenMode;
  reciter: string;
  translations: string[];
  tafsir: string;
  showArabic: boolean;
  showTranslation: boolean;
  showAyahNumber: boolean;
  showWordHighlight: boolean;
  /** Size of the Arabic and of the translation with it. */
  fontScale: number;
  /** Typeface of the Quran text (quranFont.ts). */
  arabicFont: string;
  speed: number;
  volume: number;
  repeat: RepeatMode;
  autoNext: boolean;
  /** 2 = autoNext defaults to on (earlier saved settings had it off without the listener choosing). */
  prefsVersion?: number;
  shuffle: boolean;
  /** Memorization: each ayah is repeated this many times, text can be hidden until revealed. */
  memorize: boolean;
  memorizeRepeats: number;
  memorizeHide: boolean;
  /** Phone reading page: paper, space between lines (0 tight, 1 normal, 2 wide), and the screen kept on. */
  pageStyle: 'cream' | 'white' | 'dark';
  lineSpacing: 0 | 1 | 2;
  keepAwake: boolean;
  /** Ayah by ayah: go on by itself, after a pause of so many seconds. */
  ayahAuto: boolean;
  ayahPause: number;
}

export const DEFAULT_PREFS: ListenPrefs = {
  mode: 'word',
  reciter: DEFAULT_RECITER,
  translations: DEFAULT_TRANSLATIONS,
  tafsir: DEFAULT_TAFSIR,
  showArabic: true,
  showTranslation: true,
  showAyahNumber: true,
  showWordHighlight: true,
  fontScale: 1,
  arabicFont: DEFAULT_QURAN_FONT,
  speed: 1,
  volume: 0.85,
  repeat: 'none',
  autoNext: true,
  prefsVersion: 2,
  shuffle: false,
  memorize: false,
  memorizeRepeats: 3,
  memorizeHide: false,
  pageStyle: 'cream',
  lineSpacing: 1,
  keepAwake: false,
  ayahAuto: true,
  ayahPause: 0,
};

export interface Bookmark {
  surah: number;
  ayah: number;
  surahName: string;
  addedAt: string;
}

export interface Playlist {
  id: string;
  name: string;
  items: Array<{ surah: number; reciter: string }>;
}

export interface ReadingProgress {
  last: { surah: number; ayah: number; at: string } | null;
  /** Furthest ayah reached in each surah. */
  furthest: Record<string, number>;
}

const KEYS = {
  prefs: 'qlr.prefs.v1',
  bookmarks: 'qlr.bookmarks.v1',
  playlists: 'qlr.playlists.v1',
  progress: 'qlr.progress.v1',
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // storage full or blocked: the feature keeps working for this visit
  }
}

export const listenStorage = {
  prefs: (): ListenPrefs => {
    const saved = read<Partial<ListenPrefs>>(KEYS.prefs, {});
    const p = { ...DEFAULT_PREFS, ...saved };
    if ((saved.prefsVersion ?? 1) < 2) {
      p.autoNext = true;
      p.prefsVersion = 2;
    }
    // '' was the recitation library, which has no recordings here.
    if (!p.reciter && !LIBRARY_AVAILABLE) p.reciter = DEFAULT_RECITER;
    if (isMachineTafsir(p.tafsir)) p.tafsir = DEFAULT_TAFSIR;
    // The short tafsir follows the language of the site until the reader chooses another.
    if (p.tafsir === DEFAULT_TAFSIR) p.tafsir = `${getLang()}.mukhtasar`;
    // Earlier versions allowed several translations; only the first one is shown now.
    return { ...p, translations: (Array.isArray(p.translations) && p.translations.length ? p.translations : DEFAULT_TRANSLATIONS).slice(0, 1) };
  },
  savePrefs: (p: ListenPrefs) => {
    write(KEYS.prefs, p);
    applyQuranFont(p.arabicFont);
  },
  bookmarks: (): Bookmark[] => read<Bookmark[]>(KEYS.bookmarks, []),
  saveBookmarks: (b: Bookmark[]) => write(KEYS.bookmarks, b),
  playlists: (): Playlist[] => read<Playlist[]>(KEYS.playlists, []),
  savePlaylists: (p: Playlist[]) => write(KEYS.playlists, p),
  progress: (): ReadingProgress => read<ReadingProgress>(KEYS.progress, { last: null, furthest: {} }),
  saveProgress: (p: ReadingProgress) => write(KEYS.progress, p),
};

export function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}

/** Arabic-Indic digits for ayah markers. */
export const arabicNumber = (n: number) => n.toLocaleString('ar-EG');
