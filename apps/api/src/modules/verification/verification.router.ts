import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import type { VerificationCheckResult, VerificationReport } from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import { storedObjectExists } from '../../lib/audio-probe.js';
import { validateTimingSequence } from '../alignment/alignment.router.js';

export const verificationRouter = Router();

verificationRouter.post('/projects/:projectId/verify', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.edition_id, p.translation_id, p.recitation_id, p.target_duration_sec,
              qe.is_approved AS edition_approved, qe.is_active AS edition_active, qe.reading AS edition_reading
       FROM projects p
       INNER JOIN quran_editions qe ON qe.id = p.edition_id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const proj = projRows[0];
    const checks: VerificationCheckResult[] = [];

    // 1. Quran edition approved and active
    const editionOk = Boolean(proj.edition_approved) && Boolean(proj.edition_active);
    checks.push({
      code: 'EDITION_APPROVED',
      label: 'Approved & Active Quran Edition',
      passed: editionOk,
      detail: editionOk
        ? `Edition ${proj.edition_id} is approved and active.`
        : `Edition ${proj.edition_id} is not approved or active.`,
    });

    // 2. Selected Surah/Ayahs exist in canonical quran_ayahs & sequence is valid
    const [verseRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT pv.sequence_order, pv.surah_number, pv.ayah_number, qa.id AS canonical_ayah_id
       FROM project_verses pv
       LEFT JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC`,
      [proj.edition_id, projectId],
    );

    const missingVerses = verseRows.filter((v) => v.canonical_ayah_id === null);
    const versesExist = verseRows.length > 0 && missingVerses.length === 0;
    checks.push({
      code: 'CANONICAL_VERSES_EXIST',
      label: 'Canonical Surah/Ayah Integrity',
      passed: versesExist,
      detail: versesExist
        ? `All ${verseRows.length} selected Ayahs verified against canonical records.`
        : `Missing or empty canonical Ayahs (${missingVerses.length} missing).`,
    });

    // 3. Canonical word tokens check
    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qw.id AS word_id
       FROM project_verses pv
       INNER JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       INNER JOIN quran_words qw ON qw.ayah_id = qa.id
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC, qw.word_position ASC`,
      [proj.edition_id, projectId],
    );
    const canonicalWordIds = wordRows.map((w) => Number(w.word_id));
    checks.push({
      code: 'CANONICAL_TOKENS_PRESENT',
      label: 'Canonical Word Tokens Present',
      passed: canonicalWordIds.length > 0,
      detail:
        canonicalWordIds.length > 0
          ? `${canonicalWordIds.length} canonical Arabic word tokens loaded.`
          : 'No canonical word tokens found.',
    });

    // 4. Recitation & Reading compatibility
    let recitationReadingOk = false;
    let recitationDurationMs = 0;
    if (proj.recitation_id) {
      const [recRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT reading, duration_ms FROM recitations WHERE id = ?',
        [proj.recitation_id],
      );
      if (recRows.length > 0) {
        recitationDurationMs = Number(recRows[0].duration_ms);
        recitationReadingOk = String(recRows[0].reading) === String(proj.edition_reading);
      }
    }
    checks.push({
      code: 'RECITATION_COMPATIBLE',
      label: 'Recitation & Qira\'at Compatibility',
      passed: recitationReadingOk,
      detail: recitationReadingOk
        ? `Recitation reading (${proj.edition_reading}) matches canonical edition.`
        : 'Missing recitation or reading mismatch with canonical edition.',
    });

    // 5. Approved alignment & monotonic word timings
    const [alignRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, status FROM alignment_jobs
       WHERE project_id = ? ORDER BY created_at DESC LIMIT 1`,
      [projectId],
    );
    let alignmentOk = false;
    let alignmentDetail = 'No alignment job found.';
    if (alignRows.length > 0) {
      const latest = alignRows[0];
      if (latest.status !== 'approved') {
        alignmentDetail = `Latest alignment job status is "${latest.status}"; must be "approved".`;
      } else {
        const [timingRows] = await pool.query<mysql.RowDataPacket[]>(
          'SELECT word_id, start_ms, end_ms FROM word_timings WHERE alignment_job_id = ? ORDER BY id ASC',
          [latest.id],
        );
        const validation = validateTimingSequence(
          timingRows.map((t) => ({
            wordId: Number(t.word_id),
            startMs: Number(t.start_ms),
            endMs: Number(t.end_ms),
          })),
          canonicalWordIds,
          recitationDurationMs,
        );
        alignmentOk = validation.valid;
        alignmentDetail = validation.valid
          ? 'Approved word timings match canonical tokens in exact order.'
          : validation.reason ?? 'Timing validation failed.';
      }
    }
    checks.push({
      code: 'ALIGNMENT_APPROVED_AND_VALID',
      label: 'Word-Level Alignment Approved',
      passed: alignmentOk,
      detail: alignmentDetail,
    });

    // 6. Translation attribution check (if selected)
    let translationOk = true;
    let translationDetail = 'No translation selected (Arabic-only mode).';
    if (proj.translation_id) {
      const [transRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT name, translator_name, is_approved FROM translations WHERE id = ?',
        [proj.translation_id],
      );
      if (transRows.length === 0 || !transRows[0].is_approved || !transRows[0].translator_name) {
        translationOk = false;
        translationDetail = 'Selected translation lacks approval or translator attribution.';
      } else {
        translationDetail = `Attributed translation: ${transRows[0].name} (${transRows[0].translator_name}).`;
      }
    }
    checks.push({
      code: 'TRANSLATION_ATTRIBUTED',
      label: 'Translation Attribution Check',
      passed: translationOk,
      detail: translationDetail,
    });

    // 7. Duration bounds (30-180s)
    const dur = Number(proj.target_duration_sec);
    const durOk = dur >= 30 && dur <= 180;
    checks.push({
      code: 'DURATION_BOUNDS',
      label: 'Target Duration (30–180s)',
      passed: durOk,
      detail: durOk
        ? `Target duration ${dur}s is within 30–180s policy.`
        : `Target duration ${dur}s is outside 30–180s limits.`,
    });

    const passed = checks.every((c) => c.passed);
    const failedLabels = checks.filter((c) => !c.passed).map((c) => c.label);
    const summaryMessage = passed
      ? 'All deterministic Quran integrity and timing checks passed. Ready to render.'
      : `Verification failed: ${failedLabels.join(', ')}.`;

    const reportId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO verification_reports (id, project_id, passed, checks_json, summary_message)
       VALUES (?, ?, ?, ?, ?)`,
      [reportId, projectId, passed, JSON.stringify(checks), summaryMessage],
    );

    await pool.query(
      `UPDATE projects SET status = ? WHERE id = ?`,
      [passed ? 'ready_to_render' : 'verification_pending', projectId],
    );

    const report: VerificationReport = {
      id: reportId,
      projectId,
      passed,
      summaryMessage,
      checks,
      createdAt: new Date().toISOString(),
    };

    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
});

