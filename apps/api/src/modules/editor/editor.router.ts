import crypto from 'node:crypto';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import {
  ProjectSetupSettingsSchema,
  type EditorClip,
  type EditorRevisionItem,
  type EditorTrack,
  type EditorTrackType,
  type ExportValidationResult,
  type VerificationCheckResult,
} from '@quran-reels/shared-types';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth } from '../../middleware/auth.js';
import { validateTimingSequence } from '../alignment/alignment.router.js';

export const editorRouter = Router();

const DEFAULT_TRACKS: Array<{ trackType: EditorTrackType; label: string; order: number }> = [
  { trackType: 'arabic_text', label: 'Arabic Quran Text', order: 1 },
  { trackType: 'translation_text', label: 'Translation Text', order: 2 },
  { trackType: 'ayah_numbers', label: 'Ayah Numbers', order: 3 },
  { trackType: 'decorative_elements', label: 'Decorative Elements', order: 4 },
  { trackType: 'background_video', label: 'Background Video', order: 5 },
  { trackType: 'background_image', label: 'Background Image', order: 6 },
  { trackType: 'recitation_audio', label: 'Recitation Audio', order: 7 },
  { trackType: 'word_highlight_sync', label: 'Word Highlight Sync', order: 8 },
];

editorRouter.get('/projects/:projectId/editor', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.title, p.target_duration_sec, p.template_id, p.background_media_id,
              p.recitation_id, p.settings_json, r.duration_ms AS recitation_duration_ms
       FROM projects p
       LEFT JOIN recitations r ON r.id = p.recitation_id
       WHERE p.id = ? AND p.user_id = ?`,
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const proj = projRows[0];
    const recDurationMs = Number(proj.recitation_duration_ms ?? 0);
    const totalDurationMs =
      recDurationMs > 0 ? recDurationMs : Number(proj.target_duration_sec ?? 60) * 1000;

    let [trackRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, track_type, label, track_order, is_visible, is_locked, is_muted
       FROM video_timeline_tracks
       WHERE project_id = ?
       ORDER BY track_order ASC`,
      [projectId],
    );

    // Initialize default 8-track timeline on first editor open
    if (trackRows.length === 0) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (const t of DEFAULT_TRACKS) {
          const trackId = crypto.randomUUID();
          await conn.query(
            `INSERT INTO video_timeline_tracks
             (id, project_id, track_type, label, track_order, is_visible, is_locked, is_muted)
             VALUES (?, ?, ?, ?, ?, TRUE, ?, FALSE)`,
            [
              trackId,
              projectId,
              t.trackType,
              t.label,
              t.order,
              0,
            ],
          );

          // Seed initial clip for primary content tracks
          if (
            t.trackType === 'arabic_text' ||
            t.trackType === 'translation_text' ||
            t.trackType === 'decorative_elements' ||
            t.trackType === 'recitation_audio' ||
            t.trackType === 'background_image'
          ) {
            await conn.query(
              `INSERT INTO video_timeline_clips
               (id, track_id, project_id, asset_id, label, start_ms, end_ms, source_start_ms, source_end_ms, properties_json)
               VALUES (?, ?, ?, ?, ?, 0, ?, 0, ?, ?)`,
              [
                crypto.randomUUID(),
                trackId,
                projectId,
                t.trackType === 'background_image' ? proj.background_media_id ?? null : null,
                t.label,
                totalDurationMs,
                totalDurationMs,
                JSON.stringify({ opacity: 1, volume: 1 }),
              ],
            );
          }
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }

      [trackRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT id, project_id, track_type, label, track_order, is_visible, is_locked, is_muted
         FROM video_timeline_tracks
         WHERE project_id = ?
         ORDER BY track_order ASC`,
        [projectId],
      );
    }

    const [clipRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, track_id, project_id, asset_id, label, start_ms, end_ms, source_start_ms, source_end_ms, properties_json
       FROM video_timeline_clips
       WHERE project_id = ?
       ORDER BY start_ms ASC`,
      [projectId],
    );

    // Keep the timeline in step with the real recitation length: clips that ran the full old
    // length (e.g. 0–30 s from a wrong stored duration) are stretched, and nothing runs past the end.
    const fullOld = clipRows.filter((c) => Number(c.start_ms) === 0).reduce((m, c) => Math.max(m, Number(c.end_ms)), 0);
    if (fullOld > 0 && Math.abs(fullOld - totalDurationMs) > 250) {
      for (const c of clipRows) {
        const start = Number(c.start_ms);
        const end = Number(c.end_ms);
        let nextEnd = end;
        if (start === 0 && end === fullOld) nextEnd = totalDurationMs;
        else if (end > totalDurationMs) nextEnd = Math.max(start + 100, totalDurationMs);
        if (nextEnd !== end && start < totalDurationMs) {
          c.end_ms = nextEnd;
          c.source_end_ms = Math.max(0, nextEnd - start);
          await pool.query('UPDATE video_timeline_clips SET end_ms = ?, source_end_ms = ? WHERE id = ?', [nextEnd, c.source_end_ms, c.id]);
        }
      }
    }

    const [revRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, revision_number, summary, created_at
       FROM video_editor_revisions
       WHERE project_id = ?
       ORDER BY revision_number DESC
       LIMIT 20`,
      [projectId],
    );

    const tracks: EditorTrack[] = trackRows.map((t) => ({
      id: String(t.id),
      projectId: String(t.project_id),
      trackType: t.track_type as EditorTrackType,
      label: String(t.label),
      trackOrder: Number(t.track_order),
      isVisible: Boolean(t.is_visible),
      isLocked: Boolean(t.is_locked),
      isMuted: Boolean(t.is_muted),
    }));

    const clips: EditorClip[] = clipRows.map((c) => ({
      id: String(c.id),
      trackId: String(c.track_id),
      projectId: String(c.project_id),
      assetId: c.asset_id ? String(c.asset_id) : null,
      label: String(c.label),
      startMs: Number(c.start_ms),
      endMs: Number(c.end_ms),
      sourceStartMs: Number(c.source_start_ms),
      sourceEndMs: Number(c.source_end_ms),
      properties:
        c.properties_json
          ? typeof c.properties_json === 'string'
            ? (JSON.parse(c.properties_json) as Record<string, unknown>)
            : (c.properties_json as Record<string, unknown>)
          : {},
    }));

    const revisions: EditorRevisionItem[] = revRows.map((r) => ({
      id: String(r.id),
      projectId: String(r.project_id),
      revisionNumber: Number(r.revision_number),
      summary: String(r.summary),
      createdAt: new Date(r.created_at).toISOString(),
    }));

    res.json({ tracks, clips, revisions, totalDurationMs });
  } catch (err) {
    next(err);
  }
});

editorRouter.post('/projects/:projectId/editor/save', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, settings_json FROM projects WHERE id = ? AND user_id = ?',
      [projectId, userId],
    );
    if (projRows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Project not found.' } });
      return;
    }

    const tracks = Array.isArray(req.body?.tracks) ? (req.body.tracks as EditorTrack[]) : [];
    const clips = Array.isArray(req.body?.clips) ? (req.body.clips as EditorClip[]) : [];
    const summary =
      typeof req.body?.summary === 'string' && req.body.summary.trim()
        ? req.body.summary.trim().slice(0, 255)
        : 'Saved editor timeline & properties';

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();

      for (const t of tracks) {
        await conn.query(
          `UPDATE video_timeline_tracks
           SET is_visible = ?, is_locked = ?, is_muted = ?
           WHERE id = ? AND project_id = ?`,
          [t.isVisible ? 1 : 0, t.isLocked ? 1 : 0, t.isMuted ? 1 : 0, t.id, projectId],
        );
      }

      await conn.query('DELETE FROM video_timeline_clips WHERE project_id = ?', [projectId]);
      for (const c of clips) {
        await conn.query(
          `INSERT INTO video_timeline_clips
           (id, track_id, project_id, asset_id, label, start_ms, end_ms, source_start_ms, source_end_ms, properties_json)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            c.id || crypto.randomUUID(),
            c.trackId,
            projectId,
            c.assetId ?? null,
            String(c.label ?? 'Clip').slice(0, 120),
            Math.max(0, Math.round(Number(c.startMs ?? 0))),
            Math.max(1, Math.round(Number(c.endMs ?? 1000))),
            Math.max(0, Math.round(Number(c.sourceStartMs ?? 0))),
            Math.max(1, Math.round(Number(c.sourceEndMs ?? 1000))),
            JSON.stringify(c.properties ?? {}),
          ],
        );
      }

      if (req.body?.settings && typeof req.body.settings === 'object') {
        const prev = projRows[0].settings_json
          ? typeof projRows[0].settings_json === 'string'
            ? JSON.parse(projRows[0].settings_json)
            : projRows[0].settings_json
          : {};
        const merged = ProjectSetupSettingsSchema.parse({ ...prev, ...req.body.settings });
        await conn.query('UPDATE projects SET settings_json = ? WHERE id = ?', [
          JSON.stringify(merged),
          projectId,
        ]);
      }

      const [revCount] = await conn.query<mysql.RowDataPacket[]>(
        'SELECT COALESCE(MAX(revision_number), 0) AS max_rev FROM video_editor_revisions WHERE project_id = ?',
        [projectId],
      );
      const nextRev = Number(revCount[0]?.max_rev ?? 0) + 1;
      await conn.query(
        `INSERT INTO video_editor_revisions (id, project_id, revision_number, summary, snapshot_json, created_by)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          projectId,
          nextRev,
          summary,
          JSON.stringify({ trackCount: tracks.length, clipCount: clips.length }),
          userId,
        ],
      );

      await conn.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'editor.save', 'project', ?, ?, ?)`,
        [userId, projectId, JSON.stringify({ revisionNumber: nextRev }), req.ip ?? null],
      );

      await conn.commit();
      res.json({ saved: true, revisionNumber: nextRev, savedAt: new Date().toISOString() });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    next(err);
  }
});

