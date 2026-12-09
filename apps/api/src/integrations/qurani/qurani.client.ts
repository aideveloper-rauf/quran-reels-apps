/**
 * Low-level HTTP client for the free Qurani.ai (QuranHub by Misraj AI) General APIs.
 *
 * Server-to-server only — the browser never calls Qurani.ai directly. This layer adds:
 *  - a byte-bounded in-memory TTL/LRU cache (serves stale data when the provider is down),
 *  - an optional shared MySQL tier (content_cache) so cached content survives restarts,
 *  - in-flight request de-duplication (one upstream call per key at a time),
 *  - per-request timeout and a single retry on 502/503/504/network errors,
 *  - a circuit breaker so a provider outage doesn't slow every request down,
 *  - the release gate (disabled in production until written permission is recorded).
 *
 * Provider envelope: { code: number, status: 'OK' | 'Error', data: unknown }.
 */
import { env } from '../../config/env.js';
import { MysqlContentCache, type PersistentCache } from './content-cache.store.js';

export const QURANI_PROVIDER = {
  name: 'Qurani.ai — QuranHub API by Misraj AI',
  url: 'https://qurani.ai',
  termsUrl: 'https://qurani.ai/en/terms',
} as const;

export type FetchLike = (input: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{
  status: number;
  ok: boolean;
  text(): Promise<string>;
}>;

export class QuraniProviderError extends Error {
  constructor(
    public readonly code:
      | 'PROVIDER_DISABLED'
      | 'PROVIDER_CIRCUIT_OPEN'
      | 'PROVIDER_TIMEOUT'
      | 'PROVIDER_UNAVAILABLE'
      | 'PROVIDER_NOT_FOUND'
      | 'PROVIDER_BAD_REQUEST'
      | 'NUMBERING_DIFFERS'
      | 'PROVIDER_INVALID_RESPONSE',
    public readonly httpStatus: number,
    message: string,
  ) {
    super(message);
    this.name = 'QuraniProviderError';
  }
}

interface CacheEntry {
  value: unknown;
  bytes: number;
  storedAt: number;
  expiresAt: number;
}

/** Map-ordered LRU bounded by approximate JSON byte size. Expired entries are kept for stale fallback. */
export class TtlLruCache {
  private readonly map = new Map<string, CacheEntry>();
  private totalBytes = 0;
  hits = 0;
  misses = 0;

  constructor(
    private readonly maxBytes: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: string): { value: unknown; fresh: boolean; storedAt: number } | null {
    const entry = this.map.get(key);
    if (!entry) return null;
    // Refresh recency.
    this.map.delete(key);
    this.map.set(key, entry);
    return { value: entry.value, fresh: entry.expiresAt > this.now(), storedAt: entry.storedAt };
  }

  set(key: string, value: unknown, bytes: number, ttlMs: number): void {
    // Never let a single oversized payload flush the whole cache.
    if (bytes > this.maxBytes / 4) return;
    const existing = this.map.get(key);
    if (existing) {
      this.totalBytes -= existing.bytes;
      this.map.delete(key);
    }
    const now = this.now();
    this.map.set(key, { value, bytes, storedAt: now, expiresAt: now + ttlMs });
    this.totalBytes += bytes;
    while (this.totalBytes > this.maxBytes && this.map.size > 0) {
      const oldestKey = this.map.keys().next().value as string;
      const oldest = this.map.get(oldestKey)!;
      this.totalBytes -= oldest.bytes;
      this.map.delete(oldestKey);
    }
  }

  stats() {
    return { entries: this.map.size, bytes: this.totalBytes, hits: this.hits, misses: this.misses };
  }

  clear() {
    this.map.clear();
    this.totalBytes = 0;
  }
}

export interface QuraniClientOptions {
  baseUrl: string;
  timeoutMs: number;
  cacheMaxBytes: number;
  enabled: boolean;
  disabledReason: string | null;
  fetchImpl?: FetchLike;
  now?: () => number;
  retryDelayMs?: number;
  /** Second-tier cache shared across processes and restarts (MySQL in production code). */
  persistent?: PersistentCache | null;
}

export interface QuraniGetResult {
  data: unknown;
  cached: boolean;
  fetchedAt: string;
}

const FAILURE_THRESHOLD = 5;
const CIRCUIT_OPEN_MS = 60_000;

export class QuraniClient {
  readonly cache: TtlLruCache;
  private readonly inflight = new Map<string, Promise<QuraniGetResult>>();
  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;
  lastError: string | null = null;
  lastLatencyMs: number | null = null;

  constructor(private readonly opts: QuraniClientOptions) {
    this.cache = new TtlLruCache(opts.cacheMaxBytes, opts.now);
  }

  get enabled() {
    return this.opts.enabled;
  }

  get disabledReason() {
    return this.opts.disabledReason;
  }

  get persistentStats() {
    const p = this.opts.persistent;
    return { enabled: Boolean(p?.enabled), hits: p?.hits ?? 0 };
  }

  get baseUrl() {
    return this.opts.baseUrl;
  }

  isCircuitOpen(): boolean {
    return this.circuitOpenUntil > this.now();
  }

  private now() {
    return (this.opts.now ?? Date.now)();
  }

  /**
   * GET `path` (relative to the base URL, already URL-encoded) and return the envelope's `data`.
   * Lookup order: memory → shared MySQL tier → provider. Cached for `ttlMs`. On provider failure
   * a stale copy from either tier is returned when available.
   */
  async get(path: string, ttlMs: number): Promise<QuraniGetResult> {
    if (!this.opts.enabled) {
      throw new QuraniProviderError('PROVIDER_DISABLED', 503, this.opts.disabledReason ?? 'Qurani.ai integration is disabled.');
    }

    const key = path;
    const hit = this.cache.get(key);
    if (hit?.fresh) {
      this.cache.hits++;
      return { data: hit.value, cached: true, fetchedAt: new Date(hit.storedAt).toISOString() };
    }
    this.cache.misses++;

    const pending = this.inflight.get(key);
    if (pending) return pending;

    const promise = (async () => {
      let stale: { value: unknown; storedAt: number } | null = hit ? { value: hit.value, storedAt: hit.storedAt } : null;

      const persistent = this.opts.persistent;
      if (persistent?.enabled) {
        const row = await persistent.get(key);
        if (row && row.expiresAt > this.now()) {
          persistent.hits++;
          const json = JSON.stringify(row.value);
          this.cache.set(key, row.value, json.length * 2, row.expiresAt - this.now());
          return { data: row.value, cached: true, fetchedAt: new Date(row.storedAt).toISOString() };
        }
        if (row && (!stale || row.storedAt > stale.storedAt)) stale = { value: row.value, storedAt: row.storedAt };
      }

      try {
        const data = await this.fetchWithBreaker(path);
        const json = JSON.stringify(data);
        const now = this.now();
        this.cache.set(key, data, json.length * 2, ttlMs);
        if (persistent?.enabled) void persistent.set(key, data, json, ttlMs, now);
        return { data, cached: false, fetchedAt: new Date(now).toISOString() };
      } catch (err) {
        const retriable =
          err instanceof QuraniProviderError &&
          ['PROVIDER_UNAVAILABLE', 'PROVIDER_TIMEOUT', 'PROVIDER_CIRCUIT_OPEN', 'PROVIDER_INVALID_RESPONSE'].includes(err.code);
        if (retriable && stale) {
          return { data: stale.value, cached: true, fetchedAt: new Date(stale.storedAt).toISOString() };
        }
        throw err;
      } finally {
        this.inflight.delete(key);
      }
    })();
    this.inflight.set(key, promise);
    return promise;
  }

  private async fetchWithBreaker(path: string): Promise<unknown> {
    if (this.isCircuitOpen()) {
      throw new QuraniProviderError('PROVIDER_CIRCUIT_OPEN', 503, 'Qurani.ai is temporarily unavailable. Please try again shortly.');
    }
    try {
      let result: unknown;
      try {
        result = await this.fetchOnce(path);
      } catch (err) {
        if (err instanceof QuraniProviderError && (err.code === 'PROVIDER_UNAVAILABLE' || err.code === 'PROVIDER_TIMEOUT')) {
          await new Promise((r) => setTimeout(r, this.opts.retryDelayMs ?? 250));
          result = await this.fetchOnce(path);
        } else {
          throw err;
        }
      }
      this.consecutiveFailures = 0;
      this.lastError = null;
      return result;
    } catch (err) {
      if (
        err instanceof QuraniProviderError &&
        (err.code === 'PROVIDER_UNAVAILABLE' || err.code === 'PROVIDER_TIMEOUT' || err.code === 'PROVIDER_INVALID_RESPONSE')
      ) {
        this.consecutiveFailures++;
        this.lastError = `${err.code}: ${err.message}`;
        if (this.consecutiveFailures >= FAILURE_THRESHOLD) {
          this.circuitOpenUntil = this.now() + CIRCUIT_OPEN_MS;
          this.consecutiveFailures = 0;
        }
      }
      throw err;
    }
  }

  private async fetchOnce(path: string): Promise<unknown> {
    const fetchImpl: FetchLike = this.opts.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
    const url = `${this.opts.baseUrl.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.opts.timeoutMs);
    const started = this.now();
    let status: number;
    let body: string;
    try {
      const res = await fetchImpl(url, { signal: controller.signal, headers: { Accept: 'application/json' } });
      status = res.status;
      body = await res.text();
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        throw new QuraniProviderError('PROVIDER_TIMEOUT', 504, 'Qurani.ai did not respond in time.');
      }
      throw new QuraniProviderError('PROVIDER_UNAVAILABLE', 502, 'Could not reach Qurani.ai.');
    } finally {
      clearTimeout(timer);
      this.lastLatencyMs = this.now() - started;
    }

    if (status >= 500) {
      throw new QuraniProviderError('PROVIDER_UNAVAILABLE', 502, `Qurani.ai returned HTTP ${status}.`);
    }

    let envelope: { code?: unknown; status?: unknown; data?: unknown };
    try {
      envelope = JSON.parse(body) as typeof envelope;
    } catch {
      if (status === 404) throw new QuraniProviderError('PROVIDER_NOT_FOUND', 404, 'Not found at Qurani.ai.');
      throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, 'Qurani.ai returned a non-JSON response.');
    }

    const code = typeof envelope.code === 'number' ? envelope.code : status;
    if (code === 200 && envelope.status === 'OK' && envelope.data !== undefined) {
      return envelope.data;
    }
    const providerMessage = typeof envelope.data === 'string' ? envelope.data.replace(/^Something wrong happened:\s*/i, '') : '';
    if (code === 404 || /not found/i.test(providerMessage)) {
      throw new QuraniProviderError('PROVIDER_NOT_FOUND', 404, providerMessage || 'Not found at Qurani.ai.');
    }
    if (code >= 400 && code < 500) {
      throw new QuraniProviderError('PROVIDER_BAD_REQUEST', 400, providerMessage || 'Qurani.ai rejected the request.');
    }
    throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, 'Unexpected response from Qurani.ai.');
  }
}

function resolveGate(): { enabled: boolean; reason: string | null } {
  if (env.QURANI_ENABLED !== 'true') {
    return { enabled: false, reason: 'Qurani.ai integration is turned off (QURANI_ENABLED=false).' };
  }
  if (env.NODE_ENV === 'production' && env.QURANI_ALLOW_PRODUCTION !== 'true') {
    return {
      enabled: false,
      reason: 'Qurani.ai content is switched off in production (QURANI_ALLOW_PRODUCTION=false).',
    };
  }
  return { enabled: true, reason: null };
}

let singleton: QuraniClient | null = null;

export function getQuraniClient(): QuraniClient {
  if (!singleton) {
    const gate = resolveGate();
    singleton = new QuraniClient({
      baseUrl: env.QURANI_API_BASE_URL,
      timeoutMs: env.QURANI_TIMEOUT_MS,
      cacheMaxBytes: env.QURANI_CACHE_MAX_MB * 1024 * 1024,
      enabled: gate.enabled,
      disabledReason: gate.reason,
      persistent: new MysqlContentCache('qurani.ai'),
    });
  }
  return singleton;
}

/** Test hook: replace the process-wide client (e.g. with a mocked fetch). */
export function setQuraniClientForTests(client: QuraniClient | null): void {
  singleton = client;
}
