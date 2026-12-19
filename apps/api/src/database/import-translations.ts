/**
 * Fills the Studio's translation tables (translations, ayah_translations) from the same Quran
 * data provider the public reader uses (Qurani.ai). Safe to run again: rows are upserted.
 *
 *   npx tsx src/database/import-translations.ts            all editions below
 *   npx tsx src/database/import-translations.ts en.sahih   only these
 */
import type mysql from 'mysql2/promise';
import { closeMysqlPool, getMysqlPool } from './mysql.js';
import { SURAHS_114 } from './surahs-data.js';
import { getPassage } from '../integrations/qurani/qurani.service.js';

/** Provider edition → our id, language, name, translator. */
const EDITIONS: Array<[string, string, string, string, string]> = [
  ['en.sahih', 'en-sahih', 'en', 'Sahih International', 'Saheeh International'],
  ['en.pickthall', 'en-pickthall', 'en', 'Pickthall', 'Mohammed Marmaduke William Pickthall'],
  ['ur.jalandhry', 'ur-jalandhry', 'ur', 'Jalandhry (Urdu)', 'Fateh Muhammad Jalandhry'],
  ['ur.junagarhi', 'ur-junagarhi', 'ur', 'Junagarhi (Urdu)', 'Muhammad Junagarhi'],
  ['id.indonesian', 'id-indonesian', 'id', 'Bahasa Indonesia', 'Indonesian Ministry of Religious Affairs'],
  ['tr.diyanet', 'tr-diyanet', 'tr', 'Diyanet (Türkçe)', 'Diyanet Isleri'],
  ['fr.hamidullah', 'fr-hamidullah', 'fr', 'Hamidullah (Français)', 'Muhammad Hamidullah'],
  ['bn.bengali', 'bn-bengali', 'bn', 'Muhiuddin Khan (বাংলা)', 'Muhiuddin Khan'],
  ['ms.basmeih', 'ms-basmeih', 'ms', 'Basmeih (Melayu)', 'Abdullah Muhammad Basmeih'],
  ['ta.tamil', 'ta-tamil', 'ta', 'Jan Trust (தமிழ்)', 'Jan Trust Foundation'],
  ['si.naseemismail', 'si-naseemismail', 'si', 'Naseem Ismail (සිංහල)', 'Naseem Ismail, Masoor Maulana, Kaleel'],
  ['es.cortes', 'es-cortes', 'es', 'Cortés (Español)', 'Julio Cortés'],
  ['de.aburida', 'de-aburida', 'de', 'Abu Rida (Deutsch)', 'Abu Rida Muhammad ibn Ahmad ibn Rassoul'],
  ['ru.kuliev', 'ru-kuliev', 'ru', 'Kuliev (Русский)', 'Elmir Kuliev'],
  ['hi.hindi', 'hi-hindi', 'hi', 'Farooq Khan & Nadwi (हिन्दी)', 'Suhel Farooq Khan and Saifur Rahman Nadwi'],
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function importEdition(pool: mysql.Pool, [source, id, lang, name, translator]: (typeof EDITIONS)[number]) {
  const rows: Array<[string, number, number, string]> = [];
  for (const s of SURAHS_114) {
    const n = SURAHS_114.indexOf(s) + 1;
    let passage;
    for (let attempt = 1; ; attempt += 1) {
      try {
        passage = await getPassage('surah', n, source);
        break;
      } catch (err) {
        if (attempt >= 3) throw err;
        await sleep(2000 * attempt);
      }
    }
    if (passage.ayahs.length !== s.ayahs) throw new Error(`${source} surah ${n}: ${passage.ayahs.length} ayahs, expected ${s.ayahs}`);
    passage.ayahs.forEach((a, i) => {
      const text = String(a.text ?? '').trim();
      if (!text) throw new Error(`${source} ${n}:${i + 1} is empty`);
      rows.push([id, n, i + 1, text]);
    });
    await sleep(150);
  }
  if (rows.length !== 6236) throw new Error(`${source}: ${rows.length} ayahs, expected 6236`);

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO translations (id, language_code, name, translator_name, source_name, license_name, version, is_approved)
       VALUES (?, ?, ?, ?, 'Qurani.ai (QuranHub)', 'As published by the translator', ?, TRUE)
       ON DUPLICATE KEY UPDATE language_code = VALUES(language_code), name = VALUES(name), translator_name = VALUES(translator_name),
         source_name = VALUES(source_name), version = VALUES(version), is_approved = TRUE`,
      [id, lang, name, translator, source],
    );
    for (let i = 0; i < rows.length; i += 500) {
      await conn.query(
        `INSERT INTO ayah_translations (translation_id, surah_number, ayah_number, text_translated) VALUES ?
         ON DUPLICATE KEY UPDATE text_translated = VALUES(text_translated)`,
        [rows.slice(i, i + 500)],
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
  console.log(`[translations] ${id}: ${rows.length} ayahs`);
}

const pool = getMysqlPool();
if (!pool) {
  console.error('MySQL is not configured.');
  process.exit(1);
}
const only = process.argv.slice(2);
let failed = 0;
for (const e of EDITIONS.filter((x) => !only.length || only.includes(x[0]))) {
  try {
    await importEdition(pool, e);
  } catch (err) {
    failed += 1;
    console.error(`[translations] ${e[0]} failed:`, err instanceof Error ? err.message : err);
  }
}
await closeMysqlPool();
process.exit(failed ? 1 : 0);
