/**
 * Public Islamic content for the website's sections (Daily Adhkar, Duas, Hadith, calendar, prayer
 * times, 99 Names, search). Provider keys live only on the server (/etc/quran-reels/content-apis.env)
 * and never reach browsers. Every answer is cached in memory and in MySQL (content_cache, migration
 * 012); when a provider is down the last good copy is served. Every response names its source.
 *
 * Quran text is never taken from these providers: search results that point at Quran verses are
 * shown by the website from our own verified text.
 */
import { Router, type Request, type Response } from 'express';
import { MysqlContentCache } from '../../integrations/qurani/content-cache.store.js';

type Provider = 'ummahapi' | 'hadithapi' | 'kalimat';

const SOURCES = {
  ummahapi: { name: 'UmmahAPI', url: 'https://ummahapi.com' },
  hadithapi: { name: 'HadithAPI', url: 'https://hadithapi.com' },
  kalimat: { name: 'Kalimat', url: 'https://www.kalimat.dev' },
} as const;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

class ContentError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

const memory = new Map<string, { value: unknown; expiresAt: number }>();
const persistent: Record<Provider, MysqlContentCache> = {
  ummahapi: new MysqlContentCache('ummahapi'),
  hadithapi: new MysqlContentCache('hadithapi'),
  kalimat: new MysqlContentCache('kalimat'),
};
const inflight = new Map<string, Promise<unknown>>();

function request(provider: Provider, path: string, params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const cacheKey = `${path}?${qs.toString()}`;
  const headers: Record<string, string> = { Accept: 'application/json', 'User-Agent': 'QuranStudio/1.0' };
  let base: string;
  if (provider === 'ummahapi') {
    base = 'https://ummahapi.com';
    if (process.env.UMMAHAPI_KEY) headers['X-API-Key'] = process.env.UMMAHAPI_KEY;
  } else if (provider === 'hadithapi') {
    base = 'https://hadithapi.com';
    const key = process.env.HADITHAPI_KEY;
    if (!key) throw new ContentError(503, 'SOURCE_NOT_CONFIGURED', 'Hadith are not available right now.');
    qs.set('apiKey', key); // HadithAPI only accepts the key in the query string; it stays server-side.
  } else {
    base = 'https://api.kalimat.dev';
    const key = process.env.KALIMAT_API_KEY;
    if (!key) throw new ContentError(503, 'SOURCE_NOT_CONFIGURED', 'Search is not available right now.');
    headers['X-Api-Key'] = key;
  }
  return { url: `${base}${path}?${qs.toString()}`, cacheKey, headers };
}

/** Fetch JSON from a provider through the two cache tiers; serves stale data if the provider fails. */
async function cached<T>(provider: Provider, path: string, params: Record<string, string | number | undefined>, ttlMs: number): Promise<T> {
  const { url, cacheKey, headers } = request(provider, path, params);
  const memKey = `${provider}:${cacheKey}`;
  const now = Date.now();
  const hit = memory.get(memKey);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const running = inflight.get(memKey);
  if (running) return running as Promise<T>;

  const job = (async () => {
    const stored = await persistent[provider].get(cacheKey);
    if (stored && stored.expiresAt > now) {
      memory.set(memKey, { value: stored.value, expiresAt: stored.expiresAt });
      return stored.value as T;
    }
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(10_000) });
      if (res.status === 404) throw new ContentError(404, 'NOT_FOUND', 'That item was not found.');
      if (!res.ok) throw new Error(`${provider} answered ${res.status}`);
      const value = (await res.json()) as T;
      const json = JSON.stringify(value);
      memory.set(memKey, { value, expiresAt: now + ttlMs });
      if (memory.size > 2000) memory.delete(memory.keys().next().value as string);
      void persistent[provider].set(cacheKey, value, json, ttlMs, now);
      return value;
    } catch (err) {
      if (err instanceof ContentError) throw err;
      if (stored) return stored.value as T; // provider down: last good copy
      console.warn('[content]', provider, (err as Error).message);
      throw new ContentError(502, 'SOURCE_UNAVAILABLE', 'This content is not available right now. Please try again shortly.');
    } finally {
      inflight.delete(memKey);
    }
  })();
  inflight.set(memKey, job);
  return job;
}

type Handler = (req: Request) => Promise<{ data: unknown; source: Provider | Provider[]; maxAge?: number }>;

