import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import {
  AlignmentCorrectionsSchema,
  type AlignmentJobDetail,
  type WordTimingEntry,
} from '@quran-reels/shared-types';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';

export const alignmentRouter = Router();

export function validateTimingSequence(
  timings: Array<{ wordId: number; startMs: number; endMs: number }>,
  expectedWordIds: number[],
  maxDurationMs: number,
): { valid: boolean; reason?: string } {
  if (timings.length !== expectedWordIds.length) {
    return {
      valid: false,
      reason: `Expected ${expectedWordIds.length} word timings, got ${timings.length}.`,
    };
  }

  let prevEnd = 0;
  for (let i = 0; i < timings.length; i++) {
    const t = timings[i];
    if (t.wordId !== expectedWordIds[i]) {
      return {
        valid: false,
        reason: `Word order mismatch at index ${i}: expected wordId ${expectedWordIds[i]}, got ${t.wordId}.`,
      };
    }
    if (t.startMs < 0 || t.endMs <= t.startMs) {
      return {
        valid: false,
        reason: `Invalid timing range for wordId ${t.wordId}: [${t.startMs}, ${t.endMs}].`,
      };
    }
    if (t.startMs < prevEnd) {
      return {
        valid: false,
        reason: `Overlapping timing at wordId ${t.wordId}: startMs ${t.startMs} < previous endMs ${prevEnd}.`,
      };
    }
    if (maxDurationMs > 0 && t.endMs > maxDurationMs) {
      return {
        valid: false,
        reason: `Timing endMs ${t.endMs} exceeds audio duration ${maxDurationMs}ms.`,
      };
    }
    prevEnd = t.endMs;
  }

  return { valid: true };
}

