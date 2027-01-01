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
    route: '/learn',
    name: 'Learn the Quran',
    nameAr: 'تعلّم القرآن',
    title: 'Learn the Quran — Tajweed, Practice, Courses and Quizzes | Quran Studio',
    description: 'Free learning paths for the Quran: tajweed with examples, pronunciation practice, the ten Qira’at, Islamic courses and quizzes.',
    titleAr: 'تعلّم القرآن — التجويد والتدرّب والدورات والاختبارات | Quran Studio',
    descriptionAr: 'مسارات مجانية لتعلّم القرآن الكريم: أحكام التجويد مع الأمثلة، والتدرّب على النطق، والقراءات العشر، ودورات إسلامية واختبارات.',
    keywords: ['learn Quran online', 'learn tajweed', 'Islamic courses', 'Quran quiz'],
    keywordsAr: ['تعلم القرآن', 'تعلم التجويد', 'دورات إسلامية', 'اختبارات القرآن'],
    points: ['Tajweed rules with examples', 'Pronunciation practice', 'Islamic courses', 'Quizzes'],
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    route: '/learn/tajweed',
    name: 'Makharij & Tajweed',
    nameAr: 'المخارج والتجويد',
    title: 'Makharij & Tajweed Rules with Audio Examples | Quran Studio',
    description: 'See where each Arabic letter is articulated and learn the rules of tajweed with words of the Quran that you can hear.',
    titleAr: 'مخارج الحروف وأحكام التجويد مع أمثلة صوتية | Quran Studio',
    descriptionAr: 'تعرّف إلى مخرج كل حرف، وتعلّم أحكام التجويد بأمثلة من القرآن الكريم يمكنك سماعها.',
    keywords: ['tajweed rules', 'makharij', 'articulation points Arabic letters', 'ikhfa', 'idgham', 'qalqalah'],
    keywordsAr: ['أحكام التجويد', 'مخارج الحروف', 'الإخفاء', 'الإدغام', 'القلقلة'],
    points: ['Articulation points', 'Tajweed rules', 'Examples from the Quran', 'Audio'],
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    route: '/learn/reading',
    name: 'Arabic & Quran Reading',
    nameAr: 'العربية وقراءة القرآن',
    title: 'Learn Arabic Letters and Quran Reading Step by Step | Quran Studio',
    description: 'A free path from the Arabic alphabet and the Noorani Qaida to reading the ayahs of the Quran with tajweed, with real recitation.',
    titleAr: 'تعلّم الحروف العربية وقراءة القرآن خطوة بخطوة | Quran Studio',
    descriptionAr: 'مسار مجاني من الحروف العربية والقاعدة النورانية إلى قراءة آيات القرآن الكريم بالتجويد مع تلاوة حقيقية.',
    keywords: ['learn to read Quran', 'Arabic alphabet', 'Noorani Qaida online'],
    keywordsAr: ['تعلم قراءة القرآن', 'الحروف العربية', 'القاعدة النورانية'],
    points: ['Arabic alphabet', 'Noorani Qaida', 'Short surahs', 'Tajweed basics'],
    changefreq: 'monthly',
    priority: '0.8',
  },
  {
    route: '/learn/practice',
    name: 'Pronunciation Practice',
    nameAr: 'التدرّب على النطق',
    title: 'Quran Pronunciation Practice — Listen, Record and Compare | Quran Studio',
    description: 'Listen to an ayah, record your own recitation and compare the two. Your recording stays on your device.',
    titleAr: 'التدرّب على نطق القرآن — استمع وسجّل وقارن | Quran Studio',
    descriptionAr: 'استمع إلى الآية وسجّل تلاوتك وقارن بينهما. يبقى تسجيلك على جهازك.',
    keywords: ['Quran pronunciation', 'practice Quran recitation', 'record Quran recitation'],
    keywordsAr: ['التدرب على التلاوة', 'تصحيح النطق', 'تسجيل التلاوة'],
    points: ['Listen to the reciter', 'Record yourself', 'Compare', 'Private'],
    changefreq: 'monthly',
    priority: '0.6',
  },
  {
    route: '/learn/courses',
    name: 'Islamic Courses',
    nameAr: 'الدورات الإسلامية',
    title: 'Free Islamic Courses from Explained Hadith | Quran Studio',
    description: 'Free courses on belief, worship, seerah, manners and family, made of hadiths with their explanation from HadeethEnc.com in many languages.',
    titleAr: 'دورات إسلامية مجانية من أحاديث مشروحة | Quran Studio',
    descriptionAr: 'دورات مجانية في العقيدة والعبادات والسيرة والآداب والأسرة من أحاديث مشروحة عن موسوعة HadeethEnc.com.',
    keywords: ['free Islamic courses', 'learn Islam', 'hadith explanation', 'aqeedah', 'fiqh'],
    keywordsAr: ['دورات إسلامية مجانية', 'شرح الأحاديث', 'العقيدة', 'الفقه'],
    points: ['Aqeedah, fiqh, seerah, manners', 'Explained hadiths', 'Many languages', 'Certificate of completion'],
    changefreq: 'monthly',
    priority: '0.7',
  },
  {
    route: '/learn/stories',
    name: 'Stories of the Quran',
    nameAr: 'قصص القرآن',
    title: 'Stories of the Prophets in the Quran — With Audio | Quran Studio',
    description: 'The 25 prophets and other stories of the Quran, told only by the ayahs themselves, with translation and recitation.',
    titleAr: 'قصص الأنبياء في القرآن الكريم — مع التلاوة | Quran Studio',
    descriptionAr: 'قصص الأنبياء الخمسة والعشرين وغيرها من قصص القرآن، بالآيات نفسها مع التلاوة.',
    keywords: ['stories of the prophets', 'Quran stories', 'prophets in the Quran', 'story of Yusuf', 'story of Musa'],
    keywordsAr: ['قصص الأنبياء', 'قصص القرآن', 'قصة يوسف', 'قصة موسى'],
    points: ['25 prophets', 'Passages of the Quran', 'Translation', 'Recitation'],
    changefreq: 'monthly',
    priority: '0.8',
  },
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
    title: 'Manzil Dua — Full Arabic Text, Translation & Audio | Quran Studio',
    description: 'Read and listen to the full Manzil: ayat from 14 surahs recited for protection and as ruqyah, in Arabic with English translation and recitation.',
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
  {
    route: '/quran-video-maker',
    name: 'Quran Video Maker',
    nameAr: 'صانع المقاطع القرآنية',
    title: 'Free Quran Video Maker — Create Quran Reels, TikTok & Shorts | Quran Studio',
    description: 'Turn any ayah into a vertical Quran video free: choose the ayahs and a reciter or your own recitation, a template or background, with the words synced. Export MP4 1080×1920.',
    titleAr: 'صانع المقاطع القرآنية المجاني — Reels وTikTok وShorts | Quran Studio',
    descriptionAr: 'حوّل أي آية إلى مقطع قرآني عمودي مجانًا: اختر الآيات والقارئ أو تلاوتك وقالبًا أو خلفية مع مزامنة الكلمات، ثم صدّر MP4 بدقة 1080×1920.',
    keywords: ['Quran video maker', 'Quran video creator', 'Quran reels maker', 'Islamic video studio', 'Quran TikTok video', 'Quran shorts', 'free Quran video editor'],
    keywordsAr: ['صانع مقاطع قرآنية', 'تصميم فيديو قرآن', 'مقاطع قرآن ريلز', 'استوديو فيديو إسلامي'],
    points: ['Verified Quran text in every frame', 'Many reciters, or your own recitation', 'Word-by-word timing', 'Ready templates with moving backgrounds', 'Vertical MP4, 1080×1920, 30 seconds to 3 minutes'],
    changefreq: 'monthly',
    priority: '0.9',
  },
  {
    route: '/daily-newsletter',
    name: 'Daily Islamic Newsletter',
    nameAr: 'النشرة الإسلامية اليومية',
    title: 'Daily Islamic Newsletter — Ayah, Hadith, Dua & Prayer Times by Email | Quran Studio',
    description: 'A free email every morning: an ayah, a hadith with its book and number, a dua and dhikr, Islamic news and the prayer times of your city, in 14 languages.',
    titleAr: 'النشرة الإسلامية اليومية — آية وحديث ودعاء ومواقيت الصلاة | Quran Studio',
    descriptionAr: 'رسالة مجانية كل صباح: آية وحديث بكتابه ورقمه ودعاء وذكر وأخبار إسلامية ومواقيت الصلاة في مدينتك، بأربع عشرة لغة.',
    keywords: ['Islamic newsletter', 'daily hadith email', 'ayah of the day', 'hadith of the day', 'dua of the day'],
    keywordsAr: ['نشرة إسلامية', 'آية اليوم', 'حديث اليوم', 'دعاء اليوم'],
    points: ['Ayah of the day', 'Hadith of the day with book and number', 'Dua and dhikr of the day', 'Islamic news', 'Prayer times for your city'],
    changefreq: 'daily',
    priority: '0.7',
  },
  {
    route: '/about',
    name: 'About Quran Studio',
    nameAr: 'حول Quran Studio',
    title: 'About Quran Studio — Free Quran, Hadith and Islamic Learning',
    description: 'Quran Studio is a free, non-commercial platform for the Quran, the Sunnah and authentic Islamic learning. Who builds it, where the content comes from and how to reach us.',
    titleAr: 'حول Quran Studio — القرآن والحديث والعلم الشرعي مجانًا',
    descriptionAr: 'منصة مجانية غير تجارية لنشر القرآن والسنة والعلم الشرعي الصحيح: من يبنيها، وما مصادر محتواها، وكيف تتواصل معنا.',
    keywords: ['about Quran Studio'],
    keywordsAr: ['حول Quran Studio'],
    points: ['Free for everyone, without ads', 'Every ayah from published, checked editions', 'Every hadith with its book and number', 'Built and run by a small team'],
    changefreq: 'monthly',
    priority: '0.4',
  },
  {
    route: '/sadaqah',
    name: 'Sadaka Now — support Quran Studio',
    nameAr: 'تصدّق الآن — ادعم Quran Studio',
    title: 'Sadaka Now — Support Quran Studio, a Free Quran Platform',
    description: 'Help keep Quran Studio free and online for everyone with a voluntary sadaqah: servers, Quran recitations and new features. See how to give and what it helps with.',
    titleAr: 'تصدّق الآن — ادعم Quran Studio المنصة القرآنية المجانية',
    descriptionAr: 'ساعد على إبقاء Quran Studio مجانيًا ومتاحًا للجميع بصدقة تطوّع: الخوادم وتلاوات القرآن والميزات الجديدة. تعرّف على طريقة التبرع وفيمَ تساعد.',
    keywords: ['sadaqah', 'sadaka', 'support a Quran app', 'donate to a Quran website'],
    keywordsAr: ['صدقة', 'دعم تطبيق القرآن', 'تبرع لموقع قرآن'],
    points: ['Voluntary sadaqah of any amount', 'Helps with servers, recitations and new features', 'Everything stays free, whether you give or not'],
    changefreq: 'monthly',
    priority: '0.5',
  },
  {
    route: '/contact',
    name: 'Contact us',
    nameAr: 'تواصل معنا',
    title: 'Contact Quran Studio — Questions, Corrections and Feedback',
    description: 'Write to Quran Studio: ask a question, report a mistake in a text or a problem on the site, or send your feedback.',
    titleAr: 'تواصل مع Quran Studio — أسئلة وتصحيحات وملاحظات',
    descriptionAr: 'راسل Quran Studio: اطرح سؤالًا، أو أبلغ عن خطأ في نص أو مشكلة في الموقع، أو أرسل ملاحظاتك.',
    keywords: ['contact Quran Studio'],
    keywordsAr: ['تواصل معنا'],
    points: ['Ask a question', 'Report a wrong text or a problem', 'Send feedback'],
    changefreq: 'monthly',
    priority: '0.3',
  },
];

