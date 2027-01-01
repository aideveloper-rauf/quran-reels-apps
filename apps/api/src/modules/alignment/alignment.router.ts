import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import {
  AlignmentCorrectionsSchema,
  type AlignmentJobDetail,
  type AlignmentRevisionItem,
  type SyncCanonicalAyah,
  type WordTimingEntry,
} from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth, requirePermission } from '../../middleware/auth.js';
import {
  createPresignedDownloadUrl,
  isLocalStorageDriver,
  resolveLocalObjectPath,
} from '../../providers/object-storage/r2.js';
import { requestAlignment, requestAlignmentWithIntro } from './local-aligner.js';

import { parseAyahTimings } from '../../integrations/qurani/qurani-recitation.js';
import { parseMeasuredTimings, timingsForWords, type MeasuredTimings } from '../../integrations/recitations/measured-timings.js';

/** Whether the project's recitation starts with the Isti'adha (project setting). */
function projectIstiadha(settingsJson: unknown): boolean {
  try {
    const s = (typeof settingsJson === 'string' ? JSON.parse(settingsJson) : settingsJson ?? {}) as { istiadhaIntro?: unknown };
    return s.istiadhaIntro === true;
  } catch {
    return false;
  }
}

/** Exact Ayah bounds of the project's Ayahs in a recording built from per-Ayah files, if known. */
function exactSegmentBounds(
  recitation: mysql.RowDataPacket,
  wordRows: mysql.RowDataPacket[],
  segmentStarts: number[],
): Array<{ startMs: number; endMs: number }> | undefined {
  const timings = parseAyahTimings(recitation.ayah_timings_json);
  if (!timings || wordRows.length === 0) return undefined;
  const out: Array<{ startMs: number; endMs: number }> = [];
  for (const k of [0, ...segmentStarts]) {
    const w = wordRows[k];
    if (Number(w.surah_number) !== Number(recitation.surah_number)) return undefined;
    const t = timings.find((x) => x.ayah === Number(w.ayah_number));
    if (!t) return undefined;
    if (out.length > 0 && t.startMs < out[out.length - 1].endMs - 5) return undefined; // not in recording order
    out.push({ startMs: t.startMs, endMs: t.endMs });
  }
  return out;
}

/** Where the aligner reads the recitation audio: a local file, a short-lived signed URL, or the recording's own URL. */
async function alignmentAudioSource(objectKey: unknown, externalUrl?: unknown): Promise<{ audioPath?: string; audioUrl?: string }> {
  if (!objectKey) return externalUrl ? { audioUrl: String(externalUrl) } : {};
  const key = String(objectKey);
  if (isLocalStorageDriver()) return { audioPath: resolveLocalObjectPath(key) };
  try {
    const { url } = await createPresignedDownloadUrl({ objectKey: key, expiresInSeconds: 900 });
    return { audioUrl: url };
  } catch {
    return {};
  }
}

export const alignmentRouter = Router();

/** Inserts all word timings of a job in one go (hundreds of single inserts made Auto Sync slow). */
async function insertWordTimings(conn: mysql.PoolConnection, jobId: string, words: Array<[wordId: number, startMs: number, endMs: number, confidence: number]>): Promise<void> {
  for (let i = 0; i < words.length; i += 500) {
    await conn.query('INSERT INTO word_timings (alignment_job_id, word_id, start_ms, end_ms, confidence, is_manual_override) VALUES ?', [
      words.slice(i, i + 500).map(([id, s, e, c]) => [jobId, id, s, e, c, false]),
    ]);
  }
}

