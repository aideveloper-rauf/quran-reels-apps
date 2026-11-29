import { Router } from 'express';
import type mysql from 'mysql2/promise';
import type { TemplateItem } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';

export const templatesRouter = Router();

templatesRouter.get('/', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, version, category, name, aspect_ratio, spec_json
       FROM templates WHERE is_active = TRUE ORDER BY name ASC`,
    );

    const templates: TemplateItem[] = rows.map((r) => ({
      id: String(r.id),
      version: String(r.version),
      category: String(r.category),
      name: String(r.name),
      aspectRatio: String(r.aspect_ratio),
      spec:
        typeof r.spec_json === 'string'
          ? (JSON.parse(r.spec_json) as Record<string, unknown>)
          : (r.spec_json as Record<string, unknown>),
    }));

    res.json({ templates });
  } catch (err) {
    next(err);
  }
});

templatesRouter.get('/:templateId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, version, category, name, aspect_ratio, spec_json
       FROM templates WHERE id = ? AND is_active = TRUE`,
      [req.params.templateId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Template not found.' } });
      return;
    }

    const r = rows[0];
    res.json({
      template: {
        id: String(r.id),
        version: String(r.version),
        category: String(r.category),
        name: String(r.name),
        aspectRatio: String(r.aspect_ratio),
        spec:
          typeof r.spec_json === 'string'
            ? (JSON.parse(r.spec_json) as Record<string, unknown>)
            : (r.spec_json as Record<string, unknown>),
      },
    });
  } catch (err) {
    next(err);
  }
});
