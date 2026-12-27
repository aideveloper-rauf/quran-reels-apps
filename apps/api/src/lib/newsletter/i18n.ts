/**
 * The newsletter in 14 languages. Only the frame (titles, buttons, prayer names) is written here;
 * every religious text comes from its own published translation, stored with the issue in
 * content.l10n. A text without a translation stays in English and is marked "(English)".
 */
import { bookRef } from './references.js';
import { SITE_URL, type IssueContent, type PrayerData, type Section } from './collect.js';

export const NL_LANGS = ['en', 'ar', 'ur', 'ta', 'hi', 'bn', 'si', 'id', 'ms', 'tr', 'fr', 'es', 'de', 'ru'] as const;
export type NlLang = (typeof NL_LANGS)[number];
export const isNlLang = (v: unknown): v is NlLang => NL_LANGS.includes(v as NlLang);
export const RTL = new Set<NlLang>(['ar', 'ur']);

const KEYS = [
  'title', 'tagline', 'intro', 'ayah', 'hadith', 'dua', 'dhikr', 'news', 'prayer', 'talk',
  'read', 'moreHadith', 'moreDuas', 'viewAdhkar', 'allNews', 'watch',
  'fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha',
  'repeat', 'mosqueNote', 'bless', 'ameen', 'view', 'unsubscribe', 'prefs', 'surah', 'unavailable',
] as const;
export type Labels = Record<(typeof KEYS)[number], string>;