verificationRouter.get('/projects/:projectId/verification', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT vr.id, vr.project_id, vr.passed, vr.checks_json, vr.summary_message, vr.created_at
       FROM verification_reports vr
       INNER JOIN projects p ON p.id = vr.project_id AND p.user_id = ?
       WHERE vr.project_id = ?
       ORDER BY vr.created_at DESC LIMIT 1`,
      [req.authUser!.userId, req.params.projectId],
    );
    if (rows.length === 0) {
      res.status(404).json({
        error: { code: 'NOT_FOUND', message: 'No verification report found for this project.' },
      });
      return;
    }

    const r = rows[0];
    res.json({
      report: {
        id: String(r.id),
        projectId: String(r.project_id),
        passed: Boolean(r.passed),
        summaryMessage: String(r.summary_message),
        checks:
          typeof r.checks_json === 'string'
            ? (JSON.parse(r.checks_json) as VerificationCheckResult[])
            : (r.checks_json as VerificationCheckResult[]),
        createdAt: new Date(r.created_at).toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

verificationRouter.post('/projects/:projectId/validate-verses', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.edition_id, p.translation_id,
              qe.is_approved AS edition_approved, qe.is_active AS edition_active, qe.reading AS edition_reading
       FROM projects p
       INNER JOIN quran_editions qe ON qe.id = p.edition_id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const proj = projRows[0];
    const checks: VerificationCheckResult[] = [];

    // 1. Approved & Active Quran Edition
    const editionOk = Boolean(proj.edition_approved) && Boolean(proj.edition_active);
    checks.push({
      code: 'EDITION_APPROVED',
      label: 'Quran Edition & Qira\'at Compatibility',
      passed: editionOk,
      detail: editionOk
        ? `Edition ${proj.edition_id} (${proj.edition_reading}) is approved and active.`
        : `Edition ${proj.edition_id} is not approved or active.`,
    });

    // 2. Selected Ayahs exist, non-empty, no duplicates, canonical order
    const [verseRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT pv.sequence_order, pv.surah_number, pv.ayah_number, qa.id AS canonical_ayah_id
       FROM project_verses pv
       LEFT JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC`,
      [proj.edition_id, projectId],
    );

    const seen = new Set<string>();
    let hasDuplicate = false;
    let missingCount = 0;
    for (const v of verseRows) {
      const k = `${v.surah_number}:${v.ayah_number}`;
      if (seen.has(k)) hasDuplicate = true;
      seen.add(k);
      if (v.canonical_ayah_id === null) missingCount++;
    }

    const versesOk = verseRows.length > 0 && !hasDuplicate && missingCount === 0;
    checks.push({
      code: 'CANONICAL_VERSES_VALID',
      label: 'Canonical Surah/Ayah & Duplicate Check',
      passed: versesOk,
      detail:
        verseRows.length === 0
          ? 'At least 1 canonical Ayah must be selected.'
          : hasDuplicate
            ? 'Duplicate Ayah selection detected.'
            : missingCount > 0
              ? `${missingCount} selected Ayah(s) missing from canonical edition.`
              : `${verseRows.length} canonical Ayah(s) verified with no duplicates.`,
    });

    // 3. Canonical Word Tokens check
    const [wordCountRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT COUNT(*) AS token_count
       FROM project_verses pv
       INNER JOIN quran_ayahs qa
         ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       INNER JOIN quran_words qw ON qw.ayah_id = qa.id
       WHERE pv.project_id = ?`,
      [proj.edition_id, projectId],
    );
    const tokenCount = Number(wordCountRows[0]?.token_count ?? 0);
    checks.push({
      code: 'CANONICAL_TOKENS_VALID',
      label: 'Canonical Word Tokens Verified',
      passed: tokenCount > 0,
      detail:
        tokenCount > 0
          ? `${tokenCount} canonical Arabic word tokens verified.`
          : 'No canonical word tokens found for selected verses.',
    });

    // 4. Translation Attribution check
    let transOk = true;
    let transDetail = 'Arabic-only mode (no translation selected).';
    if (proj.translation_id) {
      const [tRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT name, translator_name, is_approved FROM translations WHERE id = ?',
        [proj.translation_id],
      );
      if (tRows.length === 0 || !tRows[0].is_approved || !tRows[0].translator_name) {
        transOk = false;
        transDetail = 'Selected translation is unapproved or missing translator attribution.';
      } else {
        transDetail = `Attributed translation: ${tRows[0].name} (${tRows[0].translator_name}).`;
      }
    }
    checks.push({
      code: 'TRANSLATION_ATTRIBUTED',
      label: 'Translation Attribution',
      passed: transOk,
      detail: transDetail,
    });

    // 5. Audio Metadata Availability (informational for STU-004)
    const surahsSelected = Array.from(new Set(verseRows.map((v) => Number(v.surah_number))));
    let audioCount = 0;
    if (surahsSelected.length > 0) {
      const [recRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM recitations WHERE reading = ? AND surah_number IN (?)',
        [proj.edition_reading, surahsSelected],
      );
      audioCount = Number(recRows[0]?.cnt ?? 0);
    }
    checks.push({
      code: 'AUDIO_METADATA_CHECK',
      label: 'Audio Metadata Availability (Next Step)',
      passed: true,
      detail:
        audioCount > 0
          ? `${audioCount} compatible recitation(s) found; custom audio upload also available in Step 3.`
          : 'No built-in recitation for all selected Surahs; you can upload your own audio in Step 3.',
    });

    const mandatoryValid = checks
      .filter((c) => c.code !== 'AUDIO_METADATA_CHECK')
      .every((c) => c.passed);

    res.json({
      valid: mandatoryValid,
      checks,
      summaryMessage: mandatoryValid
        ? 'Quran selection verified. Ready for Recitation Selection.'
        : 'Quran selection validation failed. Please resolve the highlighted checks.',
    });
  } catch (err) {
    next(err);
  }
});

verificationRouter.post('/projects/:projectId/validate-recitation', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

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

    const proj = projRows[0];
    const recitationId =
      typeof req.body?.recitationId === 'string' && req.body.recitationId
        ? req.body.recitationId
        : proj.recitation_id
          ? String(proj.recitation_id)
          : '';

    const checks: VerificationCheckResult[] = [];
    const missingVerses: Array<{ surahNumber: number; ayahNumber: number }> = [];

    if (!recitationId) {
      res.json({
        compatible: false,
        missingVerses: [],
        checks: [
          {
            code: 'RECITATION_SELECTED',
            label: 'Recitation Selected',
            passed: false,
            detail: 'Please select a recitation or upload your own audio.',
          },
        ],
        summaryMessage: 'No recitation selected.',
      });
      return;
    }

    const [recRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, duration_ms, license_type,
              object_key, external_stream_url
       FROM recitations WHERE id = ?`,
      [recitationId],
    );
    if (recRows.length === 0) {
      res.status(404).json({ error: { code: 'RECITATION_NOT_FOUND', message: 'Recitation not found.' } });
      return;
    }

    const rec = recRows[0];
    if (rec.uploaded_by_user_id && String(rec.uploaded_by_user_id) !== userId) {
      res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Access denied to this recitation.' } });
      return;
    }

    // 1. Qira'at / Reading compatibility
    const readingOk = String(rec.reading) === String(proj.edition_reading);
    checks.push({
      code: 'QIRAAT_COMPATIBLE',
      label: 'Qira\'at & Edition Compatibility',
      passed: readingOk,
      detail: readingOk
        ? `Recitation reading (${rec.reading}) matches canonical edition.`
        : `Reading mismatch: recitation is ${rec.reading}, project edition is ${proj.edition_reading}.`,
    });

    // 2. Surah & Ayah coverage check
    const [verseRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT surah_number, ayah_number FROM project_verses WHERE project_id = ? ORDER BY sequence_order ASC',
      [projectId],
    );
    for (const v of verseRows) {
      const s = Number(v.surah_number);
      const a = Number(v.ayah_number);
      const covered =
        s === Number(rec.surah_number) &&
        a >= Number(rec.ayah_start) &&
        a <= Number(rec.ayah_end);
      if (!covered) {
        missingVerses.push({ surahNumber: s, ayahNumber: a });
      }
    }

    const coverageOk = verseRows.length > 0 && missingVerses.length === 0;
    checks.push({
      code: 'SURAH_AYAH_COVERAGE',
      label: 'Surah & Ayah Coverage',
      passed: coverageOk,
      detail:
        verseRows.length === 0
          ? 'Project has no selected verses.'
          : coverageOk
            ? `All ${verseRows.length} selected Ayah(s) are covered by this recording.`
            : `Missing coverage for ${missingVerses.length} Ayah(s): ${missingVerses
                .slice(0, 4)
                .map((m) => `${m.surahNumber}:${m.ayahNumber}`)
                .join(', ')}${missingVerses.length > 4 ? '...' : ''}.`,
    });

    // 3. Audio integrity & duration
    const audioOk = Number(rec.duration_ms) > 0;
    checks.push({
      code: 'AUDIO_INTEGRITY',
      label: 'Audio Metadata & Duration',
      passed: audioOk,
      detail: audioOk
        ? `Valid audio duration (${(Number(rec.duration_ms) / 1000).toFixed(1)}s).`
        : 'Audio duration metadata is missing or invalid.',
    });

    // 3b. An actual audio file must exist (metadata-only catalogue entries cannot be synchronized)
    const fileMissing = Boolean(rec.object_key) && !storedObjectExists(String(rec.object_key));
    const hasAudioFile = Boolean(rec.object_key || rec.external_stream_url) && !fileMissing;
    checks.push({
      code: 'AUDIO_FILE_AVAILABLE',
      label: 'Audio File Available',
      passed: hasAudioFile,
      detail: hasAudioFile
        ? 'Audio file is available for playback and synchronization.'
        : fileMissing
          ? 'The audio file of this recitation is missing from storage. Choose another recitation or upload it again.'
          : 'This catalogue entry has no audio file yet. Choose another recitation or upload your own audio.',
    });

    // 4. Licensing & permitted usage
    const licenseOk = Boolean(rec.license_type && String(rec.license_type).trim().length > 0);
    checks.push({
      code: 'LICENSING_VERIFIED',
      label: 'Licensing & Attribution',
      passed: licenseOk,
      detail: licenseOk
        ? `License: ${rec.license_type}`
        : 'Recitation license metadata is missing.',
    });

    const compatible = checks.every((c) => c.passed);
    const recRange = `Surah ${rec.surah_number}:${rec.ayah_start}–${rec.ayah_end}`;
    const needed = verseRows.length
      ? `${Number(verseRows[0].surah_number)}:${Math.min(...verseRows.map((v) => Number(v.ayah_number)))}–${Math.max(
          ...verseRows.map((v) => Number(v.ayah_number)),
        )}`
      : '';
    let summaryMessage = 'Compatible with your selected verses. Ready for Audio Synchronization.';
    if (!compatible) {
      if (!readingOk) summaryMessage = `This recording uses a different Qira'at (${rec.reading}) than your Quran edition (${proj.edition_reading}).`;
      else if (verseRows.length === 0) summaryMessage = 'Select verses in the Quran step first.';
      else if (!coverageOk) summaryMessage = `This recording covers ${recRange}, but your project needs Surah ${needed}. Choose a recitation that covers these Ayahs, or upload your own audio.`;
      else if (!hasAudioFile) summaryMessage = 'This catalogue entry has no audio file yet. Choose another recitation or upload your own audio.';
      else if (!audioOk) summaryMessage = 'The audio duration of this recording is missing or invalid.';
      else summaryMessage = 'The license metadata for this recording is missing.';
    }
    res.json({ compatible, missingVerses, checks, summaryMessage });
  } catch (err) {
    next(err);
  }
});

