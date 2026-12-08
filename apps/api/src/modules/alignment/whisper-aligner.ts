import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type mysql from 'mysql2/promise';
import { env } from '../../config/env.js';
import { resolveMediaBin } from '../../lib/media-bin.js';
import { normalizeArabicForSearch } from '../../database/seed.js';

const execFileAsync = promisify(execFile);

function decryptSecrets(payload: string | null): Record<string, string> {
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

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[n];
}

function similarity(aRaw: string, bRaw: string): number {
  const a = normalizeArabicForSearch(aRaw).replace(/[^\u0600-\u06FF]/g, '');
  const b = normalizeArabicForSearch(bRaw).replace(/[^\u0600-\u06FF]/g, '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  return Math.max(0, 1 - levenshtein(a, b) / maxLen);
}

async function getWhisperCompatibleProvider(pool: mysql.Pool): Promise<{
  provider: 'groq' | 'openai';
  apiKey: string;
  endpointUrl: string;
  model: string;
} | null> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT value_json, encrypted_secrets_json FROM system_settings WHERE setting_key = 'ai_llm' LIMIT 1",
  );
  if (rows.length === 0) return null;

  const val =
    typeof rows[0].value_json === 'string'
      ? (JSON.parse(rows[0].value_json) as { providers?: Array<Record<string, unknown>> })
      : ((rows[0].value_json ?? {}) as { providers?: Array<Record<string, unknown>> });
  const secrets = decryptSecrets(rows[0].encrypted_secrets_json ? String(rows[0].encrypted_secrets_json) : null);

  const providers = Array.isArray(val.providers) ? val.providers : [];
  for (const preferred of ['groq', 'openai'] as const) {
    const match = providers.find(
      (p) => (String(p.id ?? '') === preferred || String(p.type ?? '') === preferred) && secrets[String(p.id ?? '')],
    );
    if (match) {
      const pid = String(match.id ?? preferred);
      const base = String(
        match.endpointUrl ?? (preferred === 'groq' ? 'https://api.groq.com/openai/v1' : 'https://api.openai.com/v1'),
      ).replace(/\/+$/, '');
      return {
        provider: preferred,
        apiKey: secrets[pid],
        endpointUrl: base.endsWith('/v1') ? base : `${base}/v1`,
        model: preferred === 'groq' ? 'whisper-large-v3-turbo' : 'whisper-1',
      };
    }
  }
  return null;
}

async function prepareAudioForWhisper(audioPath: string): Promise<{ buf: Buffer; fileName: string; cleanup?: () => Promise<void> }> {
  const stat = await fs.stat(audioPath);
  if (stat.size <= 24 * 1024 * 1024) {
    return { buf: await fs.readFile(audioPath), fileName: path.basename(audioPath) };
  }

  // Downsample >24MB audio to 16kHz mono 32kbps MP3 so it fits Groq/OpenAI 25MB limit
  const tmpOut = path.join(os.tmpdir(), `whisper-${crypto.randomUUID()}.mp3`);
  await execFileAsync(await resolveMediaBin('ffmpeg'), ['-y', '-v', 'error', '-i', audioPath, '-ac', '1', '-ar', '16000', '-b:a', '32k', tmpOut], {
    timeout: 30000,
  });
  return {
    buf: await fs.readFile(tmpOut),
    fileName: 'audio.mp3',
    cleanup: () => fs.unlink(tmpOut).catch(() => {}),
  };
}

export interface CanonicalWordInput {
  wordId: number;
  tokenCanonical: string;
}

export interface AlignedWordOutput {
  wordId: number;
  startMs: number;
  endMs: number;
  confidencePct: number;
}

export async function alignAudioWithWhisper(params: {
  pool: mysql.Pool;
  audioPath: string;
  audioDurationMs: number;
  words: CanonicalWordInput[];
  canonicalPrompt: string;
}): Promise<{ method: string; words: AlignedWordOutput[] } | null> {
  const creds = await getWhisperCompatibleProvider(params.pool);
  if (!creds) return null;

  const prepared = await prepareAudioForWhisper(params.audioPath).catch(() => null);
  if (!prepared) return null;

  try {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(prepared.buf)], { type: 'audio/mpeg' }), prepared.fileName);
    form.append('model', creds.model);
    form.append('language', 'ar');
    form.append('temperature', '0');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    if (params.canonicalPrompt) {
      form.append('prompt', params.canonicalPrompt.slice(0, 220));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const res = await fetch(`${creds.endpointUrl}/audio/transcriptions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.apiKey}` },
      body: form,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = (await res.json()) as {
      words?: Array<{ word?: string; start?: number; end?: number }>;
    };
    const spoken = (data.words ?? []).filter((w) => w.word && typeof w.start === 'number' && typeof w.end === 'number');
    if (spoken.length === 0) return null;

    // Monotonic greedy-DP alignment between canonical words and Whisper spoken words
    const n = params.words.length;
    const m = spoken.length;
    const anchors: Array<{ startMs: number; endMs: number; sim: number } | null> = Array(n).fill(null);

    let sIdx = 0;
    for (let cIdx = 0; cIdx < n && sIdx < m; cIdx++) {
      const lookahead = Math.min(m, sIdx + 4);
      let bestJ = -1;
      let bestSim = 0;
      for (let j = sIdx; j < lookahead; j++) {
        const sim = similarity(params.words[cIdx].tokenCanonical, String(spoken[j].word));
        if (sim > bestSim) {
          bestSim = sim;
          bestJ = j;
        }
      }
      if (bestJ !== -1 && bestSim >= 0.45) {
        anchors[cIdx] = {
          startMs: Math.max(0, Math.round(Number(spoken[bestJ].start) * 1000)),
          endMs: Math.min(params.audioDurationMs, Math.round(Number(spoken[bestJ].end) * 1000)),
          sim: bestSim,
        };
        sIdx = bestJ + 1;
      }
    }

    // Interpolate any unanchored canonical words smoothly between anchored neighbors
    const result: AlignedWordOutput[] = [];
    let i = 0;
    while (i < n) {
      if (anchors[i]) {
        const a = anchors[i]!;
        const prevEnd = result.length > 0 ? result[result.length - 1].endMs : 0;
        const startMs = Math.max(prevEnd, a.startMs);
        const endMs = Math.max(startMs + 80, a.endMs);
        result.push({
          wordId: params.words[i].wordId,
          startMs,
          endMs: Math.min(params.audioDurationMs, endMs),
          confidencePct: Math.round(78 + a.sim * 20),
        });
        i++;
      } else {
        let j = i;
        while (j < n && !anchors[j]) j++;
        const gapStart = result.length > 0 ? result[result.length - 1].endMs : 0;
        const gapEnd = j < n && anchors[j] ? Math.max(gapStart + (j - i) * 80, anchors[j]!.startMs) : params.audioDurationMs;
        const step = Math.max(60, Math.floor((gapEnd - gapStart) / (j - i)));
        for (let k = i; k < j; k++) {
          const s = gapStart + (k - i) * step;
          const e = k === j - 1 ? gapEnd : s + step;
          result.push({
            wordId: params.words[k].wordId,
            startMs: s,
            endMs: Math.min(params.audioDurationMs, Math.max(s + 50, e)),
            confidencePct: 82,
          });
        }
        i = j;
      }
    }

    return {
      method: `${creds.provider}-whisper-v3-forced-alignment`,
      words: result,
    };
  } catch {
    return null;
  } finally {
    if (prepared.cleanup) await prepared.cleanup();
  }
}
