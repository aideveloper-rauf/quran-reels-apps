import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import {
  CreateProjectRequestSchema,
  ProjectSetupSettingsSchema,
  UpdateProjectRequestSchema,
  type ProjectSummary,
} from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import { getUsersAccessSettings } from '../../lib/settings.js';

/** First validation problem as a readable sentence, e.g. "settings.design.branding.logoUrl: Too big". */
function describeZodIssue(error: { issues: Array<{ path: PropertyKey[]; message: string }> }, fallback: string): string {
  const issue = error.issues[0];
  if (!issue) return fallback;
  const field = issue.path.map(String).join('.');
  if (field.endsWith('logoUrl')) return 'The logo image is too large. Please upload a smaller logo (it is resized automatically in the latest version).';
  return `${fallback.replace(/\.$/, '')}: ${field ? `${field} – ` : ''}${issue.message}`;
}

export const projectsRouter = Router();
projectsRouter.use(requireAuth);

async function projectQuotaExceeded(pool: mysql.Pool, userId: string, roles: string[]): Promise<number | null> {
  if (roles.includes('admin')) return null;
  const { maxProjectsPerUser } = await getUsersAccessSettings(pool);
  const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM projects WHERE user_id = ?', [userId]);
  return Number(rows[0]?.cnt ?? 0) >= maxProjectsPerUser ? maxProjectsPerUser : null;
}

function sendQuotaError(res: import('express').Response, limit: number): void {
  res.status(403).json({
    error: {
      code: 'PROJECT_LIMIT_REACHED',
      message: `You have reached the limit of ${limit} projects. Delete an old project to create a new one.`,
    },
  });
}

/**
 * Prevents a user from attaching another user's private recitation or media asset
 * to their own project (which the render worker would then read and burn into a video).
 * Returns an error message, or null when all referenced resources are accessible.
 */