verificationRouter.post('/projects/:projectId/validate-design', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.template_id, p.background_media_id, p.settings_json
       FROM projects p
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const proj = projRows[0];
    const settings = proj.settings_json
      ? typeof proj.settings_json === 'string'
        ? JSON.parse(proj.settings_json)
        : proj.settings_json
      : {};
    const templateId =
      typeof req.body?.templateId === 'string'
        ? req.body.templateId
        : proj.template_id
          ? String(proj.template_id)
          : '';
    const backgroundMediaId =
      typeof req.body?.backgroundMediaId === 'string'
        ? req.body.backgroundMediaId
        : proj.background_media_id
          ? String(proj.background_media_id)
          : null;
    const aspectRatio =
      typeof req.body?.aspectRatio === 'string'
        ? req.body.aspectRatio
        : String(settings.aspectRatio ?? '9:16');

    const checks: VerificationCheckResult[] = [];

    // 1. Active Template Check
    let templateOk = false;
    let templateDetail = 'No template selected.';
    if (templateId) {
      const [tplRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT id, name FROM templates WHERE id = ? AND is_active = TRUE',
        [templateId],
      );
      if (tplRows.length > 0) {
        templateOk = true;
        templateDetail = `Template "${tplRows[0].name}" is active and compatible.`;
      } else {
        templateDetail = `Template "${templateId}" was not found or is inactive.`;
      }
    }
    checks.push({
      code: 'TEMPLATE_ACTIVE',
      label: 'Active Video Template',
      passed: templateOk,
      detail: templateDetail,
    });

    // 2. Renderer Aspect Ratio Check
    const supportedRatios = ['9:16', '1:1', '16:9'];
    const ratioOk = supportedRatios.includes(aspectRatio);
    checks.push({
      code: 'ASPECT_RATIO_SUPPORTED',
      label: 'Renderer Aspect Ratio',
      passed: ratioOk,
      detail: ratioOk
        ? `Format ${aspectRatio} supported by FFmpeg renderer.`
        : `Unsupported aspect ratio: ${aspectRatio}.`,
    });

    // 3. Background Asset Ownership (if custom background selected)
    let bgOk = true;
    let bgDetail = 'Using template background.';
    if (backgroundMediaId) {
      const [mediaRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT id, status FROM media_assets WHERE id = ? AND user_id = ? AND status != 'deleted'`,
        [backgroundMediaId, userId],
      );
      if (mediaRows.length === 0 || mediaRows[0].status !== 'ready') {
        bgOk = false;
        bgDetail = 'Custom background asset is missing or not ready.';
      } else {
        bgDetail = 'Custom background asset verified.';
      }
    }
    checks.push({
      code: 'BACKGROUND_ASSET_READY',
      label: 'Background Asset Integrity',
      passed: bgOk,
      detail: bgDetail,
    });

    // 4. Approved STU-005 Synchronization Check
    const [alignRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT status FROM alignment_jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1`,
      [projectId],
    );
    const syncOk = alignRows.length > 0 && alignRows[0].status === 'approved';
    checks.push({
      code: 'SYNC_APPROVED',
      label: 'Verified Synchronization',
      passed: syncOk,
      detail: syncOk
        ? 'Approved word timings ready for design preview and editor.'
        : 'Approve the word synchronization in step 4 (Synchronization) before continuing.',
    });

    const valid = checks.every((c) => c.passed);
    res.json({
      valid,
      checks,
      summaryMessage: valid
        ? 'Design verified. Ready for the Video Editor.'
        : 'Resolve design or synchronization checks before continuing.',
    });
  } catch (err) {
    next(err);
  }
});
