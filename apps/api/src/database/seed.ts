import mysql from 'mysql2/promise';
import { getMysqlPool } from './mysql.js';
import { SURAHS_114 } from './surahs-data.js';

/**
 * Normalizes Arabic text strictly for the separate search_text_normalized column.
 * Canonical text_canonical is NEVER altered or normalized.
 */
export function normalizeArabicForSearch(text: string): string {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

const DEMO_EDITION_ID = 'tanzil-uthmani-dev-sample-v1';
const DEMO_TRANSLATION_ID = 'en-sahih-dev-sample-v1';

const SAMPLE_AYAHS: Array<{
  surah: number;
  ayah: number;
  arabic: string;
  english: string;
  juz: number;
  page: number;
}> = [
  {
    surah: 1,
    ayah: 1,
    arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    english: 'In the name of Allah, the Entirely Merciful, the Especially Merciful.',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 2,
    arabic: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ',
    english: '[All] praise is [due] to Allah, Lord of the worlds -',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 3,
    arabic: 'الرَّحْمَٰنِ الرَّحِيمِ',
    english: 'The Entirely Merciful, the Especially Merciful,',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 4,
    arabic: 'مَالِكِ يَوْمِ الدِّينِ',
    english: 'Sovereign of the Day of Recompense.',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 5,
    arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
    english: 'It is You we worship and You we ask for help.',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 6,
    arabic: 'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ',
    english: 'Guide us to the straight path -',
    juz: 1,
    page: 1,
  },
  {
    surah: 1,
    ayah: 7,
    arabic: 'صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    english: 'The path of those upon whom You have bestowed favor, not of those who have evoked [Your] anger or of those who are astray.',
    juz: 1,
    page: 1,
  },
  {
    surah: 112,
    ayah: 1,
    arabic: 'قُلْ هُوَ اللَّهُ أَحَدٌ',
    english: 'Say, "He is Allah, [who is] One,',
    juz: 30,
    page: 604,
  },
  {
    surah: 112,
    ayah: 2,
    arabic: 'اللَّهُ الصَّمَدُ',
    english: 'Allah, the Eternal Refuge.',
    juz: 30,
    page: 604,
  },
  {
    surah: 112,
    ayah: 3,
    arabic: 'لَمْ يَلِدْ وَلَمْ يُولَدْ',
    english: 'He neither begets nor is born,',
    juz: 30,
    page: 604,
  },
  {
    surah: 112,
    ayah: 4,
    arabic: 'وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ',
    english: 'Nor is there to Him any equivalent."',
    juz: 30,
    page: 604,
  },
];

export async function runSeed(): Promise<void> {
  const pool = getMysqlPool();
  if (!pool) {
    throw new Error('MySQL environment variables are not configured.');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Seed Roles
    for (const [name, desc] of [
      ['user', 'Standard creator account'],
      ['reviewer', 'Quran/alignment verification reviewer'],
      ['admin', 'Platform and canonical edition administrator'],
    ]) {
      await conn.query(
        'INSERT INTO roles (name, description) VALUES (?, ?) ON DUPLICATE KEY UPDATE description = VALUES(description)',
        [name, desc],
      );
    }

    // 2. Seed 114 Surahs
    for (const s of SURAHS_114) {
      await conn.query(
        `INSERT INTO quran_surahs (surah_number, name_arabic, name_transliteration, name_english, revelation_place, ayah_count)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name_arabic = VALUES(name_arabic)`,
        [s.number, s.arabic, s.translit, s.english, s.place, s.ayahs],
      );
    }

    // 3. Seed Dev-Sample Quran Edition (explicitly marked is_demo_sample = TRUE)
    await conn.query(
      `INSERT INTO quran_editions (id, code, name, reading, script_type, source_name, source_url, license_name, version, is_approved, is_active, is_demo_sample)
       VALUES (?, 'uthmani-dev-sample', 'Uthmani (Dev Sample: Al-Fatihah & Al-Ikhlas)', 'hafs_an_asim', 'uthmani', 'Tanzil Project (Dev Subset)', 'https://tanzil.net/', 'CC-BY-3.0', '1.0.0-dev', TRUE, TRUE, TRUE)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [DEMO_EDITION_ID],
    );

    // 4. Seed Sample Translation
    await conn.query(
      `INSERT INTO translations (id, language_code, name, translator_name, source_name, license_name, version, is_approved)
       VALUES (?, 'en', 'Sahih International (English)', 'Saheeh International', 'Tanzil / Public Reference', 'Attribution Required', '1.0.0-dev', TRUE)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [DEMO_TRANSLATION_ID],
    );

    const extraTranslations: Array<[string, string, string, string]> = [
      ['ta-janturst-v1', 'ta', 'தமிழ் — Jan Turst Foundation', 'Jan Turst Foundation'],
      ['hi-farooq-v1', 'hi', 'हिन्दी — Muhammad Farooq Khan', 'Muhammad Farooq Khan'],
      ['ur-jalandhry-v1', 'ur', 'اردو — Fateh Muhammad Jalandhry', 'Fateh Muhammad Jalandhry'],
      ['id-indonesian-v1', 'id', 'Bahasa Indonesia — Kemenag RI', 'Kementerian Agama RI'],
      ['fr-hamidullah-v1', 'fr', 'Français — Muhammad Hamidullah', 'Muhammad Hamidullah'],
      ['tr-diyanet-v1', 'tr', 'Türkçe — Diyanet İşleri', 'Diyanet İşleri Başkanlığı'],
      ['ms-basmeih-v1', 'ms', 'Bahasa Melayu — Abdullah Basmeih', 'Abdullah Muhammad Basmeih'],
      ['bn-muhiuddin-v1', 'bn', 'বাংলা — Muhiuddin Khan', 'Muhiuddin Khan'],
    ];
    for (const [tid, lang, tname, translator] of extraTranslations) {
      await conn.query(
        `INSERT INTO translations (id, language_code, name, translator_name, source_name, license_name, version, is_approved)
         VALUES (?, ?, ?, ?, 'Tanzil / Public Reference', 'Attribution Required', '1.0.0', TRUE)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [tid, lang, tname, translator],
      );
    }

    const fatihahByLang: Record<string, string[]> = {
      'ta-janturst-v1': [
        'அளவற்ற அருளாளனும், நிகரற்ற அன்புடையோனுமாகிய அல்லாஹ்வின் திருப்பெயரால் (துவங்குகிறேன்).',
        'அனைத்துப் புகழும், அகிலங்கள் எல்லாவற்றையும் படைத்து வளர்த்துப் பரிபக்குவப்படுத்தும் அல்லாஹ்வுக்கே உரியது.',
        '(அவன்) அளவற்ற அருளாளன்; நிகரற்ற அன்புடையோன்.',
        'நியாயத் தீர்ப்பு நாளின் அதிபதி(யும் அவனே).',
        '(இறைவா!) உன்னையே நாங்கள் வணங்குகிறோம்; உன்னிடமே நாங்கள் உதவியும் தேடுகிறோம்.',
        'நீ எங்களை நேர்வழியில் நடத்துவாயாக!',
        'அது நீ எவர்களுக்கு அருள் புரிந்தாயோ அவர்களின் வழி; உன்னுடைய கோபத்திற்கு ஆளானவர்களின் வழியுமல்ல; வழிகெட்டவர்களின் வழியுமல்ல.',
      ],
      'hi-farooq-v1': [
        'अल्लाह के नाम से जो बड़ा कृपालु और अत्यन्त दयावान है।',
        'सब प्रशंसा अल्लाह के लिए है जो सारे संसार का रब है।',
        'बड़ा कृपालु, अत्यन्त दयावान है।',
        'बदले के दिन का स्वामी है।',
        'हम तेरी ही इबादत करते हैं और तुझी से मदद माँगते हैं।',
        'हमें सीधा मार्ग दिखा।',
        'उन लोगों का मार्ग जिन पर तूने अनुग्रह किया, न कि उनका जिन पर क्रोध हुआ और न भटके हुओं का।',
      ],
      'ur-jalandhry-v1': [
        'شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے۔',
        'سب تعریف اللہ ہی کے لیے ہے جو تمام جہانوں کا پالنے والا ہے۔',
        'بڑا مہربان نہایت رحم والا ہے۔',
        'انصاف کے دن کا مالک ہے۔',
        'ہم تیری ہی عبادت کرتے ہیں اور تجھ ہی سے مدد مانگتے ہیں۔',
        'ہمیں سیدھا راستہ دکھا۔',
        'ان لوگوں کا راستہ جن پر تو نے انعام کیا، نہ ان کا جن پر غضب کیا گیا اور نہ گمراہوں کا۔',
      ],
      'id-indonesian-v1': [
        'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.',
        'Segala puji bagi Allah, Tuhan seluruh alam.',
        'Yang Maha Pengasih, Maha Penyayang.',
        'Pemilik hari pembalasan.',
        'Hanya kepada Engkaulah kami menyembah dan hanya kepada Engkaulah kami mohon pertolongan.',
        'Tunjukilah kami jalan yang lurus.',
        '(yaitu) jalan orang-orang yang telah Engkau beri nikmat kepadanya; bukan (jalan) mereka yang dimurkai, dan bukan (pula jalan) mereka yang sesat.',
      ],
      'fr-hamidullah-v1': [
        'Au nom d’Allah, le Tout Miséricordieux, le Très Miséricordieux.',
        'Louange à Allah, Seigneur de l’univers.',
        'Le Tout Miséricordieux, le Très Miséricordieux,',
        'Maître du Jour de la rétribution.',
        'C’est Toi [Seul] que nous adorons, et c’est Toi [Seul] dont nous implorons secours.',
        'Guide-nous dans le droit chemin,',
        'le chemin de ceux que Tu as comblés de faveurs, non pas de ceux qui ont encouru Ta colère, ni des égarés.',
      ],
      'tr-diyanet-v1': [
        'Rahmân ve Rahîm olan Allah’ın adıyla.',
        'Hamd, âlemlerin Rabbi Allah’a mahsustur.',
        'O, Rahmân’dır, Rahîm’dir.',
        'Din (ceza/hesap) gününün sahibidir.',
        'Ancak sana kulluk eder ve ancak senden yardım dileriz.',
        'Bizi doğru yola ilet.',
        'Kendilerine nimet verdiklerinin yoluna; gazaba uğramışların ve sapkınların yoluna değil.',
      ],
      'ms-basmeih-v1': [
        'Dengan nama Allah, Yang Maha Pemurah, lagi Maha Mengasihani.',
        'Segala puji tertentu bagi Allah, Tuhan yang memelihara dan mentadbirkan sekalian alam.',
        'Yang Maha Pemurah, lagi Maha Mengasihani.',
        'Yang Menguasai pemerintahan hari Pembalasan (hari Akhirat).',
        'Engkaulah sahaja (Ya Allah) Yang Kami sembah, dan kepada Engkaulah sahaja kami memohon pertolongan.',
        'Tunjukilah kami jalan yang lurus.',
        'Iaitu jalan orang-orang yang Engkau telah kurniakan nikmat kepada mereka, bukan (jalan) orang-orang yang Engkau telah murkai, dan bukan pula (jalan) orang-orang yang sesat.',
      ],
      'bn-muhiuddin-v1': [
        'শুরু করছি আল্লাহর নামে যিনি পরম করুণাময়, অতি দয়ালু।',
        'যাবতীয় প্রশংসা আল্লাহ তা’আলার যিনি সকল সৃষ্টি জগতের পালনকর্তা।',
        'যিনি নিতান্ত মেহেরবান ও দয়ালু।',
        'যিনি বিচার দিনের মালিক।',
        'আমরা একমাত্র তোমারই ইবাদত করি এবং শুধুমাত্র তোমারই সাহায্য প্রার্থনা করি।',
        'আমাদেরকে সরল পথ দেখাও।',
        'সে সমস্ত লোকের পথ, যাদেরকে তুমি নেয়ামত দান করেছ। তাদের পথ নয়, যাদের প্রতি তোমার গজব নাযিল হয়েছে এবং যারা পথভ্রষ্ট হয়েছে।',
      ],
    };

    for (const [tid, ayahsList] of Object.entries(fatihahByLang)) {
      for (let i = 0; i < ayahsList.length; i++) {
        await conn.query(
          `INSERT INTO ayah_translations (translation_id, surah_number, ayah_number, text_translated)
           VALUES (?, 1, ?, ?)
           ON DUPLICATE KEY UPDATE text_translated = VALUES(text_translated)`,
          [tid, i + 1, ayahsList[i]],
        );
      }
    }

    // 5. Seed Canonical Ayahs & Word Tokens
    for (const item of SAMPLE_AYAHS) {
      const normalized = normalizeArabicForSearch(item.arabic);
      await conn.query(
        `INSERT IGNORE INTO quran_ayahs (edition_id, surah_number, ayah_number, text_canonical, search_text_normalized, juz_number, page_number)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [DEMO_EDITION_ID, item.surah, item.ayah, item.arabic, normalized, item.juz, item.page],
      );

      const [ayahRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT id FROM quran_ayahs WHERE edition_id = ? AND surah_number = ? AND ayah_number = ?',
        [DEMO_EDITION_ID, item.surah, item.ayah],
      );
      const ayahId = ayahRows[0]?.id as number;

      const tokens = item.arabic.split(/\s+/).filter(Boolean);
      for (let i = 0; i < tokens.length; i++) {
        await conn.query(
          `INSERT IGNORE INTO quran_words (edition_id, ayah_id, word_position, token_canonical)
           VALUES (?, ?, ?, ?)`,
          [DEMO_EDITION_ID, ayahId, i + 1, tokens[i]],
        );
      }

      await conn.query(
        `INSERT IGNORE INTO ayah_translations (translation_id, surah_number, ayah_number, text_translated)
         VALUES (?, ?, ?, ?)`,
        [DEMO_TRANSLATION_ID, item.surah, item.ayah, item.english],
      );
    }

    // 6. Seed Verified & Trending Qaris + Recitation Metadata
    for (const [id, name, nameAr, reading, style] of [
      ['reciter-husary-dev', 'Mahmoud Khalil Al-Husary', 'محمود خليل الحصري', 'hafs_an_asim', 'Murattal'],
      ['reciter-mishary-dev', 'Mishary Rashid Alafasy', 'مشاري راشد العفاسي', 'hafs_an_asim', 'Murattal'],
      ['reciter-sudais', 'Abdul Rahman Al-Sudais', 'عبد الرحمن السديس', 'hafs_an_asim', 'Murattal'],
      ['reciter-muaiqly', 'Maher Al-Muaiqly', 'ماهر المعيقلي', 'hafs_an_asim', 'Murattal'],
      ['reciter-dosari', 'Yasser Al-Dosari', 'ياسر الدوسري', 'hafs_an_asim', 'Mujawwad'],
      ['reciter-shuraim', 'Saud Al-Shuraim', 'سعود الشريم', 'hafs_an_asim', 'Murattal'],
      ['reciter-ghamdi', 'Saad Al-Ghamdi', 'سعد الغامدي', 'hafs_an_asim', 'Murattal'],
      ['reciter-abkar', 'Idris Abkar', 'إدريس أبكر', 'hafs_an_asim', 'Mujawwad'],
      ['reciter-qatami', 'Nasser Al-Qatami', 'ناصر القطامي', 'hafs_an_asim', 'Murattal'],
      ['reciter-shatri', 'Abu Bakr Al-Shatri', 'أبو بكر الشاطري', 'hafs_an_asim', 'Murattal'],
      ['reciter-omar-hisham', 'Omar Hisham Al-Arabi', 'عمر هشام العربي', 'hafs_an_asim', 'Mujawwad'],
      ['reciter-baleela', 'Bandar Baleela', 'بندر بليلة', 'hafs_an_asim', 'Murattal'],
    ]) {
      await conn.query(
        `INSERT INTO reciters (id, name, name_arabic, reading, style, is_active)
         VALUES (?, ?, ?, ?, ?, TRUE)
         ON DUPLICATE KEY UPDATE name = VALUES(name), name_arabic = VALUES(name_arabic), style = VALUES(style)`,
        [id, name, nameAr, reading, style],
      );
    }

    for (const [id, reciterId, surah, aStart, aEnd, durMs] of [
      ['11111111-1111-4111-8111-111111111001', 'reciter-husary-dev', 1, 1, 7, 38000],
      ['11111111-1111-4111-8111-111111111112', 'reciter-mishary-dev', 112, 1, 4, 15000],
      ['11111111-1111-4111-8111-111111111003', 'reciter-mishary-dev', 1, 1, 7, 34000],
      ['11111111-1111-4111-8111-111111111004', 'reciter-sudais', 1, 1, 7, 32000],
      ['11111111-1111-4111-8111-111111111005', 'reciter-muaiqly', 1, 1, 7, 35000],
      ['11111111-1111-4111-8111-111111111006', 'reciter-dosari', 1, 1, 7, 39000],
      ['11111111-1111-4111-8111-111111111007', 'reciter-shuraim', 1, 1, 7, 31000],
      ['11111111-1111-4111-8111-111111111008', 'reciter-ghamdi', 1, 1, 7, 36000],
      ['11111111-1111-4111-8111-111111111009', 'reciter-abkar', 1, 1, 7, 42000],
      ['11111111-1111-4111-8111-111111111010', 'reciter-qatami', 1, 1, 7, 40000],
      ['11111111-1111-4111-8111-111111111011', 'reciter-shatri', 1, 1, 7, 37000],
      ['11111111-1111-4111-8111-111111111012', 'reciter-omar-hisham', 1, 1, 7, 44000],
      ['11111111-1111-4111-8111-111111111013', 'reciter-baleela', 1, 1, 7, 35000],
    ] as const) {
      await conn.query(
        `INSERT IGNORE INTO recitations
         (id, reciter_id, surah_number, ayah_start, ayah_end, reading, duration_ms, license_type, attribution_text)
         VALUES (?, ?, ?, ?, ?, 'hafs_an_asim', ?, 'Public Reference Metadata', 'Verified reciter metadata')`,
        [id, reciterId, surah, aStart, aEnd, durMs],
      );
    }

    // 7. Seed 6 Initial 9:16 Templates
    const templates = [
      {
        id: 'mosque-sunset-v1',
        version: '1.0.0',
        category: 'mosque_architecture',
        name: 'Mosque Sunset',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/hero-mosque.jpg',
          durationLabel: '0:30',
          backgroundColor: '#12101A',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F5F1E8',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'peaceful-night-v1',
        version: '1.0.0',
        category: 'reflection_inspiration',
        name: 'Peaceful Night',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-night-moon.jpg',
          durationLabel: '0:45',
          backgroundColor: '#07111F',
          arabicFont: 'Amiri',
          arabicFontSize: 66,
          arabicColor: '#F5F1E8',
          highlightColor: '#93C5FD',
        },
      },
      {
        id: 'nature-waterfall-v1',
        version: '1.0.0',
        category: 'cinematic_nature',
        name: 'Nature & Waterfall',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-waterfall.jpg',
          durationLabel: '0:30',
          backgroundColor: '#051B14',
          arabicFont: 'Amiri',
          arabicFontSize: 66,
          arabicColor: '#FFFFFF',
          highlightColor: '#34D399',
        },
      },
      {
        id: 'makkah-madinah-v1',
        version: '1.0.0',
        category: 'mosque_architecture',
        name: 'Makkah & Madinah',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-kaaba.jpg',
          durationLabel: '0:30',
          backgroundColor: '#161D29',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F5F1E8',
          highlightColor: '#FBBF24',
        },
      },
      {
        id: 'floral-serenity-v1',
        version: '1.0.0',
        category: 'minimal_arabic',
        name: 'Floral Serenity',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-blossom.jpg',
          durationLabel: '0:30',
          backgroundColor: '#181C2E',
          arabicFont: 'Amiri',
          arabicFontSize: 64,
          arabicColor: '#F5F1E8',
          highlightColor: '#F9A8D4',
        },
      },
      {
        id: 'starry-sky-v1',
        version: '1.0.0',
        category: 'dark_luxury',
        name: 'Starry Sky',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-desert.jpg',
          durationLabel: '0:30',
          backgroundColor: '#090D16',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F8FAFC',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'quran-rehal-gold-v1',
        version: '1.0.0',
        category: 'reflection_inspiration',
        name: 'Sacred Rehal & Light',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/quran-rehal.jpg',
          durationLabel: '0:30',
          backgroundColor: '#0D131F',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F5F1E8',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'dawn-fajr-sunrise-v1',
        version: '1.0.0',
        category: 'cinematic_nature',
        name: 'Fajr Dawn Horizon',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/phone-sunrise.jpg',
          durationLabel: '0:30',
          backgroundColor: '#16111B',
          arabicFont: 'Amiri',
          arabicFontSize: 66,
          arabicColor: '#FFF7ED',
          highlightColor: '#F59E0B',
        },
      },
      {
        id: 'grand-arch-sanctuary-v1',
        version: '1.0.0',
        category: 'mosque_architecture',
        name: 'Grand Arch Sanctuary',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/hero-arch-mosque.jpg',
          durationLabel: '0:30',
          backgroundColor: '#08121E',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F5F1E8',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'ramadan-crescent-gold-v1',
        version: '1.0.0',
        category: 'dark_luxury',
        name: 'Ramadan Crescent Gold',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-night-moon.jpg',
          durationLabel: '0:30',
          backgroundColor: '#050C17',
          arabicFont: 'Amiri',
          arabicFontSize: 70,
          arabicColor: '#FEF3C7',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'haramain-sanctuary-v1',
        version: '1.0.0',
        category: 'mosque_architecture',
        name: 'Haramain Marble Serenity',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-kaaba.jpg',
          durationLabel: '0:30',
          backgroundColor: '#0E1420',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F8FAFC',
          highlightColor: '#EAB308',
        },
      },
      {
        id: 'emerald-oasis-v1',
        version: '1.0.0',
        category: 'cinematic_nature',
        name: 'Emerald Oasis Flow',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-waterfall.jpg',
          durationLabel: '0:30',
          backgroundColor: '#061A17',
          arabicFont: 'Amiri',
          arabicFontSize: 66,
          arabicColor: '#ECFDF5',
          highlightColor: '#34D399',
        },
      },
      {
        id: 'minimal-ivory-naskh-v1',
        version: '1.0.0',
        category: 'minimal_arabic',
        name: 'Minimal Ivory Calligraphy',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-blossom.jpg',
          durationLabel: '0:30',
          backgroundColor: '#111827',
          arabicFont: 'Amiri',
          arabicFontSize: 72,
          arabicColor: '#F5F1E8',
          highlightColor: '#D4AF6A',
        },
      },
      {
        id: 'desert-tahajjud-v1',
        version: '1.0.0',
        category: 'reflection_inspiration',
        name: 'Tahajjud Desert Calm',
        spec: {
          width: 1080,
          height: 1920,
          fps: 30,
          safeMarginPx: 96,
          thumbnailUrl: '/images/tpl-desert.jpg',
          durationLabel: '0:30',
          backgroundColor: '#070E1A',
          arabicFont: 'Amiri',
          arabicFontSize: 68,
          arabicColor: '#F5F1E8',
          highlightColor: '#60A5FA',
        },
      },
    ];

    for (const tpl of templates) {
      await conn.query(
        `INSERT INTO templates (id, version, category, name, aspect_ratio, spec_json, is_active)
         VALUES (?, ?, ?, ?, '9:16', ?, TRUE)
         ON DUPLICATE KEY UPDATE name = VALUES(name), spec_json = VALUES(spec_json)`,
        [tpl.id, tpl.version, tpl.category, tpl.name, JSON.stringify(tpl.spec)],
      );
    }

    await conn.commit();
    console.log('Seed complete (roles, 114 surahs, dev sample edition, ayahs, reciters, templates).');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('seed.ts')) {
  runSeed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
