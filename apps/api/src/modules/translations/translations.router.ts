import { Router } from 'express';
import type mysql from 'mysql2/promise';
import type { TranslationItem } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';

export const translationsRouter = Router();

translationsRouter.get('/', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, language_code, name, translator_name, source_name, license_name, version
       FROM translations WHERE is_approved = TRUE ORDER BY language_code ASC, (id = 'en-sahih') DESC, name ASC`,
    );

    const translations: TranslationItem[] = rows.map((r) => ({
      id: String(r.id),
      languageCode: String(r.language_code),
      name: String(r.name),
      translatorName: String(r.translator_name),
      sourceName: String(r.source_name),
      licenseName: String(r.license_name),
      version: String(r.version),
    }));

    res.json({ translations });
  } catch (err) {
    next(err);
  }
});