/** A finished sync from the word times that came with the recitation: ready at once, nothing is measured. */
async function saveMeasuredSync(
  pool: mysql.Pool,
  p: { projectId: string; recitationId: string; reading: string; userId: string; measured: MeasuredTimings; ayahCount: number },
): Promise<string> {
  const jobId = crypto.randomUUID();
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(
      `INSERT INTO alignment_jobs
         (id, project_id, recitation_id, model_version, reading, status, overall_confidence, repeats_json, approved_by_user_id, approved_at)
       VALUES (?, ?, ?, 'published word times', ?, 'approved', ?, ?, ?, CURRENT_TIMESTAMP(3))`,
      [
        jobId,
        p.projectId,
        p.recitationId,
        p.reading,
        p.measured.words.reduce((n, w) => n + w[3], 0) / p.measured.words.length,
        p.measured.repeats.length ? JSON.stringify(p.measured.repeats) : null,
        p.userId,
      ],
    );
    await insertWordTimings(conn, jobId, p.measured.words);
    await conn.query(`UPDATE projects SET recitation_id = ?, status = 'verification_pending' WHERE id = ?`, [p.recitationId, p.projectId]);
    await recordRevision(conn, {
      projectId: p.projectId,
      alignmentJobId: jobId,
      actionType: 'Auto Sync',
      summary: 'Word times of this recording, as published',
      ayahCount: p.ayahCount,
      wordCount: p.measured.words.length,
      userId: p.userId,
    });
    await conn.commit();
    return jobId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

/** alignment_jobs.repeats_json as the web app reads it. */
function repeatsOf(value: unknown): Array<{ wordId: number; startMs: number; endMs: number }> {
  let v = value;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(v)) return [];
  return v.filter((r) => Array.isArray(r) && r.length === 3).map((r) => ({ wordId: Number(r[0]), startMs: Number(r[1]), endMs: Number(r[2]) }));
}

