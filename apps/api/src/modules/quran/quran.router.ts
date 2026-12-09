import fs from 'node:fs';
import fsPromises from 'node:fs/promises';
import path from 'node:path';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import type { QuranAyah, QuranEdition, QuranSurah } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { normalizeArabicForSearch } from '../../database/seed.js';
import { LOCAL_STORAGE_ROOT, resolveLocalObjectPath } from '../../providers/object-storage/r2.js';

export const quranRouter = Router();

quranRouter.get('/editions', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, code, name, reading, script_type, source_name, license_name, version, is_approved, is_active, is_demo_sample
       FROM quran_editions
       WHERE is_approved = TRUE AND is_active = TRUE
       ORDER BY is_demo_sample ASC, name ASC`,
    );

    const editions: QuranEdition[] = rows.map((r) => ({
      id: String(r.id),
      code: String(r.code),
      name: String(r.name),
      reading: String(r.reading),
      scriptType: String(r.script_type),
      sourceName: String(r.source_name),
      licenseName: String(r.license_name),
      version: String(r.version),
      isApproved: Boolean(r.is_approved),
      isActive: Boolean(r.is_active),
      isDemoSample: Boolean(r.is_demo_sample),
    }));

    res.json({ editions });
  } catch (err) {
    next(err);
  }
});

quranRouter.get('/surahs', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT surah_number, name_arabic, name_transliteration, name_english, revelation_place, ayah_count
       FROM quran_surahs
       ORDER BY surah_number ASC`,
    );

    const surahs: QuranSurah[] = rows.map((r) => ({
      surahNumber: Number(r.surah_number),
      nameArabic: String(r.name_arabic),
      nameTransliteration: String(r.name_transliteration),
      nameEnglish: String(r.name_english),
      revelationPlace: r.revelation_place as 'makkah' | 'madinah',
      ayahCount: Number(r.ayah_count),
    }));

    res.json({ surahs });
  } catch (err) {
    next(err);
  }
});

quranRouter.get('/surahs/:surahNumber/ayahs', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const surahNumber = Number(req.params.surahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({
        error: { code: 'INVALID_SURAH', message: 'surahNumber must be between 1 and 114.' },
      });
      return;
    }

    let editionId = typeof req.query.editionId === 'string' ? req.query.editionId : '';
    if (!editionId) {
      const [edRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id FROM quran_editions WHERE is_approved = TRUE AND is_active = TRUE LIMIT 1',
      );
      if (edRows.length === 0) {
        res.status(404).json({
          error: { code: 'NO_ACTIVE_EDITION', message: 'No active approved Quran edition found.' },
        });
        return;
      }
      editionId = String(edRows[0].id);
    } else {
      const [edCheck] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id FROM quran_editions WHERE id = ? AND is_approved = TRUE AND is_active = TRUE',
        [editionId],
      );
      if (edCheck.length === 0) {
        res.status(404).json({
          error: { code: 'EDITION_NOT_APPROVED', message: 'Requested Quran edition is not active/approved.' },
        });
        return;
      }
    }

    const translationId =
      typeof req.query.translationId === 'string' ? req.query.translationId : 'en-sahih-dev-sample-v1';

    const [ayahRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qa.id, qa.edition_id, qa.surah_number, qa.ayah_number, qa.text_canonical, qa.juz_number, qa.page_number,
              at.text_translated
       FROM quran_ayahs qa
       LEFT JOIN ayah_translations at
         ON at.translation_id = ? AND at.surah_number = qa.surah_number AND at.ayah_number = qa.ayah_number
       WHERE qa.edition_id = ? AND qa.surah_number = ?
       ORDER BY qa.ayah_number ASC`,
      [translationId, editionId, surahNumber],
    );

    const ayahIds = ayahRows.map((a) => Number(a.id));
    const wordsByAyah = new Map<number, Array<{ id: number; wordPosition: number; tokenCanonical: string }>>();

    if (ayahIds.length > 0) {
      const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT id, ayah_id, word_position, token_canonical
         FROM quran_words
         WHERE ayah_id IN (?)
         ORDER BY ayah_id ASC, word_position ASC`,
        [ayahIds],
      );
      for (const w of wordRows) {
        const aId = Number(w.ayah_id);
        const list = wordsByAyah.get(aId) ?? [];
        list.push({
          id: Number(w.id),
          wordPosition: Number(w.word_position),
          tokenCanonical: String(w.token_canonical),
        });
        wordsByAyah.set(aId, list);
      }
    }

    const ayahs: QuranAyah[] = ayahRows.map((r) => ({
      id: Number(r.id),
      editionId: String(r.edition_id),
      surahNumber: Number(r.surah_number),
      ayahNumber: Number(r.ayah_number),
      textCanonical: String(r.text_canonical),
      juzNumber: r.juz_number !== null ? Number(r.juz_number) : null,
      pageNumber: r.page_number !== null ? Number(r.page_number) : null,
      translationText: r.text_translated !== null ? String(r.text_translated) : null,
      words: wordsByAyah.get(Number(r.id)) ?? [],
    }));

    res.json({ editionId, surahNumber, ayahs });
  } catch (err) {
    next(err);
  }
});