/** Same order as KEYS. {n} = number, {s} = surah name. */
const TEXT: Record<NlLang, string[]> = {
  en: ['Daily Islamic Newsletter', 'Your daily companion for Quran, Hadith, Dua & Islamic knowledge', 'Here is your daily Islamic update from Quran Studio — a reminder to strengthen your faith, increase your knowledge and keep you connected to the Ummah.', 'Quran Ayah of the Day', 'Hadith of the Day', 'Dua of the Day', 'Daily Adhkar', 'Today’s Islamic News', 'Today’s Prayer Times', 'Today’s Islamic Talk',
    'Read & Listen', 'Read More Hadith', 'Explore More Duas', 'View Full Adhkar', 'Read All Islamic News', 'Watch Now',
    'Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha',
    'Repeat: {n} times', 'Local mosque times may differ by a few minutes.', 'May Allah bless your day.', 'May Allah increase us in knowledge, strengthen our iman and guide us to the straight path. Ameen.', 'View on the website', 'Unsubscribe', 'Change language or city', 'Surah {s}', 'This section is not available today.'],
  ar: ['النشرة الإسلامية اليومية', 'رفيقك اليومي مع القرآن والحديث والدعاء والعلم الشرعي', 'هذه نشرتك الإسلامية اليومية من قرآن ستوديو، تذكيرًا يقوّي الإيمان ويزيد العلم ويصلك بأمتك.', 'آية اليوم', 'حديث اليوم', 'دعاء اليوم', 'أذكار اليوم', 'أخبار العالم الإسلامي اليوم', 'مواقيت الصلاة اليوم', 'محاضرة اليوم',
    'اقرأ واستمع', 'المزيد من الأحاديث', 'المزيد من الأدعية', 'عرض جميع الأذكار', 'جميع الأخبار', 'شاهد الآن',
    'الفجر', 'الشروق', 'الظهر', 'العصر', 'المغرب', 'العشاء',
    'التكرار: {n}', 'قد تختلف مواقيت المسجد المحلي بضع دقائق.', 'بارك الله في يومك.', 'نسأل الله أن يزيدنا علمًا ويقوّي إيماننا ويهدينا الصراط المستقيم. آمين.', 'عرض على الموقع', 'إلغاء الاشتراك', 'تغيير اللغة أو المدينة', 'سورة {s}', 'هذا القسم غير متاح اليوم.'],
  ur: ['روزانہ اسلامی نیوز لیٹر', 'قرآن، حدیث، دعا اور اسلامی علم میں آپ کا روزانہ ساتھی', 'یہ قرآن اسٹوڈیو کی طرف سے آپ کا روزانہ اسلامی پیغام ہے، تاکہ ایمان مضبوط ہو، علم بڑھے اور امت سے تعلق قائم رہے۔', 'آج کی آیت', 'آج کی حدیث', 'آج کی دعا', 'روزانہ کے اذکار', 'آج کی اسلامی خبریں', 'آج کے اوقاتِ نماز', 'آج کا اسلامی بیان',
    'پڑھیں اور سنیں', 'مزید احادیث', 'مزید دعائیں', 'تمام اذکار دیکھیں', 'تمام خبریں', 'ابھی دیکھیں',
    'فجر', 'طلوعِ آفتاب', 'ظہر', 'عصر', 'مغرب', 'عشاء',
    '{n} مرتبہ پڑھیں', 'مقامی مسجد کے اوقات میں چند منٹ کا فرق ہو سکتا ہے۔', 'اللہ آپ کے دن میں برکت دے۔', 'اللہ ہمارے علم میں اضافہ کرے، ہمارا ایمان مضبوط کرے اور ہمیں سیدھے راستے کی ہدایت دے۔ آمین۔', 'ویب سائٹ پر دیکھیں', 'رکنیت ختم کریں', 'زبان یا شہر تبدیل کریں', 'سورۃ {s}', 'یہ حصہ آج دستیاب نہیں۔'],
  ta: ['தினசரி இஸ்லாமிய செய்திமடல்', 'குர்ஆன், ஹதீஸ், துஆ மற்றும் இஸ்லாமிய அறிவுக்கான உங்கள் தினசரி துணை', 'குர்ஆன் ஸ்டுடியோவின் இன்றைய இஸ்லாமிய செய்திமடல் இது. உங்கள் ஈமானை வலுப்படுத்தவும், அறிவை வளர்க்கவும், உம்மத்துடன் இணைந்திருக்கவும் ஒரு நினைவூட்டல்.', 'இன்றைய குர்ஆன் வசனம்', 'இன்றைய ஹதீஸ்', 'இன்றைய துஆ', 'தினசரி திக்ருகள்', 'இன்றைய இஸ்லாமிய செய்திகள்', 'இன்றைய தொழுகை நேரங்கள்', 'இன்றைய இஸ்லாமிய உரை',
    'படிக்க & கேட்க', 'மேலும் ஹதீஸ்கள்', 'மேலும் துஆக்கள்', 'அனைத்து திக்ருகள்', 'அனைத்து செய்திகள்', 'இப்போது பார்க்க',
    'ஃபஜ்ர்', 'சூரிய உதயம்', 'லுஹர்', 'அஸர்', 'மஃரிப்', 'இஷா',
    '{n} முறை ஓதவும்', 'உள்ளூர் பள்ளிவாசல் நேரங்கள் சில நிமிடங்கள் மாறுபடலாம்.', 'அல்லாஹ் உங்கள் நாளை பரக்கத் ஆக்குவானாக.', 'அல்லாஹ் நம் அறிவை அதிகப்படுத்தி, ஈமானை வலுப்படுத்தி, நேரான வழியில் நடத்துவானாக. ஆமீன்.', 'இணையதளத்தில் பார்க்க', 'சந்தாவை நிறுத்த', 'மொழி அல்லது நகரத்தை மாற்ற', 'சூரா {s}', 'இந்தப் பகுதி இன்று கிடைக்கவில்லை.'],
  hi: ['दैनिक इस्लामी न्यूज़लेटर', 'क़ुरआन, हदीस, दुआ और इस्लामी ज्ञान में आपका रोज़ाना का साथी', 'यह क़ुरआन स्टूडियो की ओर से आपका दैनिक इस्लामी संदेश है, ताकि ईमान मज़बूत हो, ज्ञान बढ़े और उम्मत से जुड़ाव बना रहे।', 'आज की आयत', 'आज की हदीस', 'आज की दुआ', 'रोज़ाना के अज़कार', 'आज की इस्लामी ख़बरें', 'आज के नमाज़ के समय', 'आज का इस्लामी बयान',
    'पढ़ें और सुनें', 'और हदीसें पढ़ें', 'और दुआएँ देखें', 'सभी अज़कार देखें', 'सभी ख़बरें पढ़ें', 'अभी देखें',
    'फ़ज्र', 'सूर्योदय', 'ज़ुहर', 'अस्र', 'मग़रिब', 'इशा',
    '{n} बार पढ़ें', 'स्थानीय मस्जिद के समय में कुछ मिनट का अंतर हो सकता है।', 'अल्लाह आपके दिन में बरकत दे।', 'अल्लाह हमारे ज्ञान में वृद्धि करे, हमारा ईमान मज़बूत करे और हमें सीधे रास्ते पर चलाए। आमीन।', 'वेबसाइट पर देखें', 'सदस्यता समाप्त करें', 'भाषा या शहर बदलें', 'सूरह {s}', 'यह भाग आज उपलब्ध नहीं है।'],
  bn: ['দৈনিক ইসলামি নিউজলেটার', 'কুরআন, হাদিস, দোয়া ও ইসলামি জ্ঞানে আপনার প্রতিদিনের সঙ্গী', 'কুরআন স্টুডিওর পক্ষ থেকে এটি আপনার আজকের ইসলামি বার্তা, যাতে ঈমান মজবুত হয়, জ্ঞান বাড়ে এবং উম্মাহর সঙ্গে সংযোগ থাকে।', 'আজকের আয়াত', 'আজকের হাদিস', 'আজকের দোয়া', 'প্রতিদিনের জিকির', 'আজকের ইসলামি সংবাদ', 'আজকের নামাজের সময়', 'আজকের ইসলামি আলোচনা',
    'পড়ুন ও শুনুন', 'আরও হাদিস পড়ুন', 'আরও দোয়া দেখুন', 'সব জিকির দেখুন', 'সব সংবাদ পড়ুন', 'এখনই দেখুন',
    'ফজর', 'সূর্যোদয়', 'যোহর', 'আসর', 'মাগরিব', 'এশা',
    '{n} বার পড়ুন', 'স্থানীয় মসজিদের সময়ে কয়েক মিনিটের পার্থক্য হতে পারে।', 'আল্লাহ আপনার দিনে বরকত দিন।', 'আল্লাহ আমাদের জ্ঞান বৃদ্ধি করুন, ঈমান মজবুত করুন এবং সরল পথে পরিচালিত করুন। আমিন।', 'ওয়েবসাইটে দেখুন', 'সাবস্ক্রিপশন বাতিল করুন', 'ভাষা বা শহর পরিবর্তন করুন', 'সূরা {s}', 'এই অংশটি আজ পাওয়া যাচ্ছে না।'],
  si: ['දෛනික ඉස්ලාමීය පුවත් ලිපිය', 'කුර්ආන්, හදීස්, දුආ සහ ඉස්ලාමීය දැනුම සඳහා ඔබේ දෛනික සහකරු', 'මෙය කුර්ආන් ස්ටූඩියෝ වෙතින් ඔබේ දෛනික ඉස්ලාමීය පණිවිඩයයි. ඊමානය ශක්තිමත් කිරීමට, දැනුම වැඩි කිරීමට සහ උම්මාව සමඟ සම්බන්ධව සිටීමට මතක් කිරීමකි.', 'අද දින කුර්ආන් වැකිය', 'අද දින හදීසය', 'අද දින දුආව', 'දෛනික දික්ර්', 'අද ඉස්ලාමීය පුවත්', 'අද සලාත් වේලාවන්', 'අද ඉස්ලාමීය දේශනය',
    'කියවන්න සහ සවන් දෙන්න', 'තවත් හදීස්', 'තවත් දුආ', 'සියලු දික්ර් බලන්න', 'සියලු පුවත්', 'දැන් නරඹන්න',
    'ෆජ්ර්', 'හිරු උදාව', 'ළුහර්', 'අසර්', 'මග්රිබ්', 'ඉෂා',
    '{n} වතාවක් කියන්න', 'ප්‍රාදේශීය පල්ලියේ වේලාවන් මිනිත්තු කිහිපයකින් වෙනස් විය හැක.', 'අල්ලාහ් ඔබේ දවසට ආශිර්වාද කරත්වා.', 'අල්ලාහ් අපගේ දැනුම වැඩි කර, ඊමානය ශක්තිමත් කර, සෘජු මාර්ගයට යොමු කරත්වා. ආමීන්.', 'වෙබ් අඩවියේ බලන්න', 'දායකත්වය අවලංගු කරන්න', 'භාෂාව හෝ නගරය වෙනස් කරන්න', 'සූරා {s}', 'මෙම කොටස අද ලබා ගත නොහැක.'],
  id: ['Buletin Islam Harian', 'Teman harian Anda untuk Al-Qur’an, hadis, doa, dan ilmu Islam', 'Inilah buletin Islam harian Anda dari Quran Studio — pengingat untuk menguatkan iman, menambah ilmu, dan tetap terhubung dengan umat.', 'Ayat Hari Ini', 'Hadis Hari Ini', 'Doa Hari Ini', 'Zikir Harian', 'Berita Islam Hari Ini', 'Jadwal Salat Hari Ini', 'Ceramah Hari Ini',
    'Baca & Dengarkan', 'Hadis Lainnya', 'Doa Lainnya', 'Lihat Semua Zikir', 'Semua Berita', 'Tonton Sekarang',
    'Subuh', 'Terbit', 'Zuhur', 'Asar', 'Magrib', 'Isya',
    'Dibaca {n} kali', 'Waktu di masjid setempat dapat berbeda beberapa menit.', 'Semoga Allah memberkahi hari Anda.', 'Semoga Allah menambah ilmu kita, menguatkan iman kita, dan menunjukkan kita jalan yang lurus. Amin.', 'Lihat di situs web', 'Berhenti berlangganan', 'Ubah bahasa atau kota', 'Surah {s}', 'Bagian ini tidak tersedia hari ini.'],
  ms: ['Surat Berita Islam Harian', 'Teman harian anda untuk al-Quran, hadis, doa dan ilmu Islam', 'Inilah surat berita Islam harian anda daripada Quran Studio — peringatan untuk menguatkan iman, menambah ilmu dan kekal terhubung dengan ummah.', 'Ayat Hari Ini', 'Hadis Hari Ini', 'Doa Hari Ini', 'Zikir Harian', 'Berita Islam Hari Ini', 'Waktu Solat Hari Ini', 'Ceramah Hari Ini',
    'Baca & Dengar', 'Hadis Lain', 'Doa Lain', 'Lihat Semua Zikir', 'Semua Berita', 'Tonton Sekarang',
    'Subuh', 'Syuruk', 'Zohor', 'Asar', 'Maghrib', 'Isyak',
    'Baca {n} kali', 'Waktu di masjid tempatan mungkin berbeza beberapa minit.', 'Semoga Allah memberkati hari anda.', 'Semoga Allah menambah ilmu kita, menguatkan iman kita dan menunjukkan kita jalan yang lurus. Amin.', 'Lihat di laman web', 'Berhenti melanggan', 'Tukar bahasa atau bandar', 'Surah {s}', 'Bahagian ini tidak tersedia hari ini.'],
  tr: ['Günlük İslam Bülteni', 'Kur’an, hadis, dua ve İslami ilimde günlük yol arkadaşınız', 'Quran Studio’dan günlük İslam bülteniniz — imanınızı güçlendirmek, ilminizi artırmak ve ümmetle bağınızı korumak için bir hatırlatma.', 'Günün Ayeti', 'Günün Hadisi', 'Günün Duası', 'Günlük Zikirler', 'Bugünün İslam Haberleri', 'Bugünün Namaz Vakitleri', 'Günün Sohbeti',
    'Oku ve Dinle', 'Daha Fazla Hadis', 'Daha Fazla Dua', 'Tüm Zikirler', 'Tüm Haberler', 'Şimdi İzle',
    'İmsak', 'Güneş', 'Öğle', 'İkindi', 'Akşam', 'Yatsı',
    '{n} kez okuyun', 'Yerel cami vakitleri birkaç dakika farklı olabilir.', 'Allah gününüzü bereketli kılsın.', 'Allah ilmimizi artırsın, imanımızı güçlendirsin ve bizi doğru yola iletsin. Âmin.', 'Web sitesinde görüntüle', 'Abonelikten çık', 'Dili veya şehri değiştir', '{s} Suresi', 'Bu bölüm bugün mevcut değil.'],
  fr: ['Lettre islamique quotidienne', 'Votre compagnon quotidien pour le Coran, le hadith, les invocations et le savoir islamique', 'Voici votre lettre islamique du jour de Quran Studio — un rappel pour renforcer votre foi, accroître votre savoir et rester lié à la Oumma.', 'Verset du jour', 'Hadith du jour', 'Invocation du jour', 'Rappels quotidiens (adhkar)', 'Actualités islamiques du jour', 'Horaires de prière du jour', 'Conférence du jour',
    'Lire et écouter', 'Plus de hadiths', 'Plus d’invocations', 'Voir tous les adhkar', 'Toutes les actualités', 'Regarder',
    'Fajr', 'Lever du soleil', 'Dhuhr', 'Asr', 'Maghrib', 'Isha',
    'À répéter {n} fois', 'Les horaires de votre mosquée peuvent différer de quelques minutes.', 'Qu’Allah bénisse votre journée.', 'Qu’Allah augmente notre savoir, renforce notre foi et nous guide vers le droit chemin. Amine.', 'Voir sur le site', 'Se désabonner', 'Changer la langue ou la ville', 'Sourate {s}', 'Cette rubrique n’est pas disponible aujourd’hui.'],
  es: ['Boletín islámico diario', 'Tu compañero diario para el Corán, el hadiz, las súplicas y el conocimiento islámico', 'Este es tu boletín islámico diario de Quran Studio: un recordatorio para fortalecer tu fe, aumentar tu conocimiento y mantenerte unido a la Umma.', 'Aleya del día', 'Hadiz del día', 'Súplica del día', 'Adhkar diarios', 'Noticias islámicas de hoy', 'Horarios de oración de hoy', 'Charla de hoy',
    'Leer y escuchar', 'Más hadices', 'Más súplicas', 'Ver todos los adhkar', 'Todas las noticias', 'Ver ahora',
    'Fajr', 'Amanecer', 'Dhuhr', 'Asr', 'Maghrib', 'Isha',
    'Repetir {n} veces', 'Los horarios de tu mezquita pueden variar unos minutos.', 'Que Allah bendiga tu día.', 'Que Allah aumente nuestro conocimiento, fortalezca nuestra fe y nos guíe por el camino recto. Amín.', 'Ver en el sitio web', 'Cancelar suscripción', 'Cambiar idioma o ciudad', 'Sura {s}', 'Esta sección no está disponible hoy.'],
  de: ['Täglicher islamischer Newsletter', 'Dein täglicher Begleiter für Quran, Hadith, Bittgebete und islamisches Wissen', 'Hier ist dein täglicher islamischer Newsletter von Quran Studio — eine Erinnerung, die den Glauben stärkt, das Wissen mehrt und dich mit der Umma verbindet.', 'Quranvers des Tages', 'Hadith des Tages', 'Bittgebet des Tages', 'Tägliche Adhkar', 'Islamische Nachrichten von heute', 'Gebetszeiten von heute', 'Vortrag des Tages',
    'Lesen & Hören', 'Weitere Hadithe', 'Weitere Bittgebete', 'Alle Adhkar ansehen', 'Alle Nachrichten', 'Jetzt ansehen',
    'Fadschr', 'Sonnenaufgang', 'Dhuhr', 'Asr', 'Maghrib', 'Ischa',
    '{n}-mal wiederholen', 'Die Zeiten deiner Moschee können um einige Minuten abweichen.', 'Möge Allah deinen Tag segnen.', 'Möge Allah unser Wissen mehren, unseren Glauben stärken und uns auf den geraden Weg leiten. Amin.', 'Auf der Website ansehen', 'Abmelden', 'Sprache oder Stadt ändern', 'Sure {s}', 'Dieser Abschnitt ist heute nicht verfügbar.'],
  ru: ['Ежедневная исламская рассылка', 'Ваш ежедневный спутник: Коран, хадисы, дуа и исламские знания', 'Это ваша ежедневная исламская рассылка от Quran Studio — напоминание, чтобы укрепить веру, приумножить знания и сохранить связь с уммой.', 'Аят дня', 'Хадис дня', 'Дуа дня', 'Ежедневные азкары', 'Исламские новости дня', 'Время намаза сегодня', 'Лекция дня',
    'Читать и слушать', 'Другие хадисы', 'Другие дуа', 'Все азкары', 'Все новости', 'Смотреть',
    'Фаджр', 'Восход', 'Зухр', 'Аср', 'Магриб', 'Иша',
    'Повторить: {n}', 'Время в местной мечети может отличаться на несколько минут.', 'Да благословит Аллах ваш день.', 'Да приумножит Аллах наши знания, укрепит нашу веру и наставит нас на прямой путь. Амин.', 'Открыть на сайте', 'Отписаться', 'Изменить язык или город', 'Сура {s}', 'Этот раздел сегодня недоступен.'],
};

