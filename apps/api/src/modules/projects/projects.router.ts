import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import {
  CreateProjectRequestSchema,
  UpdateProjectRequestSchema,
  type ProjectSummary,
} from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

projectsRouter.post('/', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = CreateProjectRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid project payload.',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    // Verify approved & active Quran edition
    const [edRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM quran_editions WHERE id = ? AND is_approved = TRUE AND is_active = TRUE',
      [parsed.data.editionId],
    );
    if (edRows.length === 0) {
      res.status(400).json({
        error: {
          code: 'EDITION_NOT_APPROVED',
          message: 'Selected Quran edition is not approved or active.',
        },
      });
      return;
    }

    // Verify all requested Surah/Ayahs exist in canonical quran_ayahs
    for (const v of parsed.data.verses) {
      const [ayahRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id FROM quran_ayahs WHERE edition_id = ? AND surah_number = ? AND ayah_number = ?',
        [parsed.data.editionId, v.surahNumber, v.ayahNumber],
      );
      if (ayahRows.length === 0) {
        res.status(400).json({
          error: {
            code: 'CANONICAL_AYAH_NOT_FOUND',
            message: `Surah ${v.surahNumber}:${v.ayahNumber} was not found in edition ${parsed.data.editionId}.`,
          },
        });
        return;
      }
    }

    const projectId = crypto.randomUUID();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO projects (id, user_id, title, edition_id, translation_id, recitation_id, background_media_id, target_duration_sec, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'draft')`,
        [
          projectId,
          req.authUser!.userId,
          parsed.data.title.trim(),
          parsed.data.editionId,
          parsed.data.translationId ?? null,
          parsed.data.recitationId ?? null,
          parsed.data.backgroundMediaId ?? null,
          parsed.data.targetDurationSec,
        ],
      );

      for (let i = 0; i < parsed.data.verses.length; i++) {
        const v = parsed.data.verses[i];
        await conn.query(
          `INSERT INTO project_verses (project_id, sequence_order, surah_number, ayah_number)
           VALUES (?, ?, ?, ?)`,
          [projectId, i + 1, v.surahNumber, v.ayahNumber],
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({
      id: projectId,
      title: parsed.data.title.trim(),
      editionId: parsed.data.editionId,
      status: 'draft',
      targetDurationSec: parsed.data.targetDurationSec,
      versesCount: parsed.data.verses.length,
    });
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, title, edition_id, status, target_duration_sec, updated_at
       FROM projects WHERE user_id = ? ORDER BY updated_at DESC`,
      [req.authUser!.userId],
    );

    const projects: ProjectSummary[] = rows.map((r) => ({
      id: String(r.id),
      title: String(r.title),
      editionId: String(r.edition_id),
      status: r.status as ProjectSummary['status'],
      targetDurationSec: Number(r.target_duration_sec),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));

    res.json({ projects });
  } catch (err) {
    next(err);
  }
});

projectsRouter.get('/:projectId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, user_id, title, edition_id, translation_id, recitation_id, template_id,
              target_duration_sec, status, created_at, updated_at
       FROM projects WHERE id = ? AND user_id = ?`,
      [req.params.projectId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const [verses] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sequence_order, surah_number, ayah_number
       FROM project_verses WHERE project_id = ? ORDER BY sequence_order ASC`,
      [req.params.projectId],
    );

    res.json({
      project: {
        id: String(rows[0].id),
        title: String(rows[0].title),
        editionId: String(rows[0].edition_id),
        translationId: rows[0].translation_id ? String(rows[0].translation_id) : null,
        recitationId: rows[0].recitation_id ? String(rows[0].recitation_id) : null,
        templateId: rows[0].template_id ? String(rows[0].template_id) : null,
        targetDurationSec: Number(rows[0].target_duration_sec),
        status: String(rows[0].status),
        verses: verses.map((v) => ({
          sequenceOrder: Number(v.sequence_order),
          surahNumber: Number(v.surah_number),
          ayahNumber: Number(v.ayah_number),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

projectsRouter.patch('/:projectId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = UpdateProjectRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid project update payload.' },
      });
      return;
    }

    const updates: string[] = [];
    const values: unknown[] = [];
    if (parsed.data.title !== undefined) {
      updates.push('title = ?');
      values.push(parsed.data.title.trim());
    }
    if (parsed.data.translationId !== undefined) {
      updates.push('translation_id = ?');
      values.push(parsed.data.translationId);
    }
    if (parsed.data.recitationId !== undefined) {
      updates.push('recitation_id = ?');
      values.push(parsed.data.recitationId);
    }
    if (parsed.data.backgroundMediaId !== undefined) {
      updates.push('background_media_id = ?');
      values.push(parsed.data.backgroundMediaId);
    }
    if (parsed.data.targetDurationSec !== undefined) {
      updates.push('target_duration_sec = ?');
      values.push(parsed.data.targetDurationSec);
    }

    if (updates.length > 0) {
      values.push(req.params.projectId, req.authUser!.userId);
      const [result] = await pool.query<mysql.ResultSetHeader>(
        `UPDATE projects SET ${updates.join(', ')} WHERE id = ? AND user_id = ?`,
        values,
      );
      if (result.affectedRows === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
        return;
      }
    }

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

projectsRouter.delete('/:projectId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [result] = await pool.query<mysql.ResultSetHeader>(
      'DELETE FROM projects WHERE id = ? AND user_id = ?',
      [req.params.projectId, req.authUser!.userId],
    );
    if (result.affectedRows === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});
