/**
 * Site language (header language menu). Translates the site's navigation and main headings, and
 * switches the Quran translation shown in the readers to the same language. The Quran's Arabic
 * text never changes. Choice is kept in localStorage ('qs.lang').
 */
import { useSyncExternalStore } from 'react';
import { listenStorage } from '../components/listen/listenData.ts';

export type Lang = 'en' | 'ar' | 'ur' | 'id' | 'tr' | 'fr';

export const LANGUAGES: { code: Lang; name: string; english: string; translation: string; rtl?: boolean }[] = [
  { code: 'en', name: 'English', english: 'English', translation: 'en.sahih' },
  { code: 'ar', name: 'العربية', english: 'Arabic', translation: 'ar.muyassar', rtl: true },
  { code: 'ur', name: 'اردو', english: 'Urdu', translation: 'ur.jalandhry', rtl: true },
  { code: 'id', name: 'Bahasa Indonesia', english: 'Indonesian', translation: 'id.indonesian' },
  { code: 'tr', name: 'Türkçe', english: 'Turkish', translation: 'tr.diyanet' },
  { code: 'fr', name: 'Français', english: 'French', translation: 'fr.hamidullah' },
];

type Dict = Record<string, string>;

const EN: Dict = {
  home: 'Home', quran: 'Quran', listen: 'Listen', adhkar: 'Daily Adhkar', duas: 'Duas', manzil: 'Manzil', qiraat: "Qira'at",
  hadith: 'Hadith', learn: 'Learn', ummah: 'Ummah', news: 'News', talks: 'Talks', kids: 'Kids', quiz: 'Quiz', nasheeds: 'Nasheeds',
  studio: 'Creator Studio', tagline: 'Quran • Learn • Listen • Live', soon: 'Soon', language: 'Language',
  heroA: 'A Companion for', heroB: 'Your Daily Deen',
  heroSub: 'Read the Quran, listen and learn, build daily habits, and stay connected with the Ummah.',
  read: 'Read the Quran', startListening: 'Start Listening',
  today: 'Today at a Glance', todaySub: 'Your daily Islamic essentials, in one place.',
  explore: 'Explore Quran', exploreSub: 'Read, listen, and explore the Quran in multiple ways.',
  grow: 'Learn & Grow', growSub: 'Enrich your Islamic knowledge, practice, and daily life.',
  langNote: 'Changes the menus and the Quran translation. The Arabic Quran text is never changed.',
};

