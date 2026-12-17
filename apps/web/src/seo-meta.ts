/**
 * Search titles, descriptions and keywords for the public section pages, in English and Arabic.
 *
 * One list feeds both the HTML written at build time (seo/seo-pages.ts: titles, meta, JSON-LD,
 * sitemap, hreflang) and the live page (seo.ts), so what search engines and AI answer engines read
 * always matches the page. Everything here describes what the page really offers.
 */
export interface SectionSeo {
  route: string;
  /** Short name for breadcrumbs and lists. */
  name: string;
  nameAr: string;
  title: string;
  description: string;
  titleAr: string;
  descriptionAr: string;
  keywords: string[];
  keywordsAr: string[];
  /** What the page offers, as short lines (page text for crawlers and the JSON-LD feature list). */
  points: string[];
  changefreq: 'daily' | 'weekly' | 'monthly';
  priority: string;
}

export const HOME_SEO = {
  title: 'Quran Studio — Read & Listen to the Quran Online Free, Hadith, Duas & Quran Video Creator',
  description:
    'Read and listen to the Holy Quran online free: all 114 surahs in verified Uthmani text with beautiful word-by-word recitation, translations, tafsir and MP3 download. Hadith, duas, adhkar, kids Quran, prayer times — and a free Quran video studio for Reels, TikTok and Shorts.',
  titleAr: 'Quran Studio — اقرأ القرآن الكريم واستمع إليه مجانًا، الحديث والأدعية وصانع المقاطع القرآنية',
  descriptionAr:
    'اقرأ القرآن الكريم واستمع إليه مجانًا: 114 سورة بالرسم العثماني الموثّق مع تلاوات خاشعة كلمةً كلمة وترجمات وتفسير وتنزيل MP3. الحديث والأدعية والأذكار وقرآن الأطفال ومواقيت الصلاة، واستوديو مجاني لصناعة المقاطع القرآنية لـ Reels وTikTok وShorts.',
  keywords: [
    'Quran', 'Quran online', 'Quran reading', 'read Quran online', 'Quran recitation', 'beautiful Quran recitation', 'listen to Quran',
    'Quran audio download', 'Quran MP3 download', 'Quran download', 'free Quran app', 'Quran app', 'word by word Quran', 'Quran translation',
    'tafsir', 'Islamic data', 'hadith', 'duas', 'adhkar', 'kids Quran reading', 'Islamic lessons for kids', 'Quran video creation',
    'Quran video maker', 'Quran content creation app', 'Islamic video creation', 'Islamic video studio', 'Quran reels', 'Quran TikTok',
  ],
  keywordsAr: [
    'القرآن الكريم', 'قراءة القرآن', 'تلاوة القرآن', 'تلاوات خاشعة', 'استماع القرآن', 'تحميل القرآن', 'تحميل القرآن MP3', 'تطبيق قرآن مجاني',
    'المصحف', 'تفسير القرآن', 'الحديث النبوي', 'الأدعية', 'الأذكار', 'قرآن الأطفال', 'دروس إسلامية للأطفال', 'صناعة مقاطع قرآنية',
    'تصميم فيديو قرآن', 'استوديو فيديو إسلامي', 'محتوى إسلامي',
  ],
};