function route(handler: Handler) {
  return async (req: Request, res: Response) => {
    try {
      const { data, source, maxAge = 3600 } = await handler(req);
      const sources = (Array.isArray(source) ? source : [source]).map((s) => SOURCES[s]);
      res.set('Cache-Control', `public, max-age=${maxAge}`);
      res.json({ data, sources });
    } catch (err) {
      const e = err instanceof ContentError ? err : new ContentError(500, 'CONTENT_ERROR', 'Something went wrong.');
      if (!(err instanceof ContentError)) console.error('[content]', err);
      res.status(e.status).json({ error: { code: e.code, message: e.message } });
    }
  };
}

const slug = (v: unknown, field: string) => {
  const s = String(v ?? '');
  if (!/^[a-z0-9_-]{1,60}$/.test(s)) throw new ContentError(400, 'INVALID_INPUT', `Invalid ${field}.`);
  return s;
};
const intIn = (v: unknown, field: string, min: number, max: number, fallback?: number) => {
  if ((v === undefined || v === '') && fallback !== undefined) return fallback;
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new ContentError(400, 'INVALID_INPUT', `Invalid ${field}.`);
  return n;
};
const coord = (v: unknown, field: string, limit: number) => {
  const n = Number(v);
  if (!Number.isFinite(n) || Math.abs(n) > limit) throw new ContentError(400, 'INVALID_INPUT', `Invalid ${field}.`);
  return Math.round(n * 100) / 100; // about 1 km: enough for prayer times, better for caching and privacy
};
const dayOfYear = () => Math.floor((Date.now() - Date.UTC(new Date().getUTCFullYear(), 0, 0)) / DAY);

interface UmmahEnvelope<T> {
  success: boolean;
  data: T;
}
interface Dua {
  id: number;
  category: string;
  title: string;
  arabic: string;
  transliteration?: string;
  translation?: string;
  source?: string;
  reference?: string;
  repeat?: number;
  authenticity_note?: string | null;
}
interface DuaCategory {
  id: string;
  name: string;
  description?: string;
  count: number;
}

export const contentRouter = Router();

// ---------- Duas and adhkar ----------
contentRouter.get(
  '/duas',
  route(async () => {
    const r = await cached<UmmahEnvelope<{ total: number; categories: DuaCategory[] }>>('ummahapi', '/api/duas/categories', {}, 7 * DAY);
    return { data: r.data, source: 'ummahapi', maxAge: 6 * 3600 };
  }),
);
contentRouter.get(
  '/duas/:category',
  route(async (req) => {
    const id = slug(req.params.category, 'category');
    const r = await cached<UmmahEnvelope<{ category: DuaCategory; total: number; duas: Dua[] }>>('ummahapi', `/api/duas/category/${id}`, {}, 7 * DAY);
    return { data: r.data, source: 'ummahapi', maxAge: 6 * 3600 };
  }),
);
/** The same dua for everyone on a given day, rotating through every category. */
contentRouter.get(
  '/dua-of-the-day',
  route(async () => {
    const cats = (await cached<UmmahEnvelope<{ categories: DuaCategory[] }>>('ummahapi', '/api/duas/categories', {}, 7 * DAY)).data.categories;
    const all: DuaCategory[] = cats.filter((c) => c.count > 0);
    const total = all.reduce((s, c) => s + c.count, 0);
    let n = dayOfYear() % Math.max(1, total);
    const cat = all.find((c) => (n < c.count ? true : ((n -= c.count), false))) ?? all[0];
    const r = await cached<UmmahEnvelope<{ category: DuaCategory; duas: Dua[] }>>('ummahapi', `/api/duas/category/${cat.id}`, {}, 7 * DAY);
    return { data: { category: r.data.category, dua: r.data.duas[n % r.data.duas.length] }, source: 'ummahapi', maxAge: 1800 };
  }),
);