export const QURAN_SEO = {
  title: 'Read & Listen to the Quran Online — All 114 Surahs with Audio | Quran Studio',
  description: 'Browse all 114 surahs and 30 juz of the Holy Quran. Read the verified Arabic text and listen with word-by-word highlighting, translations in many languages, tafsir and MP3 downloads. Free, no sign-in.',
  titleAr: 'القرآن الكريم — قراءة واستماع، 114 سورة كاملة | Quran Studio',
  descriptionAr: 'تصفّح سور القرآن الكريم الـ114 وأجزاءه الثلاثين، واقرأ النص الموثّق بالرسم العثماني واستمع إلى التلاوة كلمة كلمة مع الترجمات والتفسير وتحميل MP3. مجانًا ودون تسجيل.',
};

/** One surah, for the built page and the live one. */
/** Other names or spellings people search a surah by. */
const ALSO: Record<number, string> = { 9: "Bara'ah", 17: 'Bani Israil', 36: 'Yaseen', 41: 'Ha Mim Sajdah', 94: 'Al-Inshirah', 111: 'Al-Lahab' };

/** The juz known by a name of their own. */
export const JUZ_NAMES: Record<number, [en: string, ar: string]> = { 28: ["Juz Qad Sami'a", 'جزء قد سمع'], 29: ['Juz Tabarak', 'جزء تبارك'], 30: ['Juz Amma', 'جزء عمّ'] };

