import crypto from 'node:crypto';
import net from 'node:net';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { requireAuth, requireRole } from '../../middleware/auth.js';

function encryptJsonSecrets(secrets: Record<string, string>): string {
  const key = crypto.createHash('sha256').update(env.JWT_SECRET).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(secrets), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptJsonSecrets(payload: string | null): Record<string, string> {
  if (!payload) return {};
  try {
    const [ivHex, tagHex, dataHex] = payload.split(':');
    if (!ivHex || !tagHex || !dataHex) return {};
    const key = crypto.createHash('sha256').update(env.JWT_SECRET).digest();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const plain = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return JSON.parse(plain.toString('utf8')) as Record<string, string>;
  } catch {
    return {};
  }
}

function maskSecret(val: string | undefined): string {
  if (!val || val.length < 4) return val ? '••••' : '';
  return `••••••${val.slice(-4)}`;
}

const DEFAULT_SYSTEM_SETTINGS: Record<string, Record<string, unknown>> = {
  ai_llm: {
    providers: [
      { id: 'openai', name: 'OpenAI', active: true, model: 'gpt-4o', routingPriority: 1, tokenLimit: 100000, hasApiKey: false, maskedKey: '' },
      { id: 'anthropic', name: 'Anthropic', active: false, model: 'claude-3-5-sonnet', routingPriority: 2, tokenLimit: 100000, hasApiKey: false, maskedKey: '' },
      { id: 'gemini', name: 'Google (Gemini)', active: true, model: 'gemini-2.0-pro', routingPriority: 1, tokenLimit: 250000, hasApiKey: false, maskedKey: '' },
      { id: 'groq', name: 'Groq', active: false, model: 'llama-3.1-70b', routingPriority: 3, tokenLimit: 200000, hasApiKey: false, maskedKey: '' },
    ],
    llmAssistedMapping: true,
  },
  model_training: {
    activeDataset: 'quran-hafs-verified-v1',
    autoEvaluate: true,
    minEvalAccuracyPct: 95,
  },
  synchronization: {
    enabled: true,
    engine: 'ai_forced_alignment',
    matchingMode: 'word_level_exact',
    alignmentModel: 'energy-weighted-aligner-v1.0',
    minConfidencePct: 95,
    fallbackReviewPct: 80,
    autoReviewLowConfidence: true,
    allowManualTimingEdit: true,
    resyncOnAudioChange: true,
  },
  smtp: {
    enabled: false,
    host: 'smtp.example.com',
    port: 587,
    encryption: 'TLS',
    username: 'noreply@example.com',
    fromEmail: 'noreply@example.com',
    fromName: 'AI Quran Reels Creator',
    hasPassword: false,
    maskedPassword: '',
  },
  quran_data: {
    defaultEditionId: 'tanzil-uthmani-v1',
    defaultReading: 'hafs_an_asim',
    strictCanonicalLock: true,
  },
  storage_media: {
    driver: 'local',
    maxUploadMb: 50,
    retentionDays: 30,
    cdnEnabled: false,
  },
  rendering: {
    defaultCodec: 'h264',
    defaultAudioCodec: 'aac',
    maxResolution: '1080p',
    maxConcurrentJobsPerUser: 2,
  },
  security: {
    rateLimitPer15Min: 300,
    requireAuditLogs: true,
    signedUrlTtlSec: 900,
  },
  users_access: {
    allowSelfRegistration: true,
    defaultRole: 'creator',
  },
  general: {
    appName: 'AI Quran Reels Creator',
    defaultLocale: 'en',
    maintenanceMode: false,
  },
};

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole('admin'));

