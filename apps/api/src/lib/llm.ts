import type mysql from 'mysql2/promise';
import { decryptJsonSecrets } from './secrets.js';

/**
 * Minimal multi-provider chat client for the providers configured in Admin → AI / LLM
 * (system_settings 'ai_llm'). Providers are tried in routing-priority order; a failing provider
 * falls through to the next one. Keys never leave the server.
 */

interface ProviderConfig {
  id: string;
  type: string;
  model: string;
  endpointUrl: string;
  apiKey: string;
  priority: number;
}

export interface LlmResult {
  text: string;
  provider: string;
  model: string;
}

async function loadProviders(pool: mysql.Pool): Promise<ProviderConfig[]> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    "SELECT value_json, encrypted_secrets_json FROM system_settings WHERE setting_key = 'ai_llm' LIMIT 1",
  );
  if (rows.length === 0) return [];
  const value = (typeof rows[0].value_json === 'string' ? JSON.parse(rows[0].value_json) : rows[0].value_json ?? {}) as {
    providers?: Array<Record<string, unknown>>;
  };
  const secrets = decryptJsonSecrets(rows[0].encrypted_secrets_json ? String(rows[0].encrypted_secrets_json) : null);
  return (value.providers ?? [])
    .map((p, i) => ({
      id: String(p.id ?? ''),
      type: String(p.type ?? p.id ?? ''),
      model: String(p.model ?? ''),
      endpointUrl: String(p.endpointUrl ?? '').replace(/\/+$/, ''),
      apiKey: secrets[String(p.id ?? '')] ?? '',
      priority: Number(p.routingPriority ?? i + 1),
      active: p.active !== false,
    }))
    .filter((p) => p.active && p.model && p.endpointUrl && (p.apiKey || p.type === 'ollama'))
    .sort((a, b) => a.priority - b.priority);
}

export async function hasLlmProvider(pool: mysql.Pool): Promise<boolean> {
  return (await loadProviders(pool)).length > 0;
}

async function callProvider(p: ProviderConfig, system: string, user: string, timeoutMs: number): Promise<string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'QuranReelsStudio/1.0' };
  let url: string;
  let body: Record<string, unknown>;
  if (p.type === 'anthropic') {
    url = `${p.endpointUrl}/messages`;
    headers['x-api-key'] = p.apiKey;
    headers['anthropic-version'] = '2023-06-01';
    body = { model: p.model, max_tokens: 1400, system, messages: [{ role: 'user', content: user }] };
  } else if (p.type === 'gemini') {
    url = `${p.endpointUrl}/models/${encodeURIComponent(p.model)}:generateContent?key=${encodeURIComponent(p.apiKey)}`;
    body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ parts: [{ text: user }] }],
      generationConfig: { maxOutputTokens: 1400, temperature: 0.7, responseMimeType: 'application/json' },
    };
  } else {
    const base = ['openai', 'groq', 'mistral', 'deepseek'].includes(p.type) && !/\/v1(beta)?$/.test(p.endpointUrl) ? `${p.endpointUrl}/v1` : p.endpointUrl;
    url = p.type === 'ollama' && !base.endsWith('/v1') ? `${base}/v1/chat/completions` : `${base}/chat/completions`;
    if (p.apiKey) headers.Authorization = `Bearer ${p.apiKey}`;
    body = {
      model: p.model,
      temperature: 0.7,
      max_tokens: 1400,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    };
  }
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(timeoutMs) });
  const raw = (await res.json().catch(() => ({}))) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (!res.ok) throw new Error(`${p.id} HTTP ${res.status}: ${String(raw?.error?.message ?? raw?.error ?? '').slice(0, 160)}`);
  const text =
    p.type === 'anthropic'
      ? raw.content?.[0]?.text
      : p.type === 'gemini'
        ? raw.candidates?.[0]?.content?.parts?.map((x: { text?: string }) => x.text ?? '').join('')
        : raw.choices?.[0]?.message?.content;
  if (typeof text !== 'string' || !text.trim()) throw new Error(`${p.id}: empty response`);
  return text;
}

/** Runs the prompt on the first working provider. Throws if none is configured or all fail. */
export async function chatWithLlm(pool: mysql.Pool, system: string, user: string, timeoutMs = 30_000): Promise<LlmResult> {
  const providers = await loadProviders(pool);
  if (providers.length === 0) throw new Error('No AI provider is configured (Admin → AI / LLM).');
  const errors: string[] = [];
  for (const p of providers) {
    try {
      return { text: await callProvider(p, system, user, timeoutMs), provider: p.id, model: p.model };
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }
  throw new Error(`All AI providers failed: ${errors.join(' | ')}`);
}

/** Extracts the first JSON object from a model reply (tolerates ```json fences and prose). */
export function extractJsonObject(text: string): Record<string, unknown> | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(candidate.slice(start, end + 1));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