export function juzSeo(j: number, ar: boolean) {
  const name = JUZ_NAMES[j]?.[ar ? 1 : 0];
  return ar
    ? { title: `الجزء ${j}${name ? ` (${name})` : ''} من القرآن الكريم — النص الكامل والسور | Quran Studio`, description: `اقرأ الجزء ${j} من القرآن الكريم كاملًا بالرسم العثماني الموثّق، مع سوره وآياته، وافتح أي سورة للاستماع إلى التلاوة. مجانًا ودون حساب.` }
    : { title: `Juz ${j}${name ? ` (${name})` : ''} — Arabic Text, Translation & Surahs | Quran Studio`, description: `Read juz ${j}${name ? ` (${name})` : ''} of the Quran in Arabic with English translation: where it starts and ends, its surahs and ayahs, with recitation for every surah. Free, no account.` };
}

/** Single-subject pages (seo/content.ts holds their text). English only. */
export const ARTICLE_SEO: { route: string; name: string; title: string; description: string; intro: string }[] = [
  {
    route: '/99-names-of-allah',
    name: '99 Names of Allah',
    title: '99 Names of Allah (Asma ul Husna) — Arabic & Meaning | Quran Studio',
    description: 'All 99 Names of Allah (Asma ul Husna) in Arabic with transliteration and English meaning, in one list, from Ar-Rahman to As-Saboor.',
    intro: 'The 99 Names of Allah, called Asma ul Husna (the Most Beautiful Names), listed in their usual order with the Arabic, the transliteration and the meaning in English.',
  },
  {
    route: '/ayatul-kursi',
    name: 'Ayatul Kursi',
    title: 'Ayatul Kursi (Quran 2:255) — Arabic, Translation & Word Meaning | Quran Studio',
    description: 'Ayatul Kursi in verified Uthmani Arabic, with English translation and the meaning word by word. It is ayah 255 of Surah Al-Baqarah. Read and listen free.',
    intro: 'Ayatul Kursi (the Verse of the Footstool) is ayah 255 of Surah Al-Baqarah, the second surah of the Quran. Here it is in Arabic, with its translation and the meaning of each word.',
  },
  {
    route: '/quranic-duas',
    name: 'Duas from the Quran',
    title: 'Quranic Duas — 56 Duas from the Quran with Arabic & Meaning | Quran Studio',
    description: 'Duas from the Quran, among them the Rabbana duas, each with Arabic, transliteration, English meaning and the surah and ayah it comes from.',
    intro: 'Duas in the words of the Quran, among them those that begin with Rabbana (“our Lord”). Each one has the Arabic, a transliteration, the meaning and its surah and ayah.',
  },
  {
    route: '/40-hadith-nawawi',
    name: '40 Hadith an-Nawawi',
    title: '40 Hadith Nawawi — All 42 Hadiths in Arabic & English | Quran Studio',
    description: 'The complete 40 Hadith of Imam an-Nawawi (al-Arba’in an-Nawawiyyah): all 42 hadiths in Arabic with English translation and their sources, on one page.',
    intro: 'The Forty Hadith of Imam an-Nawawi (died 676 AH / 1277 CE) is a short collection of hadiths on the foundations of Islam. Although it is called “forty”, it has 42 hadiths. All of them are here in Arabic and English.',
  },
  {
    route: '/40-hadith-qudsi',
    name: '40 Hadith Qudsi',
    title: '40 Hadith Qudsi — Complete, in Arabic & English | Quran Studio',
    description: 'Forty Hadith Qudsi in Arabic with English translation and their sources, complete on one page. What a hadith qudsi is and how it differs from the Quran.',
    intro: 'A hadith qudsi is a hadith in which the Prophet Muhammad ﷺ relates words of Allah. It is not part of the Quran. These forty are here complete, in Arabic and English, with the book each is taken from.',
  },
];