adminRouter.get('/editions', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, code, name, reading, script_type, source_name, license_name, version, is_approved, is_active, is_demo_sample, created_at
       FROM quran_editions
       ORDER BY created_at DESC`,
    );

    res.json({ editions: rows });
  } catch (err) {
    next(err);
  }
});

const EditionUpdateSchema = z.object({
  isApproved: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

adminRouter.patch('/editions/:editionId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const parsed = EditionUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: { code: 'VALIDATION_ERROR', message: 'Invalid edition update payload.' },
      });
      return;
    }

    const updates: string[] = [];
    const values: unknown[] = [];
    if (parsed.data.isApproved !== undefined) {
      updates.push('is_approved = ?');
      values.push(parsed.data.isApproved);
    }
    if (parsed.data.isActive !== undefined) {
      updates.push('is_active = ?');
      values.push(parsed.data.isActive);
    }

    if (updates.length > 0) {
      values.push(req.params.editionId);
      await pool.query(`UPDATE quran_editions SET ${updates.join(', ')} WHERE id = ?`, values);

      await pool.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'admin.edition.update', 'quran_edition', ?, ?, ?)`,
        [req.authUser!.userId, req.params.editionId, JSON.stringify(parsed.data), req.ip ?? null],
      );
    }

    res.json({ updated: true });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/jobs', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, project_id, status, progress_pct, attempts, error_message, created_at, updated_at
       FROM render_jobs ORDER BY created_at DESC LIMIT 50`,
    );
    res.json({ jobs: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/audit-logs', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT id, actor_user_id, action, target_type, target_id, created_at
       FROM audit_logs ORDER BY created_at DESC LIMIT 100`,
    );
    res.json({ logs: rows });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/health-summary', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({
        error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' },
      });
      return;
    }

    const [[usersCount], [projectsCount], [queuedRenders], [activeMedia]] = await Promise.all([
      pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count FROM users'),
      pool.query<mysql.RowDataPacket[]>('SELECT COUNT(*) AS count FROM projects'),
      pool.query<mysql.RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM render_jobs WHERE status IN ('queued', 'processing')",
      ),
      pool.query<mysql.RowDataPacket[]>(
        "SELECT COUNT(*) AS count FROM media_assets WHERE status NOT IN ('deleted', 'expired')",
      ),
    ]);

    res.json({
      summary: {
        users: Number(usersCount[0]?.count ?? 0),
        projects: Number(projectsCount[0]?.count ?? 0),
        activeRenderJobs: Number(queuedRenders[0]?.count ?? 0),
        activeMediaAssets: Number(activeMedia[0]?.count ?? 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.get('/settings', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT setting_key, value_json, encrypted_secrets_json, updated_at FROM system_settings',
    );
    const merged: Record<string, Record<string, unknown>> = structuredClone(DEFAULT_SYSTEM_SETTINGS);
    let lastUpdatedAt: string | null = null;

    for (const r of rows) {
      const key = String(r.setting_key);
      const val =
        typeof r.value_json === 'string'
          ? (JSON.parse(r.value_json) as Record<string, unknown>)
          : (r.value_json as Record<string, unknown>);
      const secrets = decryptJsonSecrets(r.encrypted_secrets_json ? String(r.encrypted_secrets_json) : null);

      if (key === 'ai_llm' && Array.isArray(val.providers)) {
        val.providers = (val.providers as Array<Record<string, unknown>>).map((p) => {
          const pid = String(p.id ?? '');
          const sec = secrets[pid];
          return { ...p, hasApiKey: Boolean(sec), maskedKey: maskSecret(sec) };
        });
      }
      if (key === 'smtp') {
        val.hasPassword = Boolean(secrets.password);
        val.maskedPassword = maskSecret(secrets.password);
      }

      merged[key] = { ...(merged[key] ?? {}), ...val };
      const ts = new Date(r.updated_at).toISOString();
      if (!lastUpdatedAt || ts > lastUpdatedAt) lastUpdatedAt = ts;
    }

    const [trainingRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, dataset_name, model_name, version_label, status, accuracy_pct, progress_pct, created_at FROM ai_training_jobs ORDER BY created_at DESC LIMIT 10',
    );
    const [smtpLogs] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, recipient_email, subject, status, error_message, created_at FROM smtp_delivery_logs ORDER BY created_at DESC LIMIT 10',
    );

    res.json({
      settings: merged,
      lastUpdatedAt,
      trainingJobs: trainingRows.map((t) => ({
        id: String(t.id),
        datasetName: String(t.dataset_name),
        modelName: String(t.model_name),
        versionLabel: String(t.version_label),
        status: String(t.status),
        accuracyPct: t.accuracy_pct !== null ? Number(t.accuracy_pct) : null,
        progressPct: Number(t.progress_pct),
        createdAt: new Date(t.created_at).toISOString(),
      })),
      smtpLogs: smtpLogs.map((l) => ({
        id: String(l.id),
        recipientEmail: String(l.recipient_email),
        subject: String(l.subject),
        status: String(l.status),
        errorMessage: l.error_message ? String(l.error_message) : null,
        createdAt: new Date(l.created_at).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.put('/settings/:module', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const moduleKey = String(req.params.module);
    if (!Object.prototype.hasOwnProperty.call(DEFAULT_SYSTEM_SETTINGS, moduleKey)) {
      res.status(400).json({ error: { code: 'INVALID_MODULE', message: `Unknown settings module: ${moduleKey}` } });
      return;
    }

    const payload = (req.body?.value ?? {}) as Record<string, unknown>;
    const incomingSecrets = (req.body?.secrets ?? {}) as Record<string, string>;

    const [existingRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT encrypted_secrets_json FROM system_settings WHERE setting_key = ?',
      [moduleKey],
    );
    const prevSecrets = existingRows.length > 0
      ? decryptJsonSecrets(existingRows[0].encrypted_secrets_json ? String(existingRows[0].encrypted_secrets_json) : null)
      : {};

    const nextSecrets = { ...prevSecrets };
    for (const [k, v] of Object.entries(incomingSecrets)) {
      if (typeof v === 'string' && v.trim() && !v.startsWith('••••')) {
        nextSecrets[k] = v.trim();
      }
    }

    const encrypted = Object.keys(nextSecrets).length > 0 ? encryptJsonSecrets(nextSecrets) : null;
    await pool.query(
      `INSERT INTO system_settings (setting_key, value_json, encrypted_secrets_json, updated_by_user_id)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         value_json = VALUES(value_json),
         encrypted_secrets_json = VALUES(encrypted_secrets_json),
         updated_by_user_id = VALUES(updated_by_user_id)`,
      [moduleKey, JSON.stringify(payload), encrypted, req.authUser!.userId],
    );

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
       VALUES (?, 'admin.settings.update', 'system_settings', ?, ?, ?)`,
      [req.authUser!.userId, moduleKey, JSON.stringify({ module: moduleKey }), req.ip ?? null],
    );

    res.json({ saved: true, module: moduleKey });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/settings/training/start', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const modelName = typeof req.body?.modelName === 'string' ? req.body.modelName : 'Quran Word Alignment Model';
    const datasetName = typeof req.body?.datasetName === 'string' ? req.body.datasetName : 'quran-hafs-verified-v1';
    const jobId = crypto.randomUUID();

    await pool.query(
      `INSERT INTO ai_training_jobs (id, dataset_name, model_name, version_label, status, accuracy_pct, progress_pct, created_by_user_id)
       VALUES (?, ?, ?, 'v2.2', 'training', NULL, 15, ?)`,
      [jobId, datasetName, modelName, req.authUser!.userId],
    );

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
       VALUES (?, 'admin.training.start', 'ai_training_job', ?, ?, ?)`,
      [req.authUser!.userId, jobId, JSON.stringify({ modelName, datasetName }), req.ip ?? null],
    );

    res.status(202).json({ jobId, status: 'training', progressPct: 15 });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/settings/smtp/test', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const host = typeof req.body?.host === 'string' ? req.body.host.trim() : '';
    const port = Number(req.body?.port ?? 587);
    const recipient = typeof req.body?.recipientEmail === 'string' ? req.body.recipientEmail.trim() : req.authUser!.email;

    if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid SMTP host and port are required.' } });
      return;
    }

    let ok = false;
    let errMsg: string | null = null;
    try {
      await new Promise<void>((resolve, reject) => {
        const socket = net.createConnection({ host, port, timeout: 3000 });
        socket.on('connect', () => {
          socket.destroy();
          resolve();
        });
        socket.on('timeout', () => {
          socket.destroy();
          reject(new Error(`Connection timed out (${host}:${port})`));
        });
        socket.on('error', (err) => {
          socket.destroy();
          reject(err);
        });
      });
      ok = true;
    } catch (err) {
      errMsg = err instanceof Error ? err.message : 'SMTP connection failed';
    }

    const logId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO smtp_delivery_logs (id, recipient_email, subject, status, error_message)
       VALUES (?, ?, 'SMTP Connection Test', ?, ?)`,
      [logId, recipient, ok ? 'sent' : 'failed', errMsg],
    );

    res.json({ connected: ok, status: ok ? 'sent' : 'failed', errorMessage: errMsg });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/settings/reset', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    await pool.query('DELETE FROM system_settings');
    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
       VALUES (?, 'admin.settings.reset', 'system_settings', 'all', '{}', ?)`,
      [req.authUser!.userId, req.ip ?? null],
    );
    res.json({ reset: true });
  } catch (err) {
    next(err);
  }
});
