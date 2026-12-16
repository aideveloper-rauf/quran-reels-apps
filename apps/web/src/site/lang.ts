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
  hadith: 'Hadith', learn: 'Learn', ummah: 'Ummah', news: 'News', talks: 'Talks', kids: 'Kids', quiz: 'Quiz', nasheeds: 'Nasheeds', search: 'Search',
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
    hadith: 'الحديث', learn: 'تعلّم', ummah: 'الأمة', news: 'الأخبار', talks: 'المحاضرات', kids: 'الأطفال', quiz: 'المسابقات', nasheeds: 'الأناشيد', search: 'بحث',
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
    hadith: 'حدیث', learn: 'سیکھیں', ummah: 'امت', news: 'خبریں', talks: 'بیانات', kids: 'بچے', quiz: 'کوئز', nasheeds: 'نعتیں', search: 'تلاش',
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
    hadith: 'Hadis', learn: 'Belajar', ummah: 'Umat', news: 'Berita', talks: 'Kajian', kids: 'Anak', quiz: 'Kuis', nasheeds: 'Nasyid', search: 'Cari',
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
    hadith: 'Hadis', learn: 'Öğren', ummah: 'Ümmet', news: 'Haberler', talks: 'Sohbetler', kids: 'Çocuklar', quiz: 'Bilgi Yarışması', nasheeds: 'İlahiler', search: 'Ara',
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
    hadith: 'Hadith', learn: 'Apprendre', ummah: 'Oumma', news: 'Actualités', talks: 'Conférences', kids: 'Enfants', quiz: 'Quiz', nasheeds: 'Nachids', search: 'Rechercher',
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