async function recordRevision(
  conn: mysql.PoolConnection | mysql.Pool,
  params: {
    projectId: string;
    alignmentJobId: string;
    actionType: string;
    summary: string;
    ayahCount: number;
    wordCount: number;
    userId: string;
  },
): Promise<void> {
  const [countRows] = await conn.query<mysql.RowDataPacket[]>(
    'SELECT COUNT(*) AS cnt FROM alignment_revisions WHERE project_id = ?',
    [params.projectId],
  );
  const revNum = Number(countRows[0]?.cnt ?? 0);
  const versionLabel = `v1.${revNum}`;
  await conn.query(
    `INSERT INTO alignment_revisions
     (id, project_id, alignment_job_id, version_label, action_type, summary, ayah_count, word_count, created_by_user_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      crypto.randomUUID(),
      params.projectId,
      params.alignmentJobId,
      versionLabel,
      params.actionType,
      params.summary,
      params.ayahCount,
      params.wordCount,
      params.userId,
    ],
  );
}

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

alignmentRouter.post('/projects/:projectId/alignment', requireAuth, requirePermission('use_ai_alignment'), async (req, res, next) => {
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
      `SELECT p.id, p.edition_id, p.recitation_id, p.settings_json, qe.reading AS edition_reading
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
      'SELECT id, reading, duration_ms, object_key, external_stream_url, surah_number, ayah_timings_json, word_timings_json FROM recitations WHERE id = ? AND (uploaded_by_user_id IS NULL OR uploaded_by_user_id = ?)',
      [recitationId, req.authUser!.userId],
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
      `SELECT qw.id AS word_id, qw.token_canonical, pv.sequence_order AS seq, pv.surah_number, pv.ayah_number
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
    // Where each Ayah starts (word index), so boundaries can snap to real pauses.
    const segmentStarts = wordRows.map((w, i) => (i > 0 && w.seq !== wordRows[i - 1].seq ? i : -1)).filter((i) => i > 0);

    // Call isolated Python alignment worker
    let workerResult: {
      modelVersion: string;
      overallConfidence: number;
      status: 'needs_review' | 'approved';
      words: Array<{ wordId: number; startMs: number; endMs: number; confidence: number }>;
    };

    try {
      workerResult = await requestAlignmentWithIntro({
        editionId: String(project.edition_id),
        reading: String(project.edition_reading),
        audioDurationMs: Number(recitation.duration_ms),
        ...(await alignmentAudioSource(recitation.object_key, recitation.external_stream_url)),
        words: canonicalWords,
        segmentStarts,
        segmentBounds: exactSegmentBounds(recitation, wordRows, segmentStarts),
      }, projectIstiadha(project.settings_json));
    } catch (err) {
      res.status(503).json({
        error: {
          code: 'ALIGNMENT_FAILED',
          message: `Auto Sync could not analyse this recitation: ${err instanceof Error ? err.message : 'unknown error'}.`,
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

      await insertWordTimings(conn, jobId, workerResult.words.map((w) => [w.wordId, w.startMs, w.endMs, w.confidence]));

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
              aj.status, aj.overall_confidence, aj.repeats_json, aj.error_message, aj.approved_at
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
      repeats: repeatsOf(j.repeats_json),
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

      const [ayahCountRows] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM project_verses WHERE project_id = ?',
        [jobRows[0].project_id],
      );
      await recordRevision(conn, {
        projectId: String(jobRows[0].project_id),
        alignmentJobId: String(req.params.jobId),
        actionType: parsed.data.approve ? 'Approved' : 'Manual Edit',
        summary: parsed.data.approve
          ? 'Approved word timings after review'
          : 'Saved manual word timing adjustments',
        ayahCount: Number(ayahCountRows[0]?.cnt ?? 0),
        wordCount: parsed.data.timings.length,
        userId: req.authUser!.userId,
      });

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

alignmentRouter.get('/projects/:projectId/alignment/latest', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const projectId = String(req.params.projectId);

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.title, p.edition_id, p.translation_id, p.recitation_id, p.target_duration_sec,
              qe.name AS edition_name, qe.reading AS edition_reading,
              COALESCE(rec.name, IF(r.id IS NOT NULL, 'My Uploaded Recitation', NULL)) AS reciter_name,
              r.duration_ms AS recitation_duration_ms
       FROM projects p
       INNER JOIN quran_editions qe ON qe.id = p.edition_id
       LEFT JOIN recitations r ON r.id = p.recitation_id
       LEFT JOIN reciters rec ON rec.id = r.reciter_id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }
    const proj = projRows[0];

    const [ayahRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT pv.surah_number, pv.ayah_number,
              qs.name_arabic AS surah_name_arabic,
              qs.name_transliteration AS surah_name_transliteration,
              qa.id AS ayah_id, qa.text_canonical,
              ta.text_translated AS translated_text
       FROM project_verses pv
       INNER JOIN quran_surahs qs ON qs.surah_number = pv.surah_number
       INNER JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       LEFT JOIN ayah_translations ta
         ON ta.translation_id = ? AND ta.surah_number = pv.surah_number AND ta.ayah_number = pv.ayah_number
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC`,
      [proj.edition_id, proj.translation_id || 'en-sahih', projectId],
    );

    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qw.id AS word_id, qw.word_position, qw.token_canonical, qa.surah_number, qa.ayah_number
       FROM project_verses pv
       INNER JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       INNER JOIN quran_words qw ON qw.ayah_id = qa.id
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC, qw.word_position ASC`,
      [proj.edition_id, projectId],
    );

    const wordsByAyah = new Map<string, SyncCanonicalAyah['words']>();
    for (const w of wordRows) {
      const key = `${w.surah_number}:${w.ayah_number}`;
      const list = wordsByAyah.get(key) ?? [];
      list.push({
        wordId: Number(w.word_id),
        wordPosition: Number(w.word_position),
        tokenCanonical: String(w.token_canonical),
      });
      wordsByAyah.set(key, list);
    }

    const ayahs: SyncCanonicalAyah[] = ayahRows.map((a) => ({
      surahNumber: Number(a.surah_number),
      surahNameArabic: String(a.surah_name_arabic),
      surahNameTransliteration: String(a.surah_name_transliteration),
      ayahNumber: Number(a.ayah_number),
      textCanonical: String(a.text_canonical),
      translationText: a.translated_text ? String(a.translated_text) : null,
      words: wordsByAyah.get(`${a.surah_number}:${a.ayah_number}`) ?? [],
    }));

    const [jobRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, recitation_id, model_version, reading, status, overall_confidence, repeats_json, error_message, approved_at
       FROM alignment_jobs
       WHERE project_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [projectId],
    );

    let alignment: AlignmentJobDetail | null = null;
    if (jobRows.length > 0) {
      const j = jobRows[0];
      const [timingRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT wt.word_id, qw.word_position, qw.token_canonical, qa.surah_number, qa.ayah_number,
                wt.start_ms, wt.end_ms, wt.confidence, wt.is_manual_override
         FROM word_timings wt
         INNER JOIN quran_words qw ON qw.id = wt.word_id
         INNER JOIN quran_ayahs qa ON qa.id = qw.ayah_id
         WHERE wt.alignment_job_id = ?
         ORDER BY wt.id ASC`,
        [j.id],
      );
      alignment = {
        id: String(j.id),
        projectId: String(j.project_id),
        recitationId: String(j.recitation_id),
        modelVersion: String(j.model_version),
        reading: String(j.reading),
        status: j.status as AlignmentJobDetail['status'],
        overallConfidence: j.overall_confidence !== null ? Number(j.overall_confidence) : null,
        errorMessage: j.error_message ? String(j.error_message) : null,
        approvedAt: j.approved_at ? new Date(j.approved_at).toISOString() : null,
        words: timingRows.map((w) => ({
          wordId: Number(w.word_id),
          wordPosition: Number(w.word_position),
          tokenCanonical: String(w.token_canonical),
          surahNumber: Number(w.surah_number),
          ayahNumber: Number(w.ayah_number),
          startMs: Number(w.start_ms),
          endMs: Number(w.end_ms),
          confidence: Number(w.confidence),
          isManualOverride: Boolean(w.is_manual_override),
        })),
        repeats: repeatsOf(j.repeats_json),
      };
    }

    const [revRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, alignment_job_id, version_label, action_type, summary, ayah_count, word_count, created_at
       FROM alignment_revisions
       WHERE project_id = ?
       ORDER BY created_at DESC
       LIMIT 25`,
      [projectId],
    );
    const revisions: AlignmentRevisionItem[] = revRows.map((r) => ({
      id: String(r.id),
      projectId: String(r.project_id),
      alignmentJobId: String(r.alignment_job_id),
      versionLabel: String(r.version_label),
      actionType: String(r.action_type),
      summary: String(r.summary),
      ayahCount: Number(r.ayah_count),
      wordCount: Number(r.word_count),
      createdAt: new Date(r.created_at).toISOString(),
    }));

    res.json({
      project: {
        id: String(proj.id),
        title: String(proj.title),
        editionId: String(proj.edition_id),
        editionName: String(proj.edition_name),
        reading: String(proj.edition_reading),
        recitationId: proj.recitation_id ? String(proj.recitation_id) : null,
        reciterName: proj.reciter_name ? String(proj.reciter_name) : null,
        recitationDurationMs: proj.recitation_duration_ms ? Number(proj.recitation_duration_ms) : 0,
      },
      ayahs,
      alignment,
      revisions,
    });
  } catch (err) {
    next(err);
  }
});

alignmentRouter.post('/projects/:projectId/alignment/start', requireAuth, requirePermission('use_ai_alignment'), async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const userId = req.authUser!.userId;
    const projectId = String(req.params.projectId);

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.edition_id, p.recitation_id, p.settings_json, qe.reading AS edition_reading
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
        error: { code: 'RECITATION_REQUIRED', message: 'A recitationId must be selected before alignment.' },
      });
      return;
    }

    const [recRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, reading, duration_ms, object_key, external_stream_url, surah_number, ayah_timings_json, word_timings_json FROM recitations WHERE id = ? AND (uploaded_by_user_id IS NULL OR uploaded_by_user_id = ?)',
      [recitationId, req.authUser!.userId],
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
      `SELECT qw.id AS word_id, qw.token_canonical, pv.sequence_order AS seq, pv.surah_number, pv.ayah_number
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

    const [ayahCountRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS cnt FROM project_verses WHERE project_id = ?',
      [projectId],
    );
    const ayahCount = Number(ayahCountRows[0]?.cnt ?? 0);

    const canonicalWords = wordRows.map((w) => ({
      wordId: Number(w.word_id),
      tokenCanonical: String(w.token_canonical),
    }));
    // Where each Ayah starts (word index), so boundaries can snap to real pauses.
    const segmentStarts = wordRows.map((w, i) => (i > 0 && w.seq !== wordRows[i - 1].seq ? i : -1)).filter((i) => i > 0);

    const known = parseMeasuredTimings(recitation.word_timings_json);
    const measured = known ? timingsForWords(known, canonicalWords.map((w) => w.wordId)) : null;
    if (measured) {
      const readyId = await saveMeasuredSync(pool, { projectId, recitationId, reading: String(project.edition_reading), userId, measured, ayahCount });
      res.status(201).json({ jobId: readyId, status: 'approved' });
      return;
    }

    const jobId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO alignment_jobs
       (id, project_id, recitation_id, model_version, reading, status)
       VALUES (?, ?, ?, 'pending', ?, 'processing')`,
      [jobId, projectId, recitationId, String(project.edition_reading)],
    );
    await pool.query(`UPDATE projects SET recitation_id = ?, status = 'aligning' WHERE id = ?`, [
      recitationId,
      projectId,
    ]);

    // Run alignment asynchronously outside the HTTP request lifecycle (worker, or built-in fallback)
    setImmediate(async () => {
      try {
        const workerResult = await requestAlignmentWithIntro({
          editionId: String(project.edition_id),
          reading: String(project.edition_reading),
          audioDurationMs: Number(recitation.duration_ms),
          ...(await alignmentAudioSource(recitation.object_key, recitation.external_stream_url)),
          words: canonicalWords,
          segmentStarts,
          segmentBounds: exactSegmentBounds(recitation, wordRows, segmentStarts),
        }, projectIstiadha(project.settings_json));

        const validation = validateTimingSequence(
          workerResult.words,
          canonicalWords.map((w) => w.wordId),
          Number(recitation.duration_ms),
        );
        if (!validation.valid) {
          throw new Error(validation.reason ?? 'Deterministic timing validation failed.');
        }

        const conn = await pool.getConnection();
        try {
          await conn.beginTransaction();
          await insertWordTimings(conn, jobId, workerResult.words.map((w) => [w.wordId, w.startMs, w.endMs, w.confidence]));
          await conn.query(
            `UPDATE alignment_jobs
             SET model_version = ?, status = 'needs_review', overall_confidence = ?, error_message = NULL
             WHERE id = ?`,
            [
              workerResult.alignmentMethod
                ? `${workerResult.modelVersion} (${workerResult.alignmentMethod})`
                : workerResult.modelVersion,
              workerResult.overallConfidence,
              jobId,
            ],
          );
          await recordRevision(conn, {
            projectId,
            alignmentJobId: jobId,
            actionType: 'Auto Sync (AI)',
            summary: `Generated word timings (${workerResult.alignmentMethod ?? 'forced-alignment'})`,
            ayahCount,
            wordCount: workerResult.words.length,
            userId,
          });
          await conn.commit();
        } catch (err) {
          await conn.rollback();
          throw err;
        } finally {
          conn.release();
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Background alignment failed.';
        await pool.query(
          `UPDATE alignment_jobs SET status = 'failed', error_message = ? WHERE id = ?`,
          [msg, jobId],
        );
      }
    });

    res.status(202).json({ jobId, status: 'processing' });
  } catch (err) {
    next(err);
  }
});

alignmentRouter.post('/alignment/:jobId/retry-ayah', requireAuth, requirePermission('use_ai_alignment'), async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const surahNumber = Number(req.body?.surahNumber);
    const ayahNumber = Number(req.body?.ayahNumber);
    if (!Number.isInteger(surahNumber) || !Number.isInteger(ayahNumber)) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'surahNumber and ayahNumber are required.' },
      });
      return;
    }

    const [jobRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT aj.id, aj.project_id, aj.reading, p.edition_id, r.duration_ms, r.object_key, r.external_stream_url,
              r.surah_number AS rec_surah, r.ayah_timings_json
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
    const job = jobRows[0];

    const [allTimings] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT wt.word_id, qw.token_canonical, qa.surah_number, qa.ayah_number, wt.start_ms, wt.end_ms
       FROM word_timings wt
       INNER JOIN quran_words qw ON qw.id = wt.word_id
       INNER JOIN quran_ayahs qa ON qa.id = qw.ayah_id
       WHERE wt.alignment_job_id = ?
       ORDER BY wt.id ASC`,
      [req.params.jobId],
    );
    const targetIndices = allTimings
      .map((row, idx) =>
        Number(row.surah_number) === surahNumber && Number(row.ayah_number) === ayahNumber ? idx : -1,
      )
      .filter((idx) => idx >= 0);

    if (targetIndices.length === 0) {
      res.status(404).json({
        error: { code: 'AYAH_NOT_FOUND', message: `Ayah ${surahNumber}:${ayahNumber} not found in job.` },
      });
      return;
    }

    const firstIdx = targetIndices[0];
    const lastIdx = targetIndices[targetIndices.length - 1];
    const durationMs = Number(job.duration_ms);
    const minBound = firstIdx > 0 ? Number(allTimings[firstIdx - 1].end_ms) : 0;
    const maxBound =
      lastIdx < allTimings.length - 1 ? Number(allTimings[lastIdx + 1].start_ms) : durationMs;

    // A recording built from per-Ayah files knows exactly where this Ayah is.
    const exactAyah =
      Number(job.rec_surah) === surahNumber ? parseAyahTimings(job.ayah_timings_json)?.find((t) => t.ayah === ayahNumber) : undefined;

    const ayahWords = targetIndices.map((idx) => ({
      wordId: Number(allTimings[idx].word_id),
      tokenCanonical: String(allTimings[idx].token_canonical),
    }));

    const workerResult = await requestAlignment({
      editionId: String(job.edition_id),
      reading: String(job.reading),
      audioDurationMs: durationMs,
      windowStartMs: exactAyah ? exactAyah.startMs : minBound,
      windowEndMs: exactAyah ? exactAyah.endMs : Math.max(minBound + ayahWords.length * 10, maxBound),
      ...(await alignmentAudioSource(job.object_key, job.external_stream_url)),
      words: ayahWords,
    });

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      for (const w of workerResult.words) {
        await conn.query(
          `UPDATE word_timings
           SET start_ms = ?, end_ms = ?, confidence = ?, is_manual_override = FALSE
           WHERE alignment_job_id = ? AND word_id = ?`,
          [w.startMs, w.endMs, w.confidence, req.params.jobId, w.wordId],
        );
      }
      await conn.query(
        `UPDATE alignment_jobs SET status = 'needs_review', approved_at = NULL WHERE id = ?`,
        [req.params.jobId],
      );
      await recordRevision(conn, {
        projectId: String(job.project_id),
        alignmentJobId: String(req.params.jobId),
        actionType: 'Retry Ayah',
        summary: `Re-aligned Surah ${surahNumber}:${ayahNumber}`,
        ayahCount: 1,
        wordCount: workerResult.words.length,
        userId: req.authUser!.userId,
      });
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ updatedWords: workerResult.words.length });
  } catch (err) {
    next(err);
  }
});