alignmentRouter.post('/projects/:projectId/alignment', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const projectId = req.params.projectId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.edition_id, p.recitation_id, qe.reading AS edition_reading
       FROM projects p
       INNER JOIN quran_editions qe ON qe.id = p.edition_id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const project = projRows[0];
    const recitationId =
      typeof req.body?.recitationId === 'string'
        ? req.body.recitationId
        : project.recitation_id
          ? String(project.recitation_id)
          : '';

    if (!recitationId) {
      res.status(400).json({
        error: {
          code: 'RECITATION_REQUIRED',
          message: 'A recitationId must be selected on the project or in the request body.',
        },
      });
      return;
    }

    const [recRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, reading, duration_ms FROM recitations WHERE id = ?',
      [recitationId],
    );
    if (recRows.length === 0) {
      res.status(404).json({ error: { code: 'RECITATION_NOT_FOUND', message: 'Recitation not found.' } });
      return;
    }

    const recitation = recRows[0];
    if (String(recitation.reading) !== String(project.edition_reading)) {
      res.status(400).json({
        error: {
          code: 'READING_MISMATCH',
          message: `Recitation reading (${recitation.reading}) is incompatible with edition reading (${project.edition_reading}).`,
        },
      });
      return;
    }

    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qw.id AS word_id, qw.token_canonical
       FROM project_verses pv
       INNER JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       INNER JOIN quran_words qw ON qw.ayah_id = qa.id
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC, qw.word_position ASC`,
      [project.edition_id, projectId],
    );

    if (wordRows.length === 0) {
      res.status(400).json({
        error: { code: 'NO_CANONICAL_WORDS', message: 'Project has no canonical Quran words.' },
      });
      return;
    }

    const canonicalWords = wordRows.map((w) => ({
      wordId: Number(w.word_id),
      tokenCanonical: String(w.token_canonical),
    }));

    // Call isolated Python alignment worker
    let workerResult: {
      modelVersion: string;
      overallConfidence: number;
      status: 'needs_review' | 'approved';
      words: Array<{ wordId: number; startMs: number; endMs: number; confidence: number }>;
    };

    try {
      const workerRes = await fetch(`${env.ALIGNMENT_WORKER_URL}/align`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          editionId: String(project.edition_id),
          reading: String(project.edition_reading),
          audioDurationMs: Number(recitation.duration_ms),
          words: canonicalWords,
        }),
      });
      if (!workerRes.ok) {
        throw new Error(`Worker HTTP ${workerRes.status}`);
      }
      workerResult = (await workerRes.json()) as typeof workerResult;
    } catch (err) {
      res.status(503).json({
        error: {
          code: 'ALIGNMENT_WORKER_UNAVAILABLE',
          message:
            err instanceof Error
              ? `Alignment service unavailable: ${err.message}`
              : 'Alignment service unavailable.',
        },
      });
      return;
    }

    const validation = validateTimingSequence(
      workerResult.words,
      canonicalWords.map((w) => w.wordId),
      Number(recitation.duration_ms),
    );
    if (!validation.valid) {
      res.status(422).json({
        error: {
          code: 'ALIGNMENT_VALIDATION_FAILED',
          message: validation.reason ?? 'Alignment output failed deterministic validation.',
        },
      });
      return;
    }

    const jobId = crypto.randomUUID();
    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO alignment_jobs
         (id, project_id, recitation_id, model_version, reading, status, overall_confidence)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          jobId,
          projectId,
          recitationId,
          workerResult.modelVersion,
          String(project.edition_reading),
          workerResult.status,
          workerResult.overallConfidence,
        ],
      );

      for (const w of workerResult.words) {
        await conn.query(
          `INSERT INTO word_timings (alignment_job_id, word_id, start_ms, end_ms, confidence, is_manual_override)
           VALUES (?, ?, ?, ?, ?, FALSE)`,
          [jobId, w.wordId, w.startMs, w.endMs, w.confidence],
        );
      }

      await conn.query(
        `UPDATE projects SET recitation_id = ?, status = 'aligning' WHERE id = ?`,
        [recitationId, projectId],
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({
      jobId,
      projectId,
      status: workerResult.status,
      modelVersion: workerResult.modelVersion,
      overallConfidence: workerResult.overallConfidence,
      wordCount: workerResult.words.length,
    });
  } catch (err) {
    next(err);
  }
});

alignmentRouter.get('/alignment/:jobId', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [jobRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT aj.id, aj.project_id, aj.recitation_id, aj.model_version, aj.reading,
              aj.status, aj.overall_confidence, aj.error_message, aj.approved_at
       FROM alignment_jobs aj
       INNER JOIN projects p ON p.id = aj.project_id AND p.user_id = ?
       WHERE aj.id = ?`,
      [req.authUser!.userId, req.params.jobId],
    );
    if (jobRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Alignment job not found.' } });
      return;
    }

    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT wt.word_id, qw.word_position, qw.token_canonical, qa.surah_number, qa.ayah_number,
              wt.start_ms, wt.end_ms, wt.confidence, wt.is_manual_override
       FROM word_timings wt
       INNER JOIN quran_words qw ON qw.id = wt.word_id
       INNER JOIN quran_ayahs qa ON qa.id = qw.ayah_id
       WHERE wt.alignment_job_id = ?
       ORDER BY wt.id ASC`,
      [req.params.jobId],
    );

    const words: WordTimingEntry[] = wordRows.map((w) => ({
      wordId: Number(w.word_id),
      wordPosition: Number(w.word_position),
      tokenCanonical: String(w.token_canonical),
      surahNumber: Number(w.surah_number),
      ayahNumber: Number(w.ayah_number),
      startMs: Number(w.start_ms),
      endMs: Number(w.end_ms),
      confidence: Number(w.confidence),
      isManualOverride: Boolean(w.is_manual_override),
    }));

    const j = jobRows[0];
    const detail: AlignmentJobDetail = {
      id: String(j.id),
      projectId: String(j.project_id),
      recitationId: String(j.recitation_id),
      modelVersion: String(j.model_version),
      reading: String(j.reading),
      status: j.status as AlignmentJobDetail['status'],
      overallConfidence: j.overall_confidence !== null ? Number(j.overall_confidence) : null,
      errorMessage: j.error_message ? String(j.error_message) : null,
      approvedAt: j.approved_at ? new Date(j.approved_at).toISOString() : null,
      words,
    };

    res.json({ alignment: detail });
  } catch (err) {
    next(err);
  }
});

alignmentRouter.post('/alignment/:jobId/corrections', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = AlignmentCorrectionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid timing corrections payload.',
          details: parsed.error.flatten(),
        },
      });
      return;
    }

    const [jobRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT aj.id, aj.project_id, r.duration_ms
       FROM alignment_jobs aj
       INNER JOIN projects p ON p.id = aj.project_id AND p.user_id = ?
       INNER JOIN recitations r ON r.id = aj.recitation_id
       WHERE aj.id = ?`,
      [req.authUser!.userId, req.params.jobId],
    );
    if (jobRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Alignment job not found.' } });
      return;
    }

    const [existingWords] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT word_id FROM word_timings WHERE alignment_job_id = ? ORDER BY id ASC',
      [req.params.jobId],
    );
    const expectedWordIds = existingWords.map((w) => Number(w.word_id));

    const validation = validateTimingSequence(
      parsed.data.timings,
      expectedWordIds,
      Number(jobRows[0].duration_ms),
    );
    if (!validation.valid) {
      res.status(400).json({
        error: {
          code: 'INVALID_TIMING_SEQUENCE',
          message: validation.reason ?? 'Timings must be ordered, non-overlapping, and within duration.',
        },
      });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const t of parsed.data.timings) {
        await conn.query(
          `UPDATE word_timings
           SET start_ms = ?, end_ms = ?, is_manual_override = TRUE
           WHERE alignment_job_id = ? AND word_id = ?`,
          [t.startMs, t.endMs, req.params.jobId, t.wordId],
        );
      }

      if (parsed.data.approve) {
        await conn.query(
          `UPDATE alignment_jobs
           SET status = 'approved', approved_by_user_id = ?, approved_at = CURRENT_TIMESTAMP(3)
           WHERE id = ?`,
          [req.authUser!.userId, req.params.jobId],
        );
        await conn.query(
          `UPDATE projects SET status = 'verification_pending' WHERE id = ?`,
          [jobRows[0].project_id],
        );
      }

      await conn.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'alignment.corrections', 'alignment_job', ?, ?, ?)`,
        [
          req.authUser!.userId,
          req.params.jobId,
          JSON.stringify({ approve: parsed.data.approve, wordCount: parsed.data.timings.length }),
          req.ip ?? null,
        ],
      );

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({
      jobId: req.params.jobId,
      status: parsed.data.approve ? 'approved' : 'needs_review',
    });
  } catch (err) {
    next(err);
  }
});