export const SECTION_SEO: SectionSeo[] = [
  {
    route: '/reciters',
    name: 'Quran Reciters',
    nameAr: 'قرّاء القرآن الكريم',
    title: 'Quran Reciters — Listen to the Whole Quran by 160+ Reciters | Quran Studio',
    description: 'Choose a Quran reciter by name or country and listen free to any of the 114 surahs, with the words lit as they are recited where timing is available.',
    titleAr: 'قرّاء القرآن الكريم — استمع إلى المصحف كاملًا بأصوات أكثر من 160 قارئًا | Quran Studio',
    descriptionAr: 'اختر القارئ بالاسم أو البلد واستمع مجانًا إلى أي سورة من سور القرآن الكريم، مع إبراز الكلمات أثناء التلاوة حيثما توفر التوقيت.',
    keywords: ['Quran reciters', 'qari', 'Quran recitation by reciter', 'Abdul Basit', 'Al-Sudais', 'Mishary Alafasy'],
    keywordsAr: ['قراء القرآن', 'مكتبة القراء', 'عبد الباسط عبد الصمد', 'عبد الرحمن السديس', 'مشاري العفاسي'],
    points: ['More than 160 reciters', 'By name or country', 'All 114 surahs', 'Word-by-word highlighting'],
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    route: '/juz',
    name: 'Juz & Hizb Explorer',
    nameAr: 'الأجزاء والأحزاب',
    title: 'Juz & Hizb Explorer — 30 Juz, 60 Hizb, 240 Quarters of the Quran | Quran Studio',
    description: 'Open any juz, hizb or quarter of the Holy Quran to read it or listen to it, with the surah and ayah where each begins and ends.',
    titleAr: 'أجزاء القرآن وأحزابه — 30 جزءًا و60 حزبًا و240 ربعًا | Quran Studio',
    descriptionAr: 'افتح أي جزء أو حزب أو ربع من القرآن الكريم للقراءة أو الاستماع، مع بيان بدايته ونهايته.',
    keywords: ['Quran juz', 'juz list', 'hizb', '30 juz of the Quran', 'juz amma'],
    keywordsAr: ['أجزاء القرآن', 'أحزاب القرآن', 'ثلاثون جزءا', 'جزء عم'],
    points: ['30 juz', '60 hizb', '240 quarters', 'Read or listen'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    route: '/listen',
    name: 'Listen to the Quran',
    nameAr: 'الاستماع إلى القرآن',
    title: 'Listen to Beautiful Quran Recitation Online — Famous Reciters, Word by Word | Quran Studio',
    description:
      'Listen to beautiful Quran recitation online free: famous reciters such as Mishary Alafasy, Al-Husary and Al-Minshawi, word-by-word highlighting, repeat, sleep timer and Quran MP3 download.',
    titleAr: 'استمع إلى تلاوات القرآن الكريم الخاشعة — أشهر القرّاء كلمةً كلمة | Quran Studio',
    descriptionAr: 'استمع إلى القرآن الكريم مجانًا بأصوات أشهر القرّاء مثل مشاري العفاسي والحصري والمنشاوي، مع تظليل الكلمات والتكرار ومؤقت النوم وتحميل MP3.',
    keywords: ['listen to Quran', 'Quran recitation', 'beautiful Quran recitation', 'Quran audio', 'Quran MP3 download', 'Quran reciters', 'Mishary Alafasy'],
    keywordsAr: ['استماع القرآن', 'تلاوات خاشعة', 'القرآن الكريم صوت', 'تحميل القرآن MP3', 'قراء القرآن', 'مشاري العفاسي'],
    points: ['Famous reciters', 'Word-by-word highlighting', 'Repeat ayah, range or surah', 'Sleep timer', 'Surah MP3 download'],
    changefreq: 'weekly',
    priority: '0.9',
  },
  {
    route: "/news",
    name: "Islamic News",
    nameAr: "الأخبار الإسلامية",
    title: "Islamic News — The Muslim World by Subject and Region | Quran Studio",
    description: "Islamic news from named publishers: Al Jazeera, Saudi Gazette, Arab News, UN News, UNA-OIC and more. Hajj and Umrah, the Ummah, relief and society, by region and date.",
    titleAr: "الأخبار الإسلامية حسب الموضوع والمنطقة | Quran Studio",
    descriptionAr: "أخبار العالم الإسلامي من ناشرين معروفين: الجزيرة ويونا وسعودي غازيت وعرب نيوز وأخبار الأمم المتحدة وغيرها، عن الحج والعمرة والأمة والإغاثة.",
    keywords: ["Islamic news", "Muslim world news", "Hajj news", "Umrah news", "Gaza news"],
    keywordsAr: ["أخبار إسلامية", "أخبار العالم الإسلامي", "أخبار الحج"],
    points: ["Headlines from eleven publishers", "Hajj and Umrah updates", "Filter by region, date and language", "Save stories to read later"],
    changefreq: 'daily',
    priority: '0.8',
  },
  {
    route: "/search",
    name: "Search",
    nameAr: "البحث الشامل",
    title: "Search the Quran, Hadith, Duas and Talks | Quran Studio",
    description: "One search for the Quran, hadith, duas, reciters, Islamic talks, nasheeds, news and quizzes, in English and Arabic.",
    titleAr: "البحث في القرآن والحديث والأدعية | Quran Studio",
    descriptionAr: "بحث واحد في القرآن والحديث والأدعية والقراء والمحاضرات والأناشيد والأخبار.",
    keywords: ["search Quran", "search hadith", "find dua", "Quran search by word"],
    keywordsAr: ["البحث في القرآن", "البحث في الحديث", "بحث عن دعاء"],
    points: ["Search inside a surah", "Open an ayah by its number", "Filter by section, source and date", "Voice search"],
    changefreq: 'weekly',
    priority: '0.7',
  },
  {
    route: "/talks",
    name: "Islamic Talks & Bayans",
    nameAr: "المحاضرات والدروس",
    title: "Islamic Talks & Bayans — Lectures by Subject and Speaker | Quran Studio",
    description: "Watch Islamic lectures, khutbahs and reminders from the own channels of Mufti Menk, Yasir Qadhi, Nouman Ali Khan, Yaqeen Institute, Zad TV and more, by subject and speaker.",
    titleAr: "محاضرات ودروس إسلامية حسب الموضوع والمحاضر | Quran Studio",
    descriptionAr: "شاهد محاضرات ودروسًا وخطبًا من قنوات المفتي منك وياسر قاضي ونعمان علي خان ومعهد يقين وقناة زاد وإسلام ويب وغيرها، مرتبة حسب الموضوع والمحاضر.",
    keywords: ["Islamic talks", "Islamic lectures", "bayan", "khutbah", "Mufti Menk lectures", "Yasir Qadhi", "Nouman Ali Khan"],
    keywordsAr: ["محاضرات إسلامية", "دروس دينية", "خطب", "قناة زاد"],
    points: ["Lectures by subject: Quran, seerah, fiqh, family and more", "Ten channels in English and Arabic", "Series and playlists", "Save and share talks"],
    changefreq: 'daily',
    priority: '0.8',
  },
  {
    route: "/nasheeds",
    name: "Qasidah & Nasheeds",
    nameAr: "القصائد والأناشيد",
    title: "Qasidah & Nasheeds — Listen from the Artists’ Own Channels | Quran Studio",
    description: "Qasidahs and nasheeds by Maher Zain, Sami Yusuf, Mishary Alafasy, Humood AlKhudher, Mesut Kurtis, Ahmed Bukhatir and more, with voice-only, Ramadan and children’s lists.",
    titleAr: "قصائد وأناشيد إسلامية من قنوات المنشدين | Quran Studio",
    descriptionAr: "استمع إلى قصائد وأناشيد ماهر زين وسامي يوسف ومشاري العفاسي وحمود الخضر ومسعود كرتس وأحمد بوخاطر وغيرهم، مع قوائم بلا معازف ولرمضان وللأطفال.",
    keywords: ["nasheeds", "qasidah", "Islamic songs", "Maher Zain", "vocals only nasheed", "Ramadan nasheeds"],
    keywordsAr: ["أناشيد إسلامية", "قصائد", "أناشيد بدون موسيقى", "مشاري العفاسي"],
    points: ["Qasidahs and praise of the Prophet ﷺ", "Voice-only nasheeds", "Ramadan, Eid and Hajj", "Nasheeds for children"],
    changefreq: 'daily',
    priority: '0.8',
  },
  {
    route: '/hadith',
    name: 'Hadith Library',
    nameAr: 'مكتبة الحديث',
    title: 'Hadith Library — Sahih al-Bukhari, Sahih Muslim & More with Translations | Quran Studio',
    description:
      "Read and search authentic hadith: Sahih al-Bukhari, Sahih Muslim, Jami' at-Tirmidhi, Sunan Abu Dawud, Ibn Majah, an-Nasa'i and more, in Arabic with translations in English, Urdu, Tamil, Bengali, Indonesian, Turkish, French and Russian.",
    titleAr: 'مكتبة الحديث النبوي — صحيح البخاري وصحيح مسلم والسنن مع الترجمة | Quran Studio',
    descriptionAr: 'اقرأ الأحاديث النبوية الصحيحة وابحث فيها: صحيح البخاري وصحيح مسلم وجامع الترمذي وسنن أبي داود وابن ماجه والنسائي وغيرها، بالعربية مع ترجمات بعدة لغات.',
    keywords: ['hadith', 'hadith online', 'Sahih Bukhari', 'Sahih Muslim', 'hadith in English', 'hadith in Urdu', 'hadith search', 'authentic hadith'],
    keywordsAr: ['الحديث النبوي', 'صحيح البخاري', 'صحيح مسلم', 'الأحاديث الصحيحة', 'البحث في الحديث', 'السنة النبوية'],
    points: ['Sahih al-Bukhari and Sahih Muslim', 'The Sunan and more collections', 'Search hadith by meaning', 'Translations in 8 languages', 'Hadith explained (HadeethEnc)'],
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    route: '/duas',
    name: 'Dua Library',
    nameAr: 'مكتبة الأدعية',
    title: 'Dua Library — Authentic Duas from the Quran & Sunnah with Meaning | Quran Studio',
    description: 'Authentic duas for every situation — morning, travel, illness, forgiveness, parents, children, rizq and more — with Arabic, transliteration, meaning and source reference.',
    titleAr: 'مكتبة الأدعية — أدعية صحيحة من القرآن والسنة | Quran Studio',
    descriptionAr: 'أدعية صحيحة لكل موقف: الصباح والسفر والمرض والاستغفار والوالدين والأولاد والرزق وغيرها، بالنص العربي والمعنى والمرجع.',
    keywords: ['duas', 'dua', 'Islamic duas', 'dua for travel', 'dua for parents', 'dua in Arabic', 'duas from Quran and Sunnah'],
    keywordsAr: ['الأدعية', 'أدعية من القرآن والسنة', 'دعاء السفر', 'دعاء للوالدين', 'أدعية مستجابة'],
    points: ['27 categories of duas', 'Arabic, transliteration and meaning', 'Source reference for every dua', 'Save favourites'],
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    route: '/daily-adhkar',
    name: 'Daily Adhkar',
    nameAr: 'الأذكار اليومية',
    title: 'Morning & Evening Adhkar — Daily Dhikr with Arabic & Meaning | Quran Studio',
    description: 'Morning and evening adhkar, remembrance after salah and before sleep, with Arabic, transliteration, meaning, source and a tasbeeh counter. Track your daily dhikr.',
    titleAr: 'أذكار الصباح والمساء — الأذكار اليومية بالنص والمعنى | Quran Studio',
    descriptionAr: 'أذكار الصباح والمساء وبعد الصلاة وقبل النوم، بالنص العربي والمعنى والمرجع، مع عدّاد للتسبيح ومتابعة يومية.',
    keywords: ['morning adhkar', 'evening adhkar', 'daily dhikr', 'adhkar after salah', 'tasbeeh counter', 'azkar'],
    keywordsAr: ['أذكار الصباح', 'أذكار المساء', 'الأذكار اليومية', 'أذكار بعد الصلاة', 'أذكار النوم', 'عداد التسبيح'],
    points: ['Morning and evening adhkar', 'After salah and before sleep', 'Tasbeeh counter', 'Daily progress'],
    changefreq: 'weekly',
    priority: '0.8',
  },
  {
    route: '/ummah',
    name: 'Islamic Ummah & Prayer Times',
    nameAr: 'مواقيت الصلاة والأمة',
    title: 'Prayer Times, Qibla Direction, Hijri Calendar & 99 Names of Allah | Quran Studio',
    description: 'Prayer times for your city, Qibla direction, today’s Hijri date with upcoming Islamic events, and the 99 Names of Allah with meanings.',
    titleAr: 'مواقيت الصلاة واتجاه القبلة والتقويم الهجري وأسماء الله الحسنى | Quran Studio',
    descriptionAr: 'مواقيت الصلاة لمدينتك واتجاه القبلة والتاريخ الهجري اليوم مع المناسبات الإسلامية القادمة، وأسماء الله الحسنى بمعانيها.',
    keywords: ['prayer times', 'qibla direction', 'Hijri calendar', 'Hijri date today', '99 names of Allah', 'Islamic events'],
    keywordsAr: ['مواقيت الصلاة', 'اتجاه القبلة', 'التقويم الهجري', 'التاريخ الهجري اليوم', 'أسماء الله الحسنى'],
    points: ['Prayer times for your city', 'Qibla direction', 'Latest talks, nasheeds and news', 'Relief organizations and their official sites', 'Hijri calendar and Islamic events', 'The 99 Names of Allah'],
    changefreq: 'daily',
    priority: '0.8',
  },
  {
    route: '/manzil',
    name: 'Manzil',
    nameAr: 'المنزل',
    title: 'Manzil — Ayat for Protection and Ruqyah with Audio | Quran Studio',
    description: 'The Manzil: the ayat of the Quran recited for protection and healing, with verified Arabic text, translation and recitation, and a daily tracker.',
    titleAr: 'المنزل — آيات التحصين والرقية مع التلاوة | Quran Studio',
    descriptionAr: 'المنزل: آيات من القرآن الكريم تُقرأ للتحصين والرقية، بالنص العربي الموثّق مع الترجمة والتلاوة ومتابعة يومية.',
    keywords: ['Manzil', 'Manzil dua', 'ruqyah', 'ayat for protection', 'Quran for protection'],
    keywordsAr: ['المنزل', 'آيات الرقية', 'الرقية الشرعية', 'آيات التحصين'],
    points: ['All Manzil ayat in order', 'Verified Arabic text', 'Listen with recitation', 'Daily tracker'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    route: '/qiraat',
    name: "Qira'at",
    nameAr: 'القراءات',
    title: "Qira'at — Listen to the Quran in Hafs, Warsh, Qalun & Other Narrations | Quran Studio",
    description: "Listen to the Quran in the authentic narrations (riwayat): Hafs, Warsh, Qalun, ad-Duri and more, from well-known reciters.",
    titleAr: 'القراءات القرآنية — استمع برواية حفص وورش وقالون وغيرها | Quran Studio',
    descriptionAr: 'استمع إلى القرآن الكريم بالروايات المتواترة: حفص وورش وقالون والدوري وغيرها، بأصوات قرّاء معروفين.',
    keywords: ["qira'at", 'Quran narrations', 'Warsh recitation', 'Qalun recitation', 'Hafs', 'riwayat'],
    keywordsAr: ['القراءات العشر', 'رواية ورش', 'رواية قالون', 'رواية حفص', 'روايات القرآن'],
    points: ['Hafs, Warsh, Qalun, ad-Duri and more', 'Well-known reciters', 'Play in the page'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    route: '/kids/quran',
    name: "Children's Quran",
    nameAr: 'قرآن الأطفال',
    title: "Kids Quran — Arabic Alphabet, Noorani Qaida & Short Surahs for Children | Quran Studio",
    description: 'Quran for kids: Arabic letters, Noorani Qaida, short surahs to read and memorise word by word, tajweed basics and learning games. Free, no account, no ads.',
    titleAr: 'قرآن الأطفال — الحروف العربية والقاعدة النورانية والسور القصيرة | Quran Studio',
    descriptionAr: 'قرآن للأطفال: الحروف العربية، والقاعدة النورانية، وقراءة السور القصيرة وحفظها كلمة بكلمة، وأساسيات التجويد، وألعاب تعليمية. مجانًا ودون حساب أو إعلانات.',
    keywords: ['kids Quran', 'Quran for kids', 'kids Quran reading', 'Noorani Qaida', 'Arabic alphabet for kids', 'short surahs for kids'],
    keywordsAr: ['قرآن الأطفال', 'تعليم القرآن للأطفال', 'القاعدة النورانية', 'الحروف العربية للأطفال', 'السور القصيرة'],
    points: ['Arabic alphabet and Noorani Qaida with sound', 'Short surahs to read and memorise', 'Tajweed basics', 'Learning games', 'Progress kept on the device only'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    route: '/competitions',
    name: 'Islamic Quiz',
    nameAr: 'المسابقة الإسلامية',
    title: 'Islamic Quiz & Competitions — Quran, Hadith and Seerah | Quran Studio',
    description: 'Free Islamic quizzes: name the surah, find the missing word, hadith, Seerah, prophets and the 99 Names. Daily, weekly and monthly challenges with the source of every answer.',
    titleAr: 'مسابقة إسلامية — أسئلة عن القرآن وأسماء الله الحسنى | Quran Studio',
    descriptionAr: 'اختبارات إسلامية مجانية في القرآن والحديث والسيرة والأنبياء، مع تحديات يومية وأسبوعية وشهرية ومصدر لكل إجابة.',
    keywords: ['Islamic quiz', 'Quran quiz', 'quiz for kids', '99 names of Allah quiz'],
    keywordsAr: ['مسابقة إسلامية', 'أسئلة دينية', 'مسابقة القرآن', 'أسئلة للأطفال'],
    points: ['Which surah, missing word and next ayah', 'Hadith, Seerah and prophets', 'Daily, weekly and monthly challenges', 'The ayah or hadith behind every answer'],
    changefreq: 'monthly',
    priority: '0.6',
  },
  {
    route: '/content-sources',
    name: 'Content sources',
    nameAr: 'مصادر المحتوى',
    title: 'Where Our Content Comes From — Verified Quran Text & Sources | Quran Studio',
    description: 'How Quran Studio sources its content: the verified Tanzil Uthmani Quran text, recitations, translations, hadith collections, duas and adhkar, with credits.',
    titleAr: 'مصادر المحتوى — النص القرآني الموثّق ومصادرنا | Quran Studio',
    descriptionAr: 'كيف نختار محتوى Quran Studio: نص القرآن العثماني الموثّق من تنزيل، والتلاوات والترجمات وكتب الحديث والأدعية والأذكار، مع ذكر المصادر.',
    keywords: ['verified Quran text', 'Tanzil Uthmani', 'Quran sources'],
    keywordsAr: ['النص القرآني الموثق', 'مصحف تنزيل', 'مصادر المحتوى'],
    points: ['Verified Uthmani Quran text', 'Recitation and translation sources', 'Hadith and dua sources'],
    changefreq: 'monthly',
    priority: '0.4',
  },
];

/** Titles for the live page: English, or Arabic on the Arabic site. */
export function seoFor(path: string, lang: string): { title: string; description: string } | null {
  const ar = lang === 'ar';
  if (path === '/') return ar ? { title: HOME_SEO.titleAr, description: HOME_SEO.descriptionAr } : { title: HOME_SEO.title, description: HOME_SEO.description };
  const s = SECTION_SEO.find((x) => x.route === path);
  if (!s) return null;
  return ar ? { title: s.titleAr, description: s.descriptionAr } : { title: s.title, description: s.description };
}
