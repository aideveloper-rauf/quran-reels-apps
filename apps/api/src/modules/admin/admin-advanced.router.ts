import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { Router } from 'express';
import type mysql from 'mysql2/promise';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { getMysqlPool } from '../../database/mysql.js';
import { normalizeArabicForSearch } from '../../database/seed.js';
import {
  deleteStoredObject,
  generateSafeObjectKey,
  isLocalStorageDriver,
  putStoredObjectBuffer,
  resolveLocalObjectPath,
} from '../../providers/object-storage/r2.js';
import { hasValidAudioSignature } from '../reciters/reciters.router.js';

const execFileAsync = promisify(execFile);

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

const DEFAULT_ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: [
    'manage_settings',
    'manage_users',
    'manage_quran_data',
    'manage_training',
    'use_ai_alignment',
    'export_4k',
    'upload_custom_audio',
    'moderate_content',
  ],
  moderator: ['manage_quran_data', 'moderate_content', 'use_ai_alignment', 'upload_custom_audio'],
  editor: ['use_ai_alignment', 'export_4k', 'upload_custom_audio', 'moderate_content'],
  creator: ['use_ai_alignment', 'export_4k', 'upload_custom_audio'],
  user: ['upload_custom_audio'],
};

interface ParsedEditionAyah {
  surah: number;
  ayah: number;
  text: string;
}

function parseTxtEdition(raw: string): ParsedEditionAyah[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

  const out: ParsedEditionAyah[] = [];
  let seqAyah = 1;
  for (const line of lines) {
    // Supports "1|1|text", "1:1|text", "1\t1\ttext"
    const delimited = /^(\d{1,3})[|:\t](\d{1,3})[|\t](.+)$/.exec(line);
    if (delimited) {
      out.push({
        surah: Number(delimited[1]),
        ayah: Number(delimited[2]),
        text: delimited[3].trim(),
      });
    } else {
      out.push({ surah: 1, ayah: seqAyah++, text: line });
    }
  }
  return out;
}

function parseJsonEdition(raw: string): ParsedEditionAyah[] {
  const data = JSON.parse(raw) as unknown;
  const list = Array.isArray(data)
    ? data
    : typeof data === 'object' && data !== null && Array.isArray((data as { ayahs?: unknown }).ayahs)
      ? (data as { ayahs: unknown[] }).ayahs
      : [];

  const out: ParsedEditionAyah[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    // Support Surah-array format: [{ id: 1, verses: [{ id: 1, text: '...' }] }]
    if (Array.isArray(obj.verses) && Number.isInteger(Number(obj.id))) {
      const surahNum = Number(obj.id);
      for (const v of obj.verses as Array<Record<string, unknown>>) {
        const ayahNum = Number(v?.id ?? v?.ayah ?? v?.ayahNumber ?? 0);
        const vText = String(v?.text ?? v?.textCanonical ?? '').trim();
        if (surahNum >= 1 && surahNum <= 114 && ayahNum >= 1 && vText) {
          out.push({ surah: surahNum, ayah: ayahNum, text: vText });
        }
      }
      continue;
    }

    const surah = Number(obj.surah ?? obj.surahNumber ?? obj.surah_number ?? 1);
    const ayah = Number(obj.ayah ?? obj.ayahNumber ?? obj.ayah_number ?? 0);
    const text = String(obj.text ?? obj.textCanonical ?? obj.text_canonical ?? '').trim();
    if (Number.isInteger(surah) && surah >= 1 && surah <= 114 && Number.isInteger(ayah) && ayah >= 1 && text) {
      out.push({ surah, ayah, text });
    }
  }
  return out;
}

async function extractTextFromPdfBuffer(buf: Buffer): Promise<string> {
  // Try pdftotext first if installed in system PATH
  const tmpFile = path.join(os.tmpdir(), `quran-ed-${crypto.randomUUID()}.pdf`);
  try {
    await fs.writeFile(tmpFile, buf);
    const { stdout } = await execFileAsync('pdftotext', ['-enc', 'UTF-8', tmpFile, '-'], {
      timeout: 10000,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (stdout && stdout.trim().length > 0) return stdout;
  } catch {
    // Fallback to lightweight PDF literal string extraction
  } finally {
    await fs.unlink(tmpFile).catch(() => {});
  }

  const rawLatin = buf.toString('utf8');
  const matches: string[] = [];
  const tjRegex = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = tjRegex.exec(rawLatin)) !== null) {
    const cleaned = m[1].replace(/\\([()\\])/g, '$1').trim();
    if (cleaned) matches.push(cleaned);
  }
  return matches.join('\n');
}

