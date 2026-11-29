/**
 * Canonical Quran Edition Importer CLI
 * Imports a verified JSON edition file into quran_editions, quran_ayahs, and quran_words
 * inside a single MySQL transaction with SHA-256 checksum verification.
 *
 * Usage:
 *   npx tsx apps/api/src/database/import-edition.ts <path-to-edition.json>
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import mysql from 'mysql2/promise';
import { z } from 'zod';
import { getMysqlPool } from './mysql.js';
import { normalizeArabicForSearch } from './seed.js';

const EditionFileSchema = z.object({
  id: z.string().min(1).max(64),
  code: z.string().min(1).max(64),
  name: z.string().min(1).max(255),
  reading: z.string().default('hafs_an_asim'),
  scriptType: z.string().default('uthmani'),
  sourceName: z.string().min(1).max(255),
  sourceUrl: z.string().url().optional(),
  licenseName: z.string().min(1).max(128),
  version: z.string().min(1).max(32),
  ayahs: z
    .array(
      z.object({
        surahNumber: z.number().int().min(1).max(114),
        ayahNumber: z.number().int().min(1).max(286),
        textCanonical: z.string().min(1),
        juzNumber: z.number().int().min(1).max(30).optional(),
        pageNumber: z.number().int().min(1).max(604).optional(),
      }),
    )
    .min(1),
});

async function main() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: tsx import-edition.ts <path-to-edition.json>');
    process.exit(1);
  }

  const raw = await fs.readFile(filePath, 'utf8');
  const checksum = crypto.createHash('sha256').update(raw).digest('hex');
  const data = EditionFileSchema.parse(JSON.parse(raw));

  const pool = getMysqlPool();
  if (!pool) {
    throw new Error('MySQL environment variables are not configured.');
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    await conn.query(
      `INSERT INTO quran_editions
       (id, code, name, reading, script_type, source_name, source_url, license_name, version, checksum_sha256, is_approved, is_active, is_demo_sample)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, FALSE, FALSE, FALSE)`,
      [
        data.id,
        data.code,
        data.name,
        data.reading,
        data.scriptType,
        data.sourceName,
        data.sourceUrl ?? null,
        data.licenseName,
        data.version,
        checksum,
      ],
    );

    for (const ayah of data.ayahs) {
      const normalized = normalizeArabicForSearch(ayah.textCanonical);
      const [res] = await conn.query<mysql.ResultSetHeader>(
        `INSERT INTO quran_ayahs
         (edition_id, surah_number, ayah_number, text_canonical, search_text_normalized, juz_number, page_number)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          data.id,
          ayah.surahNumber,
          ayah.ayahNumber,
          ayah.textCanonical,
          normalized,
          ayah.juzNumber ?? null,
          ayah.pageNumber ?? null,
        ],
      );

      const ayahId = res.insertId;
      const tokens = ayah.textCanonical.split(/\s+/).filter(Boolean);
      for (let i = 0; i < tokens.length; i++) {
        await conn.query(
          `INSERT INTO quran_words (edition_id, ayah_id, word_position, token_canonical)
           VALUES (?, ?, ?, ?)`,
          [data.id, ayahId, i + 1, tokens[i]],
        );
      }
    }

    await conn.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json)
       VALUES (NULL, 'quran.edition.imported', 'quran_edition', ?, ?)`,
      [data.id, JSON.stringify({ checksum, ayahCount: data.ayahs.length })],
    );

    await conn.commit();
    console.log(
      `Imported edition "${data.id}" (${data.ayahs.length} Ayahs, sha256=${checksum}). Pending admin approval.`,
    );
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('import-edition.ts')) {
  main().catch((err) => {
    console.error('Import failed:', err);
    process.exit(1);
  });
}