// ---------- 99 Names, calendar, prayer times ----------
contentRouter.get(
  '/names',
  route(async () => {
    const r = await cached<UmmahEnvelope<unknown>>('ummahapi', '/api/asma-ul-husna', {}, 30 * DAY);
    return { data: r.data, source: 'ummahapi', maxAge: 86400 };
  }),
);
contentRouter.get(
  '/calendar',
  route(async () => {
    const r = await cached<UmmahEnvelope<unknown>>('ummahapi', '/api/islamic-events', {}, 3 * HOUR);
    return { data: r.data, source: 'ummahapi', maxAge: 1800 };
  }),
);
contentRouter.get(
  '/prayer-times',
  route(async (req) => {
    const lat = coord(req.query.lat, 'latitude', 90);
    const lng = coord(req.query.lng, 'longitude', 180);
    const [times, qibla] = await Promise.all([
      cached<UmmahEnvelope<unknown>>('ummahapi', '/api/prayer-times', { lat, lng }, 3 * HOUR),
      cached<UmmahEnvelope<unknown>>('ummahapi', '/api/qibla', { lat, lng }, 30 * DAY),
    ]);
    return { data: { prayer: times.data, qibla: qibla.data }, source: 'ummahapi', maxAge: 900 };
  }),
);

// ---------- Hadith ----------
contentRouter.get(
  '/hadith/books',
  route(async () => {
    const r = await cached<{ books: unknown[] }>('hadithapi', '/api/books', {}, 7 * DAY);
    return { data: r.books, source: 'hadithapi', maxAge: 86400 };
  }),
);
contentRouter.get(
  '/hadith/daily',
  route(async () => {
    // Imam an-Nawawi's forty hadith (42 in total), one a day.
    const n = (dayOfYear() % 42) + 1;
    const r = await cached<UmmahEnvelope<unknown>>('ummahapi', `/api/hadith/nawawi/${n}`, {}, 30 * DAY);
    return { data: r.data, source: 'ummahapi', maxAge: 1800 };
  }),
);
contentRouter.get(
  '/hadith/:book/chapters',
  route(async (req) => {
    const book = slug(req.params.book, 'book');
    const r = await cached<{ chapters: unknown[] }>('hadithapi', `/api/${book}/chapters`, {}, 7 * DAY);
    return { data: r.chapters, source: 'hadithapi', maxAge: 86400 };
  }),
);
contentRouter.get(
  '/hadith/:book',
  route(async (req) => {
    const book = slug(req.params.book, 'book');
    const chapter = req.query.chapter ? intIn(req.query.chapter, 'chapter', 0, 5000) : undefined;
    const page = intIn(req.query.page, 'page', 1, 5000, 1);
    const status = typeof req.query.status === 'string' && /^(Sahih|Hasan|Da`eef)$/.test(req.query.status) ? req.query.status : undefined;
    const r = await cached<{ hadiths: { data: unknown[]; current_page: number; last_page: number; total: number; per_page: number } }>(
      'hadithapi',
      '/api/hadiths',
      { book, chapter, page, paginate: 10, status },
      7 * DAY,
    );
    const h = r.hadiths;
    return { data: { hadiths: h.data, page: h.current_page, lastPage: h.last_page, total: h.total }, source: 'hadithapi', maxAge: 86400 };
  }),
);

// ---------- Search (Quran meaning search and hadith) ----------
contentRouter.get(
  '/search',
  route(async (req) => {
    const q = String(req.query.q ?? '').trim().slice(0, 200);
    if (q.length < 2) throw new ContentError(400, 'INVALID_QUERY', 'Enter at least two characters.');
    const type = req.query.type === 'hadith' ? 'sunnah' : req.query.type === 'azkar' ? 'azkar' : 'quran';
    const pick = (v: unknown, allowed: string[]) =>
      String(v ?? '')
        .split(',')
        .filter((x) => allowed.includes(x))
        .join(',') || undefined;
    const book = type === 'sunnah' ? pick(req.query.book, ['bukhari', 'muslim', 'abudaud', 'tirmizi', 'nesai', 'ibnmaja']) : undefined;
    const grade = type === 'sunnah' ? pick(req.query.grade, ['sahih', 'hasan', 'daif', 'munkar', 'maudu', 'other']) : undefined;
    const start = intIn(req.query.start, 'start', 0, 500, 0);
    const r = await cached<{ data: { results: unknown[]; total_results_num: number } }>(
      'kalimat',
      '/api/v2/search',
      { query: q, numResults: 15, start, getText: 'true', getMetadata: type === 'sunnah' ? 'true' : undefined, userLang: 'en', contentType: type, hadithSourceBook: book, hadithGrade: grade },
      DAY,
    );
    return { data: r.data, source: 'kalimat', maxAge: 3600 };
  }),
);