export function surahSeo(s: { number: number; translit: string; arabic: string; english: string; ayahs: number; makki: boolean }, ar: boolean) {
  return ar
    ? {
        title: `سورة ${s.arabic} — قراءة واستماع مع التفسير والترجمة | Quran Studio`,
        description: `اقرأ سورة ${s.arabic} واستمع إليها: السورة رقم ${s.number} في المصحف، عدد آياتها ${s.ayahs}، ${s.makki ? 'مكية' : 'مدنية'}. النص العثماني الموثّق مع إبراز الكلمات أثناء التلاوة والتفسير والترجمة وتحميل MP3.`,
      }
    : {
        title: `Surah ${s.translit}${ALSO[s.number] ? ` (${ALSO[s.number]})` : ''} ${s.arabic} — Arabic, English Translation & Audio`,
        description: `Read Surah ${s.translit} (${s.english}) in Arabic with English translation and listen word by word. Surah ${s.number}, ${s.ayahs} ayahs, ${s.makki ? 'Makki' : 'Madani'}. Tafsir and MP3 download, free.`,
      };
}

/** Titles for the live page: English, or Arabic on the Arabic site. */
export function seoFor(path: string, lang: string): { title: string; description: string } | null {
  const ar = lang === 'ar';
  if (path === '/') return ar ? { title: HOME_SEO.titleAr, description: HOME_SEO.descriptionAr } : { title: HOME_SEO.title, description: HOME_SEO.description };
  const juz = /^\/juz\/(\d+)$/.exec(path);
  if (juz) return juzSeo(Number(juz[1]), ar);
  const article = ARTICLE_SEO.find((x) => x.route === path);
  if (article) return { title: article.title, description: article.description };
  const s = path === '/quran' ? QURAN_SEO : SECTION_SEO.find((x) => x.route === path);
  if (!s) return null;
  return ar ? { title: s.titleAr, description: s.descriptionAr } : { title: s.title, description: s.description };
}