async function checkReferencedResourceAccess(
  pool: mysql.Pool,
  userId: string,
  refs: { recitationId?: string | null; backgroundMediaId?: string | null; translationId?: string | null; templateId?: string | null },
): Promise<string | null> {
  if (refs.translationId) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM translations WHERE id = ? AND is_approved = TRUE',
      [refs.translationId],
    );
    if (rows.length === 0) return 'Selected translation was not found or is not approved.';
  }
  if (refs.templateId) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>('SELECT id FROM templates WHERE id = ?', [refs.templateId]);
    if (rows.length === 0) return 'Selected template was not found.';
  }
  if (refs.recitationId) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id FROM recitations WHERE id = ? AND (uploaded_by_user_id IS NULL OR uploaded_by_user_id = ?)',
      [refs.recitationId, userId],
    );
    if (rows.length === 0) return 'Selected recitation was not found or is not accessible.';
  }
  if (refs.backgroundMediaId) {
    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT id FROM media_assets WHERE id = ? AND user_id = ? AND status != 'deleted'",
      [refs.backgroundMediaId, userId],
    );
    if (rows.length === 0) return 'Selected background media was not found or is not accessible.';
  }
  return null;
}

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

    const quotaLimit = await projectQuotaExceeded(pool, req.authUser!.userId, req.authUser!.roles);
    if (quotaLimit !== null) return sendQuotaError(res, quotaLimit);

    const refError = await checkReferencedResourceAccess(pool, req.authUser!.userId, parsed.data);
    if (refError) {
      res.status(400).json({ error: { code: 'RESOURCE_NOT_ACCESSIBLE', message: refError } });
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
    const normalizedSettings = ProjectSetupSettingsSchema.parse(parsed.data.settings ?? {});
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO projects (id, user_id, title, edition_id, translation_id, recitation_id, template_id, background_media_id, target_duration_sec, status, settings_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
        [
          projectId,
          req.authUser!.userId,
          parsed.data.title.trim(),
          parsed.data.editionId,
          parsed.data.translationId ?? null,
          parsed.data.recitationId ?? null,
          parsed.data.templateId ?? null,
          parsed.data.backgroundMediaId ?? null,
          parsed.data.targetDurationSec,
          JSON.stringify(normalizedSettings),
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

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 12));
    const offset = (page - 1) * limit;

    const [[countRows], [rows]] = await Promise.all([
      pool.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) AS total FROM projects WHERE user_id = ?',
        [req.authUser!.userId],
      ),
      pool.query<mysql.RowDataPacket[]>(
        `SELECT p.id, p.title, p.edition_id, p.template_id, p.recitation_id, p.status,
                p.target_duration_sec, p.settings_json, p.created_at, p.updated_at,
                MIN(qs.name_transliteration) AS surah_name,
                MIN(pv.surah_number) AS surah_number,
                MIN(pv.ayah_number) AS ayah_start,
                MAX(pv.ayah_number) AS ayah_end,
                COUNT(DISTINCT pv.surah_number) AS surah_count,
                COALESCE(
                  MAX(rec.name),
                  MAX(rec.name_arabic),
                  CASE WHEN p.recitation_id IS NOT NULL THEN 'My Uploaded Recitation' ELSE NULL END
                ) AS reciter_name,
                EXISTS(
                  SELECT 1 FROM alignment_jobs aj WHERE aj.project_id = p.id AND aj.status = 'approved'
                ) AS has_approved_sync,
                EXISTS(
                  SELECT 1 FROM render_jobs rj WHERE rj.project_id = p.id AND rj.status = 'completed'
                ) AS is_rendered
         FROM projects p
         LEFT JOIN project_verses pv ON pv.project_id = p.id
         LEFT JOIN quran_surahs qs ON qs.surah_number = pv.surah_number
         LEFT JOIN recitations r ON r.id = p.recitation_id
         LEFT JOIN reciters rec ON rec.id = r.reciter_id
         WHERE p.user_id = ?
         GROUP BY p.id
         ORDER BY p.updated_at DESC
         LIMIT ? OFFSET ?`,
        [req.authUser!.userId, limit, offset],
      ),
    ]);

    const projects: ProjectSummary[] = rows.map((r) => {
      const surahNumber = r.surah_number !== null && r.surah_number !== undefined ? Number(r.surah_number) : null;
      const ayahStart = r.ayah_start !== null && r.ayah_start !== undefined ? Number(r.ayah_start) : null;
      const ayahEnd = r.ayah_end !== null && r.ayah_end !== undefined ? Number(r.ayah_end) : null;

      let quranReference: string | null = null;
      if (Number(r.surah_count) > 1) {
        quranReference = 'Multiple Surahs';
      } else if (r.surah_name && surahNumber !== null && ayahStart !== null && ayahEnd !== null) {
        quranReference =
          ayahStart === ayahEnd
            ? `${r.surah_name} (${surahNumber}:${ayahStart})`
            : `${r.surah_name} (${surahNumber}:${ayahStart} – ${surahNumber}:${ayahEnd})`;
      }

      let parsedSettings: Record<string, unknown> = {};
      if (r.settings_json) {
        try {
          parsedSettings =
            typeof r.settings_json === 'string'
              ? (JSON.parse(r.settings_json) as Record<string, unknown>)
              : (r.settings_json as Record<string, unknown>);
        } catch {
          parsedSettings = {};
        }
      }

      return {
        id: String(r.id),
        title: String(r.title),
        editionId: String(r.edition_id),
        templateId: r.template_id ? String(r.template_id) : null,
        quranReference,
        surahNumber,
        ayahStart,
        ayahEnd,
        reciterName: r.reciter_name ? String(r.reciter_name) : null,
        hasAudio: Boolean(r.recitation_id),
        hasApprovedSync: Boolean(r.has_approved_sync),
        hasDesign: Boolean(parsedSettings.design) || Boolean(r.template_id),
        isRendered: Boolean(r.is_rendered),
        isFavorite: Boolean(parsedSettings.isFavorite),
        status: r.status as ProjectSummary['status'],
        targetDurationSec: Number(r.target_duration_sec),
        createdAt: r.created_at ? new Date(r.created_at).toISOString() : undefined,
        updatedAt: new Date(r.updated_at).toISOString(),
      };
    });

    res.json({
      projects,
      pagination: {
        page,
        limit,
        total: Number(countRows[0]?.total ?? 0),
      },
    });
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
              background_media_id, target_duration_sec, status, settings_json, created_at, updated_at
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

    const rawSettings = rows[0].settings_json
      ? typeof rows[0].settings_json === 'string'
        ? JSON.parse(rows[0].settings_json)
        : rows[0].settings_json
      : {};
    const parsedSettings = ProjectSetupSettingsSchema.parse(rawSettings);

    res.json({
      project: {
        id: String(rows[0].id),
        title: String(rows[0].title),
        editionId: String(rows[0].edition_id),
        translationId: rows[0].translation_id ? String(rows[0].translation_id) : null,
        recitationId: rows[0].recitation_id ? String(rows[0].recitation_id) : null,
        templateId: rows[0].template_id ? String(rows[0].template_id) : null,
        backgroundMediaId: rows[0].background_media_id ? String(rows[0].background_media_id) : null,
        targetDurationSec: Number(rows[0].target_duration_sec),
        status: String(rows[0].status),
        settings: parsedSettings,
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
        error: { code: 'VALIDATION_ERROR', message: describeZodIssue(parsed.error, 'Invalid project update payload.') },
      });
      return;
    }

    const refError = await checkReferencedResourceAccess(pool, req.authUser!.userId, parsed.data);
    if (refError) {
      res.status(400).json({ error: { code: 'RESOURCE_NOT_ACCESSIBLE', message: refError } });
      return;
    }

    // Track whether upstream Quran or recitation selection changed so dependent approvals can be invalidated
    let shouldInvalidateAlignment = false;
    let versesUnchanged = false;
    if (
      parsed.data.editionId !== undefined ||
      parsed.data.recitationId !== undefined ||
      parsed.data.verses !== undefined
    ) {
      const [currentProjRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT edition_id, recitation_id FROM projects WHERE id = ? AND user_id = ?',
        [req.params.projectId, req.authUser!.userId],
      );
      if (currentProjRows.length > 0) {
        const cur = currentProjRows[0];
        if (parsed.data.editionId !== undefined && parsed.data.editionId !== String(cur.edition_id)) {
          shouldInvalidateAlignment = true;
        }
        if (
          parsed.data.recitationId !== undefined &&
          parsed.data.recitationId !== (cur.recitation_id ? String(cur.recitation_id) : null)
        ) {
          shouldInvalidateAlignment = true;
        }
        if (parsed.data.verses !== undefined) {
          // Only a real change of the verse list invalidates the approved synchronisation
          // (saving the same selection again, e.g. when navigating Back, must not).
          const [curVerses] = await pool.query<mysql.RowDataPacket[]>(
            'SELECT surah_number, ayah_number FROM project_verses WHERE project_id = ? ORDER BY sequence_order ASC',
            [req.params.projectId],
          );
          const next = parsed.data.verses;
          const same =
            curVerses.length === next.length &&
            curVerses.every((r, i) => Number(r.surah_number) === next[i].surahNumber && Number(r.ayah_number) === next[i].ayahNumber);
          if (same) versesUnchanged = true;
          else shouldInvalidateAlignment = true;
        }
      }
    }

    const updates: string[] = [];
    const values: unknown[] = [];
    if (parsed.data.title !== undefined) {
      updates.push('title = ?');
      values.push(parsed.data.title.trim());
    }
    if (parsed.data.editionId !== undefined) {
      const [edCheck] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id FROM quran_editions WHERE id = ? AND is_approved = TRUE AND is_active = TRUE',
        [parsed.data.editionId],
      );
      if (edCheck.length === 0) {
        res.status(400).json({
          error: { code: 'EDITION_NOT_APPROVED', message: 'Selected Quran edition is not approved or active.' },
        });
        return;
      }
      updates.push('edition_id = ?');
      values.push(parsed.data.editionId);
    }
    if (parsed.data.translationId !== undefined) {
      updates.push('translation_id = ?');
      values.push(parsed.data.translationId);
    }
    if (parsed.data.recitationId !== undefined) {
      updates.push('recitation_id = ?');
      values.push(parsed.data.recitationId);
    }
    if (parsed.data.templateId !== undefined) {
      updates.push('template_id = ?');
      values.push(parsed.data.templateId);
    }
    if (parsed.data.backgroundMediaId !== undefined) {
      updates.push('background_media_id = ?');
      values.push(parsed.data.backgroundMediaId);
    }
    if (parsed.data.targetDurationSec !== undefined) {
      updates.push('target_duration_sec = ?');
      values.push(parsed.data.targetDurationSec);
    }
    if (parsed.data.settings !== undefined) {
      const [existingRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT settings_json FROM projects WHERE id = ? AND user_id = ?',
        [req.params.projectId, req.authUser!.userId],
      );
      if (existingRows.length === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
        return;
      }
      const prev = existingRows[0].settings_json
        ? typeof existingRows[0].settings_json === 'string'
          ? JSON.parse(existingRows[0].settings_json)
          : existingRows[0].settings_json
        : {};
      const merged = ProjectSetupSettingsSchema.parse({ ...prev, ...parsed.data.settings });
      updates.push('settings_json = ?');
      values.push(JSON.stringify(merged));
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

    if (parsed.data.verses !== undefined && !versesUnchanged) {
      const [projCheck] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT edition_id FROM projects WHERE id = ? AND user_id = ?',
        [req.params.projectId, req.authUser!.userId],
      );
      if (projCheck.length === 0) {
        res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
        return;
      }
      const activeEditionId = String(projCheck[0].edition_id);

      // Duplicate detection
      const seen = new Set<string>();
      for (const v of parsed.data.verses) {
        const key = `${v.surahNumber}:${v.ayahNumber}`;
        if (seen.has(key)) {
          res.status(400).json({
            error: { code: 'DUPLICATE_VERSE', message: `Duplicate Ayah selection: ${key}.` },
          });
          return;
        }
        seen.add(key);

        const [ayahRows] = await pool.query<mysql.RowDataPacket[]>(
          'SELECT id FROM quran_ayahs WHERE edition_id = ? AND surah_number = ? AND ayah_number = ?',
          [activeEditionId, v.surahNumber, v.ayahNumber],
        );
        if (ayahRows.length === 0) {
          res.status(400).json({
            error: {
              code: 'CANONICAL_AYAH_NOT_FOUND',
              message: `Surah ${key} was not found in edition ${activeEditionId}.`,
            },
          });
          return;
        }
      }

      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        await conn.query('DELETE FROM project_verses WHERE project_id = ?', [req.params.projectId]);
        for (let i = 0; i < parsed.data.verses.length; i++) {
          const v = parsed.data.verses[i];
          await conn.query(
            `INSERT INTO project_verses (project_id, sequence_order, surah_number, ayah_number)
             VALUES (?, ?, ?, ?)`,
            [req.params.projectId, i + 1, v.surahNumber, v.ayahNumber],
          );
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    }

    if (shouldInvalidateAlignment) {
      await pool.query(
        `UPDATE alignment_jobs
         SET status = 'needs_review',
             approved_by_user_id = NULL,
             approved_at = NULL,
             error_message = 'Invalidated due to upstream Quran or recitation change'
         WHERE project_id = ? AND status = 'approved'`,
        [req.params.projectId],
      );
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

projectsRouter.post('/:projectId/duplicate', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const quotaLimit = await projectQuotaExceeded(pool, req.authUser!.userId, req.authUser!.roles);
    if (quotaLimit !== null) return sendQuotaError(res, quotaLimit);

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, title, edition_id, translation_id, recitation_id, template_id,
              background_media_id, target_duration_sec, settings_json
       FROM projects WHERE id = ? AND user_id = ?`,
      [req.params.projectId, req.authUser!.userId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const src = rows[0];
    const [verses] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT sequence_order, surah_number, ayah_number
       FROM project_verses WHERE project_id = ? ORDER BY sequence_order ASC`,
      [req.params.projectId],
    );

    const newProjectId = crypto.randomUUID();
    const copyTitle = `${String(src.title)} (Copy)`.slice(0, 255);
    const settingsStr =
      src.settings_json === null || src.settings_json === undefined
        ? null
        : typeof src.settings_json === 'string'
          ? src.settings_json
          : JSON.stringify(src.settings_json);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO projects (id, user_id, title, edition_id, translation_id, recitation_id, template_id, background_media_id, target_duration_sec, status, settings_json)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)`,
        [
          newProjectId,
          req.authUser!.userId,
          copyTitle,
          src.edition_id,
          src.translation_id ?? null,
          src.recitation_id ?? null,
          src.template_id ?? null,
          src.background_media_id ?? null,
          src.target_duration_sec,
          settingsStr,
        ],
      );

      for (const v of verses) {
        await conn.query(
          `INSERT INTO project_verses (project_id, sequence_order, surah_number, ayah_number)
           VALUES (?, ?, ?, ?)`,
          [newProjectId, v.sequence_order, v.surah_number, v.ayah_number],
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({ id: newProjectId, title: copyTitle });
  } catch (err) {
    next(err);
  }
});