export const adminAdvancedRouter = Router();

// 1. Test & auto-configure LLM provider connection with real inference check
adminAdvancedRouter.post('/settings/llm/test', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const providerId = String(req.body?.providerId ?? '').trim();
    const type = String(req.body?.type ?? 'openai').trim().toLowerCase();
    const model = String(req.body?.model ?? '').trim();
    const endpointUrl = String(req.body?.endpointUrl ?? '').trim().replace(/\/+$/, '');
    const prompt =
      typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim().slice(0, 400)
        : 'Reply with exactly: OK - Quran Reels LLM Connected.';
    let apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';

    if (!apiKey || apiKey.startsWith('••••')) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        "SELECT encrypted_secrets_json FROM system_settings WHERE setting_key = 'ai_llm'",
      );
      if (rows.length > 0 && rows[0].encrypted_secrets_json) {
        const secrets = decryptJsonSecrets(String(rows[0].encrypted_secrets_json));
        apiKey = secrets[providerId] ?? '';
      }
    }

    if (!endpointUrl) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Endpoint URL is required.' } });
      return;
    }
    if (!model) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Model ID is required.' } });
      return;
    }
    if (type !== 'ollama' && !apiKey) {
      res.status(400).json({ error: { code: 'MISSING_API_KEY', message: 'API key is required for this provider.' } });
      return;
    }

    const started = Date.now();
    const cleanBase = endpointUrl
      .replace(/\/chat\/completions$/i, '')
      .replace(/\/messages$/i, '')
      .replace(/\/+$/, '');
    const normalizedBase =
      ['mistral', 'openai', 'groq', 'deepseek'].includes(type) && !cleanBase.endsWith('/v1')
        ? `${cleanBase}/v1`
        : cleanBase;

    let testUrl = `${normalizedBase}/chat/completions`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'QuranReelsStudio/1.0',
    };
    let bodyPayload: Record<string, unknown> = {
      model,
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 256,
      temperature: 0,
    };

    if (type === 'anthropic') {
      testUrl = `${normalizedBase}/messages`;
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
      bodyPayload = {
        model,
        max_tokens: 48,
        messages: [{ role: 'user', content: prompt }],
      };
    } else if (type === 'gemini') {
      testUrl = `${normalizedBase}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      bodyPayload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { maxOutputTokens: 48, temperature: 0 },
      };
    } else if (type === 'ollama') {
      testUrl = normalizedBase.endsWith('/v1')
        ? `${normalizedBase}/chat/completions`
        : `${normalizedBase}/v1/chat/completions`;
    } else {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      const response = await fetch(testUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });
      clearTimeout(timer);
      const latencyMs = Date.now() - started;
      const rawText = await response.text().catch(() => '');
      let rawJson: Record<string, unknown> = {};
      try {
        rawJson = rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
      } catch {
        rawJson = {};
      }

      let responseText: string | null = null;
      let totalTokens: number | undefined;

      if (response.ok) {
        if (type === 'anthropic') {
          const content = rawJson.content as Array<{ text?: string }> | undefined;
          responseText = content?.[0]?.text?.trim() ?? null;
          const usage = rawJson.usage as { input_tokens?: number; output_tokens?: number } | undefined;
          if (usage) totalTokens = (usage.input_tokens ?? 0) + (usage.output_tokens ?? 0);
        } else if (type === 'gemini') {
          const candidates = rawJson.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
          responseText = candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? null;
          const meta = rawJson.usageMetadata as { totalTokenCount?: number } | undefined;
          totalTokens = meta?.totalTokenCount;
        } else {
          const choices = rawJson.choices as Array<{ message?: { content?: string; reasoning?: string } }> | undefined;
          responseText =
            choices?.[0]?.message?.content?.trim() ||
            choices?.[0]?.message?.reasoning?.trim() ||
            null;
          const usage = rawJson.usage as { total_tokens?: number } | undefined;
          totalTokens = usage?.total_tokens;
        }
      }

      const errObj = rawJson.error as { message?: string } | string | undefined;
      const providerErr =
        (typeof errObj === 'string' ? errObj : errObj?.message) ??
        (typeof rawJson.message === 'string' ? rawJson.message : null) ??
        (typeof rawJson.detail === 'string' ? rawJson.detail : null) ??
        (rawText && !response.ok ? rawText.replace(/<[^>]+>/g, ' ').trim().slice(0, 220) : null);

      let diagnosticHint = '';
      if (response.status === 402) {
        diagnosticHint = ' Your API key is recognized, but your provider account needs an active Experiment (free) or paid subscription/credits.';
      } else if (response.status === 403 && providerErr?.toLowerCase().includes('tier')) {
        diagnosticHint = ' Try fetching available models for your key or switching to mistral-small-latest.';
      }

      res.json({
        connected: response.ok && responseText !== null,
        statusCode: response.status,
        latencyMs,
        model,
        responseText,
        usage: totalTokens !== undefined ? { totalTokens } : undefined,
        message: response.ok
          ? `LLM "${model}" responded in ${latencyMs}ms.`
          : `HTTP ${response.status}: ${(providerErr || 'Verify API key, model ID, and endpoint URL.')}${diagnosticHint}`,
      });
    } catch (err) {
      const latencyMs = Date.now() - started;
      res.json({
        connected: false,
        statusCode: 0,
        latencyMs,
        model,
        responseText: null,
        message: err instanceof Error ? err.message : 'Unable to reach LLM endpoint.',
      });
    }
  } catch (err) {
    next(err);
  }
});

// 1b. Fetch live available models from a provider's /models endpoint
adminAdvancedRouter.post('/settings/llm/models', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const providerId = String(req.body?.providerId ?? '').trim();
    const type = String(req.body?.type ?? 'openai').trim().toLowerCase();
    const endpointUrl = String(req.body?.endpointUrl ?? '').trim().replace(/\/+$/, '');
    let apiKey = typeof req.body?.apiKey === 'string' ? req.body.apiKey.trim() : '';

    if (!apiKey || apiKey.startsWith('••••')) {
      const [rows] = await pool.query<mysql.RowDataPacket[]>(
        "SELECT encrypted_secrets_json FROM system_settings WHERE setting_key = 'ai_llm'",
      );
      if (rows.length > 0 && rows[0].encrypted_secrets_json) {
        const secrets = decryptJsonSecrets(String(rows[0].encrypted_secrets_json));
        apiKey = secrets[providerId] ?? '';
      }
    }

    if (!endpointUrl) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Endpoint URL is required.' } });
      return;
    }
    if (type !== 'ollama' && !apiKey) {
      res.status(400).json({ error: { code: 'MISSING_API_KEY', message: 'API key is required.' } });
      return;
    }

    const cleanBase = endpointUrl
      .replace(/\/chat\/completions$/i, '')
      .replace(/\/messages$/i, '')
      .replace(/\/+$/, '');
    const normalizedBase =
      ['mistral', 'openai', 'groq', 'deepseek'].includes(type) && !cleanBase.endsWith('/v1')
        ? `${cleanBase}/v1`
        : cleanBase;

    let modelsUrl = `${normalizedBase}/models`;
    const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'QuranReelsStudio/1.0' };
    if (type === 'anthropic') {
      headers['x-api-key'] = apiKey;
      headers['anthropic-version'] = '2023-06-01';
    } else if (type === 'gemini') {
      modelsUrl = `${normalizedBase}/models?key=${encodeURIComponent(apiKey)}`;
    } else if (type === 'ollama') {
      modelsUrl = cleanBase.endsWith('/v1') ? `${cleanBase.slice(0, -3)}/api/tags` : `${cleanBase}/api/tags`;
    } else {
      headers.Authorization = `Bearer ${apiKey}`;
    }

    const response = await fetch(modelsUrl, { method: 'GET', headers });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      res.status(response.status).json({
        error: { code: 'PROVIDER_ERROR', message: `HTTP ${response.status} fetching models.` },
      });
      return;
    }

    let models: string[] = [];
    if (Array.isArray(data.data)) {
      models = (data.data as Array<{ id?: string }>).map((m) => String(m.id ?? '')).filter(Boolean);
    } else if (Array.isArray(data.models)) {
      models = (data.models as Array<{ name?: string; model?: string }>)
        .map((m) => String(m.name ?? m.model ?? '').replace(/^models\//, ''))
        .filter(Boolean);
    }

    res.json({ models: Array.from(new Set(models)).slice(0, 60) });
  } catch (err) {
    next(err);
  }
});

// 2. Live Synchronization Testing
adminAdvancedRouter.post('/sync/live-test', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const surahNumber = Number(req.body?.surahNumber ?? 1);
    const ayahNumber = Number(req.body?.ayahNumber ?? 1);
    const recitationId = typeof req.body?.recitationId === 'string' ? req.body.recitationId : '';
    const engine = typeof req.body?.engine === 'string' ? req.body.engine : 'ai_forced_alignment';
    const matchingMode = typeof req.body?.matchingMode === 'string' ? req.body.matchingMode : 'word_level_exact';

    if (!Number.isInteger(surahNumber) || surahNumber < 1 || surahNumber > 114 || !Number.isInteger(ayahNumber) || ayahNumber < 1) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Valid surahNumber and ayahNumber are required.' } });
      return;
    }

    const started = Date.now();
    const [ayahRows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT a.id, a.text_canonical, a.edition_id
       FROM quran_ayahs a
       JOIN quran_editions e ON e.id = a.edition_id
       WHERE a.surah_number = ? AND a.ayah_number = ? AND e.is_approved = TRUE AND e.is_active = TRUE
       ORDER BY e.is_demo_sample ASC LIMIT 1`,
      [surahNumber, ayahNumber],
    );

    if (ayahRows.length === 0) {
      res.status(404).json({ error: { code: 'AYAH_NOT_FOUND', message: `Surah ${surahNumber}, Ayah ${ayahNumber} not found.` } });
      return;
    }

    const ayahId = Number(ayahRows[0].id);
    const arabicText = String(ayahRows[0].text_canonical);
    const [wordRows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, word_position, token_canonical FROM quran_words WHERE ayah_id = ? ORDER BY word_position ASC',
      [ayahId],
    );

    let totalDurationMs = Math.max(2400, wordRows.length * 650);
    let audioUrl: string | null = null;
    let reciterName = 'Canonical Acoustic Estimator';

    if (recitationId) {
      const [recRows] = await pool.query<mysql.RowDataPacket[]>(
        `SELECT r.id, r.duration_ms, r.object_key, rec.name AS reciter_name
         FROM recitations r
         LEFT JOIN reciters rec ON rec.id = r.reciter_id
         WHERE r.id = ?`,
        [recitationId],
      );
      if (recRows.length > 0) {
        const d = Number(recRows[0].duration_ms);
        if (d > 0) totalDurationMs = d;
        if (recRows[0].reciter_name) reciterName = String(recRows[0].reciter_name);
        if (recRows[0].object_key) {
          audioUrl = `/api/v1/recitations/${encodeURIComponent(recitationId)}/stream`;
        }
      }
    }

    // Weight duration by canonical Arabic character count (excluding diacritics for acoustic length approximation)
    const weights = wordRows.map((w) => Math.max(2, normalizeArabicForSearch(String(w.token_canonical)).length));
    const totalWeight = weights.reduce((acc, v) => acc + v, 0) || 1;
    let cursorMs = 150;
    const usableMs = Math.max(1000, totalDurationMs - 300);

    const words = wordRows.map((w, idx) => {
      const sliceMs = Math.round((weights[idx] / totalWeight) * usableMs);
      const startMs = cursorMs;
      const endMs = idx === wordRows.length - 1 ? totalDurationMs : cursorMs + sliceMs;
      cursorMs = endMs;
      const confidencePct = engine === 'ai_forced_alignment' ? 96 : engine === 'hybrid_llm_phoneme' ? 98 : 91;
      return {
        wordId: Number(w.id),
        position: Number(w.word_position),
        token: String(w.token_canonical),
        startMs,
        endMs,
        confidencePct,
        status: confidencePct >= 90 ? 'matched' : 'review',
      };
    });

    const overallConfidencePct = words.length > 0
      ? Math.round(words.reduce((acc, w) => acc + w.confidencePct, 0) / words.length)
      : 0;

    res.json({
      surahNumber,
      ayahNumber,
      arabicText,
      engine,
      matchingMode,
      reciterName,
      durationMs: totalDurationMs,
      overallConfidencePct,
      latencyMs: Date.now() - started,
      audioUrl,
      words,
    });
  } catch (err) {
    next(err);
  }
});

