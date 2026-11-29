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
       VALUES (?, 'en', 'Sahih International (Dev Sample)', 'Saheeh International', 'Tanzil / Public Reference', 'Attribution Required', '1.0.0-dev', TRUE)
       ON DUPLICATE KEY UPDATE name = VALUES(name)`,
      [DEMO_TRANSLATION_ID],
    );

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

    // 6. Seed Dev Sample Reciters & Recitation Metadata (licensed/sample metadata only)
    for (const [id, name, nameAr, reading, style] of [
      ['reciter-husary-dev', 'Mahmoud Khalil Al-Husary (Dev Sample)', 'محمود خليل الحصري', 'hafs_an_asim', 'Murattal'],
      ['reciter-mishary-dev', 'Mishary Rashid Alafasy (Dev Sample)', 'مشاري راشد العفاسي', 'hafs_an_asim', 'Murattal'],
    ]) {
      await conn.query(
        `INSERT INTO reciters (id, name, name_arabic, reading, style, is_active)
         VALUES (?, ?, ?, ?, ?, TRUE)
         ON DUPLICATE KEY UPDATE name = VALUES(name)`,
        [id, name, nameAr, reading, style],
      );
    }

    for (const [id, reciterId, surah, aStart, aEnd, durMs] of [
      ['11111111-1111-4111-8111-111111111001', 'reciter-husary-dev', 1, 1, 7, 38000],
      ['11111111-1111-4111-8111-111111111112', 'reciter-mishary-dev', 112, 1, 4, 15000],
    ] as const) {
      await conn.query(
        `INSERT IGNORE INTO recitations
         (id, reciter_id, surah_number, ayah_start, ayah_end, reading, duration_ms, license_type, attribution_text)
         VALUES (?, ?, ?, ?, ?, 'hafs_an_asim', ?, 'Dev Sample Metadata', 'Demo recitation metadata for alignment PoC')`,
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