/** Home hero: the greeting, today's Hijri date and the animated Creator Studio preview. */
const HERO: Record<Lang, Dict> = {
  en: {
    assalam: 'Assalamu Alaikum', heroExp1: 'Experience the', heroExp2: 'Holy Quran', heroPillars: 'Read • Listen • Create • Share',
    heroDesc: 'Read and listen to all 114 surahs in the verified Uthmani script with word-by-word highlighting, translations and tafsir — and create beautiful, verified Quran videos with our free Creator Studio.',
    heroReadNow: 'Read & Listen Now', heroOpenStudio: 'Open Creator Studio',
    welcome: 'Welcome to Quran Studio', createVideo: 'Create a Quran Video', heroStudioTag: 'Read · Listen · Create',
    scTitle: 'Creator Studio', scLive: 'Live preview', scStep1: 'Choose an ayah', scStep2: 'Pick a reciter', scStep3: 'Sync word by word',
    scStep4: 'Export 1080×1920 MP4', scReady: 'Ready to share', scVerified: 'Verified Uthmani text', scFree: 'Free',
    scCaption: 'Not only read & listen — turn any ayah into a beautiful Quran video for Reels, TikTok and Shorts.',
  },
  ar: {
    assalam: 'أهلًا وسهلًا بكم', heroExp1: 'عِش تجربة', heroExp2: 'القرآن الكريم', heroPillars: 'اقرأ • استمع • أنشئ • شارك',
    heroDesc: 'اقرأ السور الـ114 كلها واستمع إليها بالرسم العثماني الموثّق مع تظليل كل كلمة أثناء التلاوة، والترجمات والتفسير — وأنشئ مقاطع قرآنية جميلة وموثّقة باستوديو المبدعين المجاني.',
    heroReadNow: 'اقرأ واستمع الآن', heroOpenStudio: 'افتح استوديو المبدعين',
    welcome: 'مرحبًا بك في Quran Studio', createVideo: 'أنشئ مقطعًا قرآنيًا', heroStudioTag: 'اقرأ · استمع · أنشئ',
    scTitle: 'استوديو المبدعين', scLive: 'معاينة مباشرة', scStep1: 'اختر الآية', scStep2: 'اختر القارئ', scStep3: 'مزامنة كلمةً كلمة',
    scStep4: 'تصدير MP4 بدقة 1080×1920', scReady: 'جاهز للمشاركة', scVerified: 'نص عثماني موثّق', scFree: 'مجانًا',
    scCaption: 'لا تكتفِ بالقراءة والاستماع — حوّل أي آية إلى مقطع قرآني جميل لـ Reels وTikTok وShorts.',
  },
  ur: {
    assalam: 'السلام علیکم', heroExp1: 'تجربہ کیجیے', heroExp2: 'قرآنِ کریم', heroPillars: 'پڑھیں • سنیں • بنائیں • شیئر کریں',
    heroDesc: 'مستند عثمانی رسم الخط میں تمام 114 سورتیں پڑھیں اور سنیں، لفظ بہ لفظ ہائی لائٹ، تراجم اور تفسیر کے ساتھ — اور ہمارے مفت کری ایٹر اسٹوڈیو سے خوبصورت، مستند قرآنی ویڈیوز بنائیں۔',
    heroReadNow: 'ابھی پڑھیں اور سنیں', heroOpenStudio: 'کری ایٹر اسٹوڈیو کھولیں',
    welcome: 'Quran Studio میں خوش آمدید', createVideo: 'قرآنی ویڈیو بنائیں', heroStudioTag: 'پڑھیں · سنیں · بنائیں',
    scTitle: 'کری ایٹر اسٹوڈیو', scLive: 'براہِ راست پیش منظر', scStep1: 'آیت منتخب کریں', scStep2: 'قاری منتخب کریں', scStep3: 'لفظ بہ لفظ ہم آہنگی',
    scStep4: '1080×1920 MP4 ایکسپورٹ', scReady: 'شیئر کے لیے تیار', scVerified: 'مستند عثمانی متن', scFree: 'مفت',
    scCaption: 'صرف پڑھنا اور سننا نہیں — کسی بھی آیت کو Reels، TikTok اور Shorts کے لیے خوبصورت قرآنی ویڈیو بنائیں۔',
  },
  id: {
    assalam: 'Assalamu Alaikum', heroExp1: 'Rasakan Keindahan', heroExp2: 'Al-Quran', heroPillars: 'Baca • Dengar • Buat • Bagikan',
    heroDesc: 'Baca dan dengarkan 114 surah dalam rasm Utsmani terverifikasi dengan sorotan kata demi kata, terjemahan, dan tafsir — serta buat video Al-Quran yang indah dan terverifikasi dengan Creator Studio gratis kami.',
    heroReadNow: 'Baca & Dengar Sekarang', heroOpenStudio: 'Buka Creator Studio',
    welcome: 'Selamat datang di Quran Studio', createVideo: 'Buat Video Al-Quran', heroStudioTag: 'Baca · Dengar · Buat',
    scTitle: 'Creator Studio', scLive: 'Pratinjau langsung', scStep1: 'Pilih ayat', scStep2: 'Pilih qari', scStep3: 'Sinkron per kata',
    scStep4: 'Ekspor MP4 1080×1920', scReady: 'Siap dibagikan', scVerified: 'Teks Utsmani terverifikasi', scFree: 'Gratis',
    scCaption: 'Bukan hanya membaca & mendengar — ubah ayat mana pun menjadi video Al-Quran yang indah untuk Reels, TikTok, dan Shorts.',
  },
  tr: {
    assalam: 'Esselâmü Aleyküm', heroExp1: 'Deneyimleyin:', heroExp2: "Kur'an-ı Kerim", heroPillars: 'Oku • Dinle • Oluştur • Paylaş',
    heroDesc: "114 surenin tamamını doğrulanmış Osmanlı hattıyla, kelime kelime vurgulama, mealler ve tefsirle okuyun ve dinleyin — ücretsiz Creator Studio ile güzel, doğrulanmış Kur'an videoları oluşturun.",
    heroReadNow: 'Şimdi Oku ve Dinle', heroOpenStudio: "Creator Studio'yu Aç",
    welcome: "Quran Studio'ya hoş geldiniz", createVideo: "Kur'an Videosu Oluştur", heroStudioTag: 'Oku · Dinle · Oluştur',
    scTitle: 'Creator Studio', scLive: 'Canlı önizleme', scStep1: 'Ayet seçin', scStep2: 'Kâri seçin', scStep3: 'Kelime kelime senkron',
    scStep4: '1080×1920 MP4 dışa aktar', scReady: 'Paylaşıma hazır', scVerified: 'Doğrulanmış Osmanlı hattı metni', scFree: 'Ücretsiz',
    scCaption: "Sadece okuyup dinlemeyin — herhangi bir ayeti Reels, TikTok ve Shorts için güzel bir Kur'an videosuna dönüştürün.",
  },
  fr: {
    assalam: 'Assalamu Alaikum', heroExp1: 'Découvrez le', heroExp2: 'Saint Coran', heroPillars: 'Lire • Écouter • Créer • Partager',
    heroDesc: 'Lisez et écoutez les 114 sourates en écriture uthmani vérifiée, avec surlignage mot à mot, traductions et tafsir — et créez de belles vidéos du Coran vérifiées avec notre Creator Studio gratuit.',
    heroReadNow: 'Lire et écouter', heroOpenStudio: 'Ouvrir le Creator Studio',
    welcome: 'Bienvenue sur Quran Studio', createVideo: 'Créer une vidéo du Coran', heroStudioTag: 'Lire · Écouter · Créer',
    scTitle: 'Creator Studio', scLive: 'Aperçu en direct', scStep1: 'Choisir un verset', scStep2: 'Choisir un récitateur', scStep3: 'Synchroniser mot à mot',
    scStep4: 'Exporter en MP4 1080×1920', scReady: 'Prêt à partager', scVerified: 'Texte uthmani vérifié', scFree: 'Gratuit',
    scCaption: 'Pas seulement lire et écouter — transformez n’importe quel verset en une belle vidéo du Coran pour Reels, TikTok et Shorts.',
  },
};
for (const code of Object.keys(HERO) as Lang[]) Object.assign(T[code], HERO[code]);

const KEY = 'qs.lang';
const listeners = new Set<() => void>();

/** A ?lang= link (used by search engines for each language version) chooses the language. */
function fromUrl(): Lang | null {
  try {
    const code = new URLSearchParams(window.location.search).get('lang') as Lang | null;
    return code && code in T ? code : null;
  } catch {
    return null;
  }
}

function initial(): Lang {
  const linked = fromUrl();
  if (linked) {
    try {
      localStorage.setItem(KEY, linked);
    } catch {
      /* storage blocked */
    }
    return linked;
  }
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