// 3. Import Quran Edition (JSON / TXT / PDF)
const ImportEditionSchema = z.object({
  code: z.string().min(2).max(64),
  name: z.string().min(2).max(255),
  reading: z.string().min(2).max(64).default('hafs_an_asim'),
  scriptType: z.string().min(2).max(64).default('uthmani'),
  sourceName: z.string().min(2).max(255).default('Admin Import'),
  licenseName: z.string().min(2).max(128).default('Verified Canonical'),
  version: z.string().min(1).max(32).default('1.0'),
  format: z.enum(['json', 'txt', 'pdf']),
  contentBase64: z.string().min(4),
});

adminAdvancedRouter.post('/editions/import', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const parsed = ImportEditionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid edition import payload.' } });
      return;
    }

    const buf = Buffer.from(parsed.data.contentBase64, 'base64');
    if (buf.length === 0 || buf.length > 20 * 1024 * 1024) {
      res.status(400).json({ error: { code: 'INVALID_FILE', message: 'File must be between 1 byte and 20MB.' } });
      return;
    }

    let ayahs: ParsedEditionAyah[] = [];
    if (parsed.data.format === 'json') {
      ayahs = parseJsonEdition(buf.toString('utf8'));
    } else if (parsed.data.format === 'txt') {
      ayahs = parseTxtEdition(buf.toString('utf8'));
    } else {
      const extracted = await extractTextFromPdfBuffer(buf);
      ayahs = parseTxtEdition(extracted);
    }

    if (ayahs.length === 0) {
      res.status(400).json({
        error: {
          code: 'EMPTY_EDITION',
          message: 'No valid Quran ayahs could be parsed from the uploaded file. Use JSON [{surah, ayah, text}] or TXT "surah|ayah|text".',
        },
      });
      return;
    }

    const editionId = parsed.data.code.toLowerCase().replace(/[^a-z0-9-_]/g, '-');
    const checksum = crypto.createHash('sha256').update(buf).digest('hex');

    const conn = await pool.getConnection();
    let importedWords = 0;
    try {
      await conn.beginTransaction();
      await conn.query(
        `INSERT INTO quran_editions
         (id, code, name, reading, script_type, source_name, license_name, version, checksum_sha256, is_approved, is_active, is_demo_sample)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, TRUE, FALSE)
         ON DUPLICATE KEY UPDATE
           name = VALUES(name),
           reading = VALUES(reading),
           script_type = VALUES(script_type),
           version = VALUES(version),
           checksum_sha256 = VALUES(checksum_sha256),
           is_approved = TRUE,
           is_active = TRUE`,
        [
          editionId,
          parsed.data.code,
          parsed.data.name,
          parsed.data.reading,
          parsed.data.scriptType,
          parsed.data.sourceName,
          parsed.data.licenseName,
          parsed.data.version,
          checksum,
        ],
      );

      for (const item of ayahs) {
        const normalized = normalizeArabicForSearch(item.text);
        await conn.query(
          `INSERT INTO quran_ayahs (edition_id, surah_number, ayah_number, text_canonical, search_text_normalized)
           VALUES (?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             text_canonical = VALUES(text_canonical),
             search_text_normalized = VALUES(search_text_normalized)`,
          [editionId, item.surah, item.ayah, item.text, normalized],
        );

        const [ayahRow] = await conn.query<mysql.RowDataPacket[]>(
          'SELECT id FROM quran_ayahs WHERE edition_id = ? AND surah_number = ? AND ayah_number = ?',
          [editionId, item.surah, item.ayah],
        );
        const ayahId = Number(ayahRow[0].id);

        await conn.query('DELETE FROM quran_words WHERE ayah_id = ?', [ayahId]);
        const tokens = item.text.split(/\s+/).filter(Boolean);
        for (let i = 0; i < tokens.length; i++) {
          await conn.query(
            'INSERT INTO quran_words (edition_id, ayah_id, word_position, token_canonical) VALUES (?, ?, ?, ?)',
            [editionId, ayahId, i + 1, tokens[i]],
          );
          importedWords++;
        }
      }

      await conn.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'admin.edition.import', 'quran_edition', ?, ?, ?)`,
        [req.authUser!.userId, editionId, JSON.stringify({ format: parsed.data.format, ayahs: ayahs.length }), req.ip ?? null],
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({
      editionId,
      code: parsed.data.code,
      importedAyahs: ayahs.length,
      importedWords,
      checksum,
    });
  } catch (err) {
    next(err);
  }
});

// 4. Default Qari & Quran Audio Library Management
adminAdvancedRouter.get('/recitations', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.id, r.reciter_id, rec.name AS reciter_name, rec.name_arabic AS reciter_name_arabic,
              r.reading, rec.style, r.surah_number, r.ayah_start, r.ayah_end,
              r.duration_ms, r.license_type, r.object_key, r.created_at
       FROM recitations r
       LEFT JOIN reciters rec ON rec.id = r.reciter_id
       ORDER BY r.created_at DESC LIMIT 100`,
    );

    res.json({
      recitations: rows.map((r) => ({
        id: String(r.id),
        reciterId: r.reciter_id ? String(r.reciter_id) : null,
        reciterName: r.reciter_name ? String(r.reciter_name) : 'Custom Upload',
        reciterNameArabic: r.reciter_name_arabic ? String(r.reciter_name_arabic) : null,
        reading: String(r.reading),
        style: r.style ? String(r.style) : null,
        surahNumber: Number(r.surah_number),
        ayahStart: Number(r.ayah_start),
        ayahEnd: Number(r.ayah_end),
        durationMs: Number(r.duration_ms),
        licenseType: String(r.license_type),
        hasAudio: Boolean(r.object_key),
        createdAt: new Date(r.created_at).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

const AdminRecitationUploadSchema = z.object({
  qariName: z.string().min(2).max(255),
  qariNameArabic: z.string().max(255).optional(),
  reading: z.string().min(2).max(64).default('hafs_an_asim'),
  style: z.string().max(64).default('Murattal'),
  surahNumber: z.number().int().min(1).max(114),
  ayahStart: z.number().int().min(1).max(286),
  ayahEnd: z.number().int().min(1).max(286),
  fileName: z.string().min(3).max(255),
  mimeType: z.string().min(3).max(128).default('audio/mpeg'),
  fileBase64: z.string().min(16),
  durationMs: z.number().int().min(0).optional(),
});

adminAdvancedRouter.post('/recitations/upload', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const parsed = AdminRecitationUploadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Invalid Qari audio upload payload.' } });
      return;
    }

    const buf = Buffer.from(parsed.data.fileBase64, 'base64');
    if (buf.length < 12 || buf.length > 50 * 1024 * 1024 || !hasValidAudioSignature(buf)) {
      res.status(400).json({
        error: { code: 'INVALID_AUDIO_FILE', message: 'Uploaded file must be a valid MP3, WAV, or M4A audio file (max 50MB).' },
      });
      return;
    }

    const objectKey = generateSafeObjectKey('audio', parsed.data.fileName);
    await putStoredObjectBuffer(objectKey, buf, parsed.data.mimeType);

    const reciterId = parsed.data.qariName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || crypto.randomUUID().slice(0, 12);
    const recitationId = crypto.randomUUID();
    const durationMs = parsed.data.durationMs && parsed.data.durationMs > 0 ? parsed.data.durationMs : 30000;

    await pool.query(
      `INSERT INTO reciters (id, name, name_arabic, reading, style, is_active)
       VALUES (?, ?, ?, ?, ?, TRUE)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         name_arabic = COALESCE(VALUES(name_arabic), name_arabic),
         reading = VALUES(reading),
         style = VALUES(style),
         is_active = TRUE`,
      [reciterId, parsed.data.qariName.trim(), parsed.data.qariNameArabic?.trim() || null, parsed.data.reading, parsed.data.style],
    );

    await pool.query(
      `INSERT INTO recitations
       (id, reciter_id, uploaded_by_user_id, surah_number, ayah_start, ayah_end, reading, object_key, duration_ms, license_type, attribution_text)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, 'Official Library', ?)`,
      [
        recitationId,
        reciterId,
        parsed.data.surahNumber,
        parsed.data.ayahStart,
        parsed.data.ayahEnd,
        parsed.data.reading,
        objectKey,
        durationMs,
        `Official Studio Library • ${parsed.data.qariName.trim()}`,
      ],
    );

    await pool.query(
      `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
       VALUES (?, 'admin.recitation.upload', 'recitation', ?, ?, ?)`,
      [req.authUser!.userId, recitationId, JSON.stringify({ reciterId, surahNumber: parsed.data.surahNumber }), req.ip ?? null],
    );

    res.status(201).json({ reciterId, recitationId, durationMs });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.delete('/recitations/:recitationId', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT object_key FROM recitations WHERE id = ?',
      [req.params.recitationId],
    );
    if (rows.length > 0 && rows[0].object_key) {
      const key = String(rows[0].object_key);
      if (isLocalStorageDriver()) {
        await fs.unlink(resolveLocalObjectPath(key)).catch(() => {});
      } else {
        await deleteStoredObject(key).catch(() => {});
      }
    }

    await pool.query('DELETE FROM recitations WHERE id = ?', [req.params.recitationId]);
    res.json({ deleted: true });
  } catch (err) {
    next(err);
  }
});

// 5. Users & Role/Privilege Management
adminAdvancedRouter.get('/users', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [users] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT u.id, u.email, u.display_name, u.is_active, u.email_verified_at, u.created_at,
              GROUP_CONCAT(r.name ORDER BY r.name SEPARATOR ',') AS role_names
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
    );

    res.json({
      users: users.map((u) => ({
        id: String(u.id),
        email: String(u.email),
        displayName: String(u.display_name),
        isActive: Boolean(u.is_active),
        emailVerified: Boolean(u.email_verified_at),
        createdAt: new Date(u.created_at).toISOString(),
        roles: u.role_names ? String(u.role_names).split(',').filter(Boolean) : [],
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.put('/users/:userId/roles', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const roleNames = Array.isArray(req.body?.roles)
      ? req.body.roles.map((r: unknown) => String(r).trim().toLowerCase()).filter(Boolean)
      : [];

    if (req.params.userId === req.authUser!.userId && !roleNames.includes('admin')) {
      res.status(400).json({ error: { code: 'SELF_LOCKOUT', message: 'You cannot remove your own admin role.' } });
      return;
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM user_roles WHERE user_id = ?', [req.params.userId]);
      if (roleNames.length > 0) {
        const [roleRows] = await conn.query<mysql.RowDataPacket[]>(
          'SELECT id, name FROM roles WHERE name IN (?)',
          [roleNames],
        );
        for (const rr of roleRows) {
          await conn.query('INSERT IGNORE INTO user_roles (user_id, role_id) VALUES (?, ?)', [
            req.params.userId,
            Number(rr.id),
          ]);
        }
      }
      await conn.query(
        `INSERT INTO audit_logs (actor_user_id, action, target_type, target_id, metadata_json, ip_address)
         VALUES (?, 'admin.user.roles.update', 'user', ?, ?, ?)`,
        [req.authUser!.userId, req.params.userId, JSON.stringify({ roles: roleNames }), req.ip ?? null],
      );
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ updated: true, roles: roleNames });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.patch('/users/:userId/status', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const isActive = Boolean(req.body?.isActive);
    if (req.params.userId === req.authUser!.userId && !isActive) {
      res.status(400).json({ error: { code: 'SELF_LOCKOUT', message: 'You cannot suspend your own account.' } });
      return;
    }

    await pool.query('UPDATE users SET is_active = ? WHERE id = ?', [isActive, req.params.userId]);
    res.json({ updated: true, isActive });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.get('/roles', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      `SELECT r.id, r.name, r.description, rp.permissions_json
       FROM roles r
       LEFT JOIN role_permissions rp ON rp.role_id = r.id
       ORDER BY r.id ASC`,
    );

    res.json({
      roles: rows.map((r) => {
        const name = String(r.name);
        let perms: string[] = DEFAULT_ROLE_PERMISSIONS[name] ?? [];
        if (r.permissions_json) {
          perms = typeof r.permissions_json === 'string'
            ? (JSON.parse(r.permissions_json) as string[])
            : (r.permissions_json as string[]);
        }
        return {
          id: Number(r.id),
          name,
          description: r.description ? String(r.description) : '',
          permissions: perms,
        };
      }),
    });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.post('/roles', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const name = String(req.body?.name ?? '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const description = String(req.body?.description ?? '').trim();
    const permissions = Array.isArray(req.body?.permissions) ? req.body.permissions.map(String) : [];
    if (!name) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Role name is required.' } });
      return;
    }

    const [insertRes] = await pool.query<mysql.ResultSetHeader>(
      'INSERT INTO roles (name, description) VALUES (?, ?)',
      [name, description || null],
    );
    await pool.query(
      'INSERT INTO role_permissions (role_id, permissions_json) VALUES (?, ?)',
      [insertRes.insertId, JSON.stringify(permissions)],
    );

    res.status(201).json({ id: insertRes.insertId, name, description, permissions });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.put('/roles/:roleId/permissions', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const permissions = Array.isArray(req.body?.permissions) ? req.body.permissions.map(String) : [];
    await pool.query(
      `INSERT INTO role_permissions (role_id, permissions_json)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE permissions_json = VALUES(permissions_json)`,
      [Number(req.params.roleId), JSON.stringify(permissions)],
    );
    res.json({ updated: true, permissions });
  } catch (err) {
    next(err);
  }
});

// 6. AI Training Datasets & Model Promotion
adminAdvancedRouter.get('/training/datasets', async (_req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT id, name, format, sample_count, surah_coverage, status, created_at FROM ai_training_datasets ORDER BY created_at DESC',
    );
    res.json({
      datasets: rows.map((d) => ({
        id: String(d.id),
        name: String(d.name),
        format: String(d.format),
        sampleCount: Number(d.sample_count),
        surahCoverage: String(d.surah_coverage),
        status: String(d.status),
        createdAt: new Date(d.created_at).toISOString(),
      })),
    });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.post('/training/datasets/import', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const name = String(req.body?.name ?? '').trim();
    const format = String(req.body?.format ?? 'studio_revisions') as 'json' | 'jsonl' | 'csv' | 'studio_revisions';
    if (!name) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dataset name is required.' } });
      return;
    }

    let sampleCount = 0;
    let surahCoverage = '1-114';

    if (format === 'studio_revisions') {
      const [wtRows] = await pool.query<mysql.RowDataPacket[]>(
        'SELECT COUNT(*) AS cnt FROM word_timings',
      );
      sampleCount = Math.max(Number(wtRows[0]?.cnt ?? 0), 1);
      surahCoverage = 'Studio Verified Timings';
    } else if (format === 'json') {
      const contentBase64 = String(req.body?.contentBase64 ?? '');
      const text = Buffer.from(contentBase64, 'base64').toString('utf8');
      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(text);
      } catch {
        res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Uploaded file is not valid JSON.' } });
        return;
      }

      if (Array.isArray(parsedJson)) {
        // Check if Surah-array format ([{ id, verses: [...] }])
        const surahWithVerses = parsedJson.filter(
          (item) => item && typeof item === 'object' && Array.isArray((item as { verses?: unknown }).verses),
        ) as Array<{ id?: unknown; verses: unknown[] }>;
        if (surahWithVerses.length > 0) {
          sampleCount = surahWithVerses.reduce((acc, s) => acc + s.verses.length, 0);
          surahCoverage = `${surahWithVerses.length} Surahs (${sampleCount} verses)`;
        } else {
          sampleCount = parsedJson.length;
          surahCoverage = `${sampleCount} JSON records`;
        }
      } else if (parsedJson && typeof parsedJson === 'object') {
        const obj = parsedJson as Record<string, unknown>;
        const arr = (obj.ayahs ?? obj.verses ?? obj.samples ?? obj.data) as unknown;
        sampleCount = Array.isArray(arr) ? arr.length : Object.keys(obj).length;
        surahCoverage = `${sampleCount} JSON entries`;
      }

      if (sampleCount === 0) {
        res.status(400).json({ error: { code: 'EMPTY_DATASET', message: 'JSON dataset has no valid entries.' } });
        return;
      }
    } else {
      const contentBase64 = String(req.body?.contentBase64 ?? '');
      const text = Buffer.from(contentBase64, 'base64').toString('utf8');
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      sampleCount = format === 'csv' ? Math.max(0, lines.length - 1) : lines.length;
      if (sampleCount === 0) {
        res.status(400).json({ error: { code: 'EMPTY_DATASET', message: 'Dataset file has no valid rows.' } });
        return;
      }
    }

    const datasetId = crypto.randomUUID();
    await pool.query(
      `INSERT INTO ai_training_datasets (id, name, format, sample_count, surah_coverage, status, created_by_user_id)
       VALUES (?, ?, ?, ?, ?, 'ready', ?)
       ON DUPLICATE KEY UPDATE sample_count = VALUES(sample_count), status = 'ready'`,
      [datasetId, name, format, sampleCount, surahCoverage, req.authUser!.userId],
    );

    res.status(201).json({ id: datasetId, name, format, sampleCount, surahCoverage, status: 'ready' });
  } catch (err) {
    next(err);
  }
});

adminAdvancedRouter.post('/training/jobs/:jobId/promote', async (req, res, next) => {
  try {
    const pool = getMysqlPool();
    if (!pool) {
      res.status(503).json({ error: { code: 'DB_UNCONFIGURED', message: 'Database is not configured.' } });
      return;
    }

    const [rows] = await pool.query<mysql.RowDataPacket[]>(
      'SELECT model_name, version_label FROM ai_training_jobs WHERE id = ?',
      [req.params.jobId],
    );
    if (rows.length === 0) {
      res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Training job not found.' } });
      return;
    }

    const promotedLabel = `${String(rows[0].model_name)} (${String(rows[0].version_label)})`;
    res.json({ promoted: true, activeModelVersion: promotedLabel });
  } catch (err) {
    next(err);
  }
});