const T: Record<Lang, Dict> = {
  en: EN,
  ar: {
    home: 'الرئيسية', quran: 'القرآن', listen: 'استماع', adhkar: 'الأذكار', duas: 'الأدعية', manzil: 'المنزل', qiraat: 'القراءات',
    hadith: 'الحديث', learn: 'تعلّم', ummah: 'الأمة', news: 'الأخبار', talks: 'المحاضرات', kids: 'الأطفال', quiz: 'المسابقات', nasheeds: 'الأناشيد',
    studio: 'استوديو المبدعين', tagline: 'قرآن • تعلّم • استماع • حياة', soon: 'قريبًا', language: 'اللغة',
    heroA: 'رفيقك في', heroB: 'دينك اليومي',
    heroSub: 'اقرأ القرآن، واستمع وتعلّم، وابنِ عادات يومية، وابقَ على صلة بالأمة.',
    read: 'اقرأ القرآن', startListening: 'ابدأ الاستماع',
    today: 'يومك في لمحة', todaySub: 'أساسيات يومك الإسلامية في مكان واحد.',
    explore: 'استكشف القرآن', exploreSub: 'اقرأ واستمع واستكشف القرآن بطرق متعددة.',
    grow: 'تعلّم وانمُ', growSub: 'أثرِ معرفتك الإسلامية وعبادتك وحياتك اليومية.',
    langNote: 'يغيّر القوائم وترجمة معاني القرآن. نص القرآن العربي لا يتغير أبدًا.',
  },
  ur: {
    home: 'ہوم', quran: 'قرآن', listen: 'سنیں', adhkar: 'روزانہ اذکار', duas: 'دعائیں', manzil: 'منزل', qiraat: 'قراءات',
    hadith: 'حدیث', learn: 'سیکھیں', ummah: 'امت', news: 'خبریں', talks: 'بیانات', kids: 'بچے', quiz: 'کوئز', nasheeds: 'نعتیں',
    studio: 'کری ایٹر اسٹوڈیو', tagline: 'قرآن • سیکھیں • سنیں • جئیں', soon: 'جلد', language: 'زبان',
    heroA: 'آپ کے روزمرہ', heroB: 'دین کا ساتھی',
    heroSub: 'قرآن پڑھیں، سنیں اور سیکھیں، روزانہ کی عادتیں بنائیں اور امت سے جڑے رہیں۔',
    read: 'قرآن پڑھیں', startListening: 'سننا شروع کریں',
    today: 'آج ایک نظر میں', todaySub: 'آپ کی روزمرہ اسلامی ضروریات، ایک جگہ۔',
    explore: 'قرآن دریافت کریں', exploreSub: 'قرآن کو مختلف طریقوں سے پڑھیں، سنیں اور سمجھیں۔',
    grow: 'سیکھیں اور بڑھیں', growSub: 'اپنے اسلامی علم، عمل اور روزمرہ زندگی کو بہتر بنائیں۔',
    langNote: 'مینو اور قرآن کا ترجمہ بدلتا ہے۔ قرآن کا عربی متن کبھی نہیں بدلتا۔',
  },
  id: {
    home: 'Beranda', quran: 'Al-Quran', listen: 'Dengar', adhkar: 'Dzikir Harian', duas: 'Doa', manzil: 'Manzil', qiraat: "Qira'at",
    hadith: 'Hadis', learn: 'Belajar', ummah: 'Umat', news: 'Berita', talks: 'Kajian', kids: 'Anak', quiz: 'Kuis', nasheeds: 'Nasyid',
    studio: 'Creator Studio', tagline: 'Quran • Belajar • Dengar • Hidup', soon: 'Segera', language: 'Bahasa',
    heroA: 'Teman untuk', heroB: 'Agama Harianmu',
    heroSub: 'Baca Al-Quran, dengarkan dan pelajari, bangun kebiasaan harian, dan tetap terhubung dengan umat.',
    read: 'Baca Al-Quran', startListening: 'Mulai Mendengarkan',
    today: 'Hari Ini Sekilas', todaySub: 'Kebutuhan Islami harianmu, di satu tempat.',
    explore: 'Jelajahi Al-Quran', exploreSub: 'Baca, dengarkan, dan jelajahi Al-Quran dengan berbagai cara.',
    grow: 'Belajar & Berkembang', growSub: 'Perkaya ilmu, ibadah, dan kehidupan sehari-harimu.',
    langNote: 'Mengubah menu dan terjemahan Al-Quran. Teks Arab Al-Quran tidak pernah diubah.',
  },
  tr: {
    home: 'Ana Sayfa', quran: "Kur'an", listen: 'Dinle', adhkar: 'Günlük Zikir', duas: 'Dualar', manzil: 'Menzil', qiraat: 'Kıraat',
    hadith: 'Hadis', learn: 'Öğren', ummah: 'Ümmet', news: 'Haberler', talks: 'Sohbetler', kids: 'Çocuklar', quiz: 'Bilgi Yarışması', nasheeds: 'İlahiler',
    studio: 'Creator Studio', tagline: "Kur'an • Öğren • Dinle • Yaşa", soon: 'Yakında', language: 'Dil',
    heroA: 'Günlük Dininiz', heroB: 'İçin Bir Yol Arkadaşı',
    heroSub: "Kur'an okuyun, dinleyin ve öğrenin, günlük alışkanlıklar edinin ve ümmetle bağınızı koruyun.",
    read: "Kur'an Oku", startListening: 'Dinlemeye Başla',
    today: 'Bugün Bir Bakışta', todaySub: 'Günlük İslami ihtiyaçlarınız tek yerde.',
    explore: "Kur'an'ı Keşfet", exploreSub: "Kur'an'ı farklı yollarla okuyun, dinleyin ve keşfedin.",
    grow: 'Öğren ve Geliş', growSub: 'İslami bilginizi, ibadetinizi ve günlük hayatınızı zenginleştirin.',
    langNote: "Menüleri ve Kur'an mealini değiştirir. Kur'an'ın Arapça metni asla değişmez.",
  },
  fr: {
    home: 'Accueil', quran: 'Coran', listen: 'Écouter', adhkar: 'Adhkar du jour', duas: 'Douas', manzil: 'Manzil', qiraat: 'Lectures',
    hadith: 'Hadith', learn: 'Apprendre', ummah: 'Oumma', news: 'Actualités', talks: 'Conférences', kids: 'Enfants', quiz: 'Quiz', nasheeds: 'Nachids',
    studio: 'Creator Studio', tagline: 'Coran • Apprendre • Écouter • Vivre', soon: 'Bientôt', language: 'Langue',
    heroA: 'Un compagnon pour', heroB: 'votre Dîn au quotidien',
    heroSub: "Lisez le Coran, écoutez et apprenez, prenez de bonnes habitudes et restez lié à l'Oumma.",
    read: 'Lire le Coran', startListening: "Commencer l'écoute",
    today: "Aujourd'hui en un coup d'œil", todaySub: 'Vos essentiels islamiques du jour, au même endroit.',
    explore: 'Explorer le Coran', exploreSub: 'Lisez, écoutez et explorez le Coran de plusieurs façons.',
    grow: 'Apprendre et grandir', growSub: 'Enrichissez votre savoir, votre pratique et votre quotidien.',
    langNote: 'Change les menus et la traduction du Coran. Le texte arabe du Coran ne change jamais.',
  },
};