quranRouter.get('/search', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (q.length < 2) {
      res.status(400).json({
        error: { code: 'INVALID_QUERY', message: 'Search query q must be at least 2 characters.' },
      });
      return;
    }

    const normalizedQuery = normalizeArabicForSearch(q);
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qa.id, qa.edition_id, qa.surah_number, qa.ayah_number, qa.text_canonical,
              qs.name_arabic, qs.name_transliteration
       FROM quran_ayahs qa
       INNER JOIN quran_editions qe ON qe.id = qa.edition_id AND qe.is_approved = TRUE AND qe.is_active = TRUE
       INNER JOIN quran_surahs qs ON qs.surah_number = qa.surah_number
       WHERE qa.search_text_normalized LIKE ?
       ORDER BY qa.surah_number ASC, qa.ayah_number ASC
       LIMIT 25`,
      [`%${normalizedQuery}%`],
    );

    res.json({
      query: q,
      results: rows.map((r) => ({
        ayahId: Number(r.id),
        editionId: String(r.edition_id),
        surahNumber: Number(r.surah_number),
        ayahNumber: Number(r.ayah_number),
        surahNameArabic: String(r.name_arabic),
        surahNameTransliteration: String(r.name_transliteration),
        textCanonical: String(r.text_canonical),
      })),
    });
  } catch (err) {
    next(err);
  }
});

quranRouter.get('/surahs/:surahNumber/audio', async (req, res, next) => {
  try {
    const surahNumber = Number(req.params.surahNumber);
    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114) {
      res.status(400).json({
        error: { code: 'INVALID_SURAH', message: 'Surah number must be between 1 and 114.' },
      });
      return;
    }

    const fileName = `${String(surahNumber).padStart(3, '0')}.mp3`;
    const bucketPath = resolveLocalObjectPath(`quran/full-quran/${fileName}`);

    try {
      await fsPromises.access(bucketPath);
    } catch {
      const sourcePath = path.resolve(LOCAL_STORAGE_ROOT, '../../.doc/quran/full-quran', fileName);
      try {
        await fsPromises.access(sourcePath);
        await fsPromises.mkdir(path.dirname(bucketPath), { recursive: true });
        await fsPromises.copyFile(sourcePath, bucketPath);
      } catch {
        res.status(404).json({
          error: { code: 'AUDIO_NOT_FOUND', message: `Audio for Surah ${surahNumber} not found.` },
        });
        return;
      }
    }

    const stat = await fsPromises.stat(bucketPath);
    const totalSize = stat.size;
    const range = req.headers.range;

    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Accept-Ranges', 'bytes');
    if (req.query.download) {
      // "Download" on the Quran reader: save the file instead of playing it.
      res.setHeader('Content-Disposition', `attachment; filename="${String(surahNumber).padStart(3, '0')}-surah-${surahNumber}-recitation-library.mp3"`);
    }
    res.setHeader('Cache-Control', 'public, max-age=86400');

    if (range) {
      const match = /bytes=(\d+)-(\d*)/.exec(range);
      if (!match) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
      if (start >= totalSize || end < start) {
        res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
        return;
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', end - start + 1);
      fs.createReadStream(bucketPath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', totalSize);
    fs.createReadStream(bucketPath).pipe(res);
  } catch (err) {
    next(err);
  }
});