editorRouter.post('/projects/:projectId/export/validate', requireAuth, async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const projectId = String(req.params.projectId);
    const userId = req.authUser!.userId;

    const [projRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT p.id, p.edition_id, p.recitation_id, p.template_id, p.background_media_id,
              p.target_duration_sec, p.settings_json,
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
    const settings = proj.settings_json
      ? typeof proj.settings_json === 'string'
        ? JSON.parse(proj.settings_json)
        : proj.settings_json
      : {};
    const aspectRatio = String(req.body?.aspectRatio ?? settings.aspectRatio ?? '9:16');
    const resolution = String(req.body?.resolution ?? settings.resolution ?? '1080p');
    const fps = Number(req.body?.fps ?? settings.fps ?? 30);

    const checks: VerificationCheckResult[] = [];
    let blocked = false;
    let reviewRequired = false;

    // 1. Quran Integrity
    const editionOk = Boolean(proj.edition_approved) && Boolean(proj.edition_active);
    if (!editionOk) blocked = true;
    checks.push({
      code: 'QURAN_EDITION',
      label: 'Canonical Quran Edition',
      passed: editionOk,
      detail: editionOk ? `Edition ${proj.edition_id} verified.` : 'Edition is not approved.',
    });

    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT qw.id AS word_id
       FROM project_verses pv
       INNER JOIN quran_ayahs qa ON qa.edition_id = ? AND qa.surah_number = pv.surah_number AND qa.ayah_number = pv.ayah_number
       INNER JOIN quran_words qw ON qw.ayah_id = qa.id
       WHERE pv.project_id = ?
       ORDER BY pv.sequence_order ASC, qw.word_position ASC`,
      [proj.edition_id, projectId],
    );
    const wordIds = wordRows.map((w) => Number(w.word_id));
    if (wordIds.length === 0) blocked = true;
    checks.push({
      code: 'CANONICAL_WORDS',
      label: 'Canonical Word Sequence',
      passed: wordIds.length > 0,
      detail: wordIds.length > 0 ? `${wordIds.length} canonical words loaded.` : 'No canonical words.',
    });

    // 2. Audio & Reading Compatibility
    let recOk = false;
    let recDurationMs = 0;
    if (proj.recitation_id) {
      const [recRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT reading, duration_ms, license_type FROM recitations WHERE id = ?',
        [proj.recitation_id],
      );
      if (recRows.length > 0) {
        recDurationMs = Number(recRows[0].duration_ms);
        recOk = String(recRows[0].reading) === String(proj.edition_reading) && recDurationMs > 0;
      }
    }
    if (!recOk) blocked = true;
    checks.push({
      code: 'AUDIO_VALID',
      label: 'Recitation & Qira\'at Compatibility',
      passed: recOk,
      detail: recOk ? `Recitation verified (${(recDurationMs / 1000).toFixed(1)}s).` : 'Missing or incompatible recitation.',
    });

    // 3. Synchronization Check
    const [alignRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, status FROM alignment_jobs WHERE project_id = ? ORDER BY created_at DESC LIMIT 1',
      [projectId],
    );
    let syncOk = false;
    let syncDetail = 'No alignment job found.';
    if (alignRows.length > 0) {
      const [tRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT word_id, start_ms, end_ms FROM word_timings WHERE alignment_job_id = ? ORDER BY id ASC',
        [alignRows[0].id],
      );
      const seqCheck = validateTimingSequence(
        tRows.map((t) => ({ wordId: Number(t.word_id), startMs: Number(t.start_ms), endMs: Number(t.end_ms) })),
        wordIds,
        recDurationMs,
      );
      if (!seqCheck.valid) {
        blocked = true;
        syncDetail = seqCheck.reason ?? 'Timing sequence invalid.';
      } else if (alignRows[0].status !== 'approved') {
        reviewRequired = true;
        syncDetail = `Alignment status is "${alignRows[0].status}" (human approval required).`;
      } else {
        syncOk = true;
        syncDetail = 'Approved word timings verified.';
      }
    } else {
      blocked = true;
    }
    checks.push({
      code: 'SYNC_VERIFIED',
      label: 'Word Synchronization',
      passed: syncOk,
      detail: syncDetail,
    });

    // 4. Design & Video Settings
    const videoOk =
      ['9:16', '1:1', '16:9'].includes(aspectRatio) &&
      ['720p', '1080p', '1440p', '2160p'].includes(resolution) &&
      [24, 30, 60].includes(fps) &&
      Boolean(proj.template_id);
    if (!videoOk) blocked = true;
    checks.push({
      code: 'DESIGN_VIDEO_SETTINGS',
      label: 'Template & Video Output Settings',
      passed: videoOk,
      detail: videoOk
        ? `${aspectRatio} • ${resolution} • ${fps} FPS • MP4 (H.264/AAC)`
        : 'Missing template or unsupported output settings.',
    });

    const state: ExportValidationResult['state'] = blocked
      ? 'BLOCKED'
      : reviewRequired
        ? 'REVIEW_REQUIRED'
        : 'READY';

    const result: ExportValidationResult = {
      state,
      checks,
      summaryMessage:
        state === 'READY'
          ? 'All Quran integrity, audio, synchronization, and design checks passed. Ready to render MP4.'
          : state === 'REVIEW_REQUIRED'
            ? 'Human review of alignment is required before final export.'
            : 'Mandatory Quran integrity or technical checks failed. Export is blocked.',
    };

    res.json(result);
  } catch (err) {
    next(err);
  }
});