const KEY = 'qs.lang';
const listeners = new Set<() => void>();

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY) as Lang | null;
    if (saved && saved in T) return saved;
  } catch {
    /* storage blocked */
  }
  // First visit: follow the browser's languages (an Arabic browser opens in Arabic, right to left).
  for (const tag of navigator.languages ?? [navigator.language]) {
    const code = tag.toLowerCase().split('-')[0] as Lang;
    if (code in T) return code;
  }
  return 'en';
}

/** Language and reading direction of the whole page. */
function applyDocument(code: Lang) {
  const el = document.documentElement;
  el.lang = code;
  el.dir = LANGUAGES.find((l) => l.code === code)?.rtl ? 'rtl' : 'ltr';
}

let current: Lang = typeof window === 'undefined' ? 'en' : initial();
if (typeof window !== 'undefined') {
  applyDocument(current);
  // A language found from the browser also picks the Quran translation, as choosing it in the menu does.
  try {
    if (!localStorage.getItem(KEY) && current !== 'en') queueMicrotask(() => setLang(current));
  } catch {
    /* storage blocked */
  }
}

export function getLang(): Lang {
  return current;
}

export function setLang(code: Lang) {
  if (!(code in T)) return;
  current = code;
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* storage blocked */
  }
  applyDocument(code);
  // Show the Quran translation in the same language (the Arabic text itself never changes).
  const info = LANGUAGES.find((l) => l.code === code)!;
  const prefs = listenStorage.prefs();
  listenStorage.savePrefs({ ...prefs, translations: [info.translation] });
  window.dispatchEvent(new CustomEvent('qs:translation', { detail: info.translation }));
  listeners.forEach((l) => l());
}

/** Run `cb` whenever the site language changes. */
export function subscribeLang(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useLang(): { lang: Lang; t: (key: string) => string; rtl: boolean } {
  const lang = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => 'en' as Lang,
  );
  return { lang, t: (key) => T[lang][key] ?? EN[key] ?? key, rtl: Boolean(LANGUAGES.find((l) => l.code === lang)?.rtl) };
}