export function labelsFor(lang: NlLang): Labels {
  return Object.fromEntries(KEYS.map((k, i) => [k, TEXT[lang][i]])) as Labels;
}

/** Weekday, date and Hijri date (Umm al-Qura) in the reader's language. */
export function datesFor(date: string, lang: NlLang): { weekday: string; longDate: string; hijri: string } | null {
  if (lang === 'en') return null; // the issue already holds the English dates
  const at = new Date(`${date}T09:00:00Z`);
  const f = (o: Intl.DateTimeFormatOptions, tag: string = lang) => new Intl.DateTimeFormat(tag, { timeZone: 'UTC', ...o }).format(at);
  const long: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
  const hijri = f(long, `${lang}-u-ca-islamic-umalqura`);
  // Sinhala and Bengali have no complete Hijri names in the date library: their English Hijri line is kept.
  return { weekday: f({ weekday: 'long' }), longDate: f(long), hijri: lang === 'si' || lang === 'bn' ? '' : hijri };
}

const H12 = new Set<NlLang>(['en', 'ar', 'ur', 'ta', 'hi', 'bn', 'si', 'ms']);
export function clock(t: string, lang: NlLang): string {
  if (!H12.has(lang)) return t;
  const [h, m] = t.split(':').map(Number);
  const [am, pm] = lang === 'ar' ? ['ص', 'م'] : ['AM', 'PM'];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? am : pm}`;
}

export interface LocalizedIssue extends Omit<IssueContent, 'l10n'> {
  lang: NlLang;
  dir: 'ltr' | 'rtl';
  labels: Labels;
  surahLabel: string;
  /** Sections whose text is still English for this reader. */
  english: { hadith: boolean; dua: boolean; dhikr: boolean; news: boolean; talk: boolean };
  /** Prayer times already written the way the language writes them. */
  prayerTimes: { key: keyof PrayerData['times']; name: string; time: string }[];
}

/** One reader's version of an issue: their language, and their own prayer times when known. */
export function localize(c: IssueContent, lang: NlLang, prayer?: Section<PrayerData> | null): LocalizedIssue {
  const { l10n, ...base } = c;
  const t = l10n?.[lang];
  const labels = labelsFor(lang);
  const out: LocalizedIssue = {
    ...base, lang, dir: RTL.has(lang) ? 'rtl' : 'ltr', labels, surahLabel: '', prayerTimes: [],
    english: { hadith: false, dua: false, dhikr: false, news: false, talk: false },
  };
  if (prayer?.ok) out.prayer = prayer;
  else if (lang === 'ar' && c.prayer.ok) out.prayer = { ...c.prayer, data: { ...c.prayer.data, city: c.prayer.data.city === 'Doha, Qatar' ? 'الدوحة، قطر' : c.prayer.data.city, method: 'طريقة وزارة الأوقاف في قطر' } };
  if (lang !== 'en') {
    const d = datesFor(c.date, lang)!;
    Object.assign(out, { ...d, hijri: d.hijri || c.hijri });
    out.greeting = { ...c.greeting, english: lang === 'ar' ? '' : c.greeting.english, intro: labels.intro };
    if (c.ayah.ok) {
      if (lang === 'ar') out.ayah = { ...c.ayah, data: { ...c.ayah.data, translation: '', translator: '' } };
      else if (t?.ayah) out.ayah = { ...c.ayah, data: { ...c.ayah.data, ...t.ayah } };
    }
    if (c.hadith.ok) {
      const h = c.hadith.data;
      if (lang === 'ar') out.hadith = { ...c.hadith, data: { ...h, english: '', attribution: h.attributionAr || h.attribution, grade: h.gradeAr } };
      else if (t?.hadith) out.hadith = { ...c.hadith, data: { ...h, ...t.hadith } };
      else out.english.hadith = true;
    }
    if (c.dua.ok) {
      if (lang === 'ar') out.dua = { ...c.dua, data: { ...c.dua.data, translation: '', transliteration: '' } };
      else out.english.dua = true;
    }
    if (c.dhikr.ok) {
      if (lang === 'ar') out.dhikr = { ...c.dhikr, data: { ...c.dhikr.data, translation: '', transliteration: '', chapter: c.dhikr.data.chapterAr || c.dhikr.data.chapter } };
      else out.english.dhikr = true;
    }
    if (c.news.ok) {
      if (t?.news) out.news = { ...c.news, data: { ...c.news.data, items: t.news } };
      else out.english.news = true;
    }
    if (c.talk.ok) {
      if (t?.talk) out.talk = { ...c.talk, data: t.talk };
      else out.english.talk = true;
    }
    for (const k of ['ayah', 'hadith', 'dua', 'dhikr', 'news', 'prayer', 'talk'] as const) if (!out[k].ok) (out as unknown as Record<string, unknown>)[k] = { ok: false, message: labels.unavailable };
  }
  if (out.hadith.ok) out.hadith = { ...out.hadith, data: { ...out.hadith.data, attribution: bookRef(out.hadith.data.attribution, lang) } };
  if (out.dua.ok) out.dua = { ...out.dua, data: { ...out.dua.data, reference: bookRef(out.dua.data.reference, lang) } };
  if (out.dhikr.ok) out.dhikr = { ...out.dhikr, data: { ...out.dhikr.data, reference: bookRef(out.dhikr.data.reference ?? '', lang) } };
  if (out.ayah.ok) out.surahLabel = labels.surah.replace('{s}', lang === 'ar' || lang === 'ur' ? out.ayah.data.surahAr : out.ayah.data.surahName);
  if (out.prayer.ok) {
    const times = out.prayer.data.times;
    out.prayerTimes = (['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((key) => ({ key, name: labels[key], time: clock(times[key], lang) }));
  }
  return out;
}

export { SITE_URL };
