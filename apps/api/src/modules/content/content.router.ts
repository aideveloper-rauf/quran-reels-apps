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

type Provider = 'ummahapi' | 'hadithapi' | 'kalimat' | 'hadithlib' | 'hadeethenc';

const SOURCES = {
  ummahapi: { name: 'UmmahAPI', url: 'https://ummahapi.com' },
  hadithapi: { name: 'HadithAPI', url: 'https://hadithapi.com' },
  kalimat: { name: 'Kalimat', url: 'https://www.kalimat.dev' },
  hadithlib: { name: 'hadith-api (public domain)', url: 'https://github.com/fawazahmed0/hadith-api' },
  hadeethenc: { name: 'HadeethEnc.com — Encyclopedia of Translated Prophetic Hadiths', url: 'https://hadeethenc.com' },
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
  hadithlib: new MysqlContentCache('hadithlib'),
  hadeethenc: new MysqlContentCache('hadeethenc'),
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
  } else if (provider === 'hadithlib') {
    base = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1'; // public domain, no key
  } else if (provider === 'hadeethenc') {
    base = 'https://hadeethenc.com/api/v1'; // republished unchanged with credit, per HadeethEnc's terms
  } else {
    base = 'https://api.kalimat.dev';
    const key = process.env.KALIMAT_API_KEY;
    if (!key) throw new ContentError(503, 'SOURCE_NOT_CONFIGURED', 'Search is not available right now.');
    headers['X-Api-Key'] = key;
  }
  const query = qs.toString();
  return { url: `${base}${path}${query ? `?${query}` : ''}`, cacheKey, headers };
}

/** Fetch JSON from a provider through the two cache tiers; serves stale data if the provider fails. */
export async function cached<T>(provider: Provider, path: string, params: Record<string, string | number | undefined>, ttlMs: number): Promise<T> {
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
    // One hadith by its number in the book ("123", "123a").
    const hadithNumber = typeof req.query.number === 'string' && /^[0-9]{1,5}[a-z]?$/i.test(req.query.number) ? req.query.number : undefined;
    const r = await cached<{ hadiths: { data: unknown[]; current_page: number; last_page: number; total: number; per_page: number } }>(
      'hadithapi',
      '/api/hadiths',
      hadithNumber ? { book, hadithNumber, paginate: 10 } : { book, chapter, page, paginate: 10, status },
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

// ---------- Hadith translations (hadith-api, public domain) ----------
/** Translations each collection has in hadith-api; Arabic is always there. */
const TRANSLATIONS: Record<string, string[]> = {
  bukhari: ['eng', 'urd', 'tam', 'ben', 'ind', 'tur', 'fra', 'rus'],
  muslim: ['eng', 'urd', 'tam', 'ben', 'ind', 'tur', 'fra', 'rus'],
  abudawud: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra', 'rus'],
  tirmidhi: ['eng', 'urd', 'ben', 'ind', 'tur'],
  nasai: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra'],
  ibnmajah: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra'],
  malik: ['eng', 'urd', 'ben', 'ind', 'tur', 'fra'],
  nawawi: ['eng', 'ben', 'tur', 'fra'],
  qudsi: ['eng', 'fra'],
};
interface LibHadith {
  hadiths: { hadithnumber: number; text: string; grades?: { name: string; grade: string }[]; reference?: { book: number; hadith: number } }[];
  metadata?: { name?: string; section?: Record<string, string> };
}
/** Arabic words without diacritics and letter variants, for matching the same hadith across editions. */
function arWords(text: string) {
  return text
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[^\u0621-\u064A\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
}
// Whole Arabic collections, loaded once per server start (a few MB each), to locate hadith by text.
const libIndexes = new Map<string, Promise<Map<number, Set<string>>>>();
function libIndex(book: string) {
  let job = libIndexes.get(book);
  if (!job) {
    job = (async () => {
      const res = await fetch(`https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-${book}.min.json`, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`hadith-api answered ${res.status}`);
      const body = (await res.json()) as LibHadith;
      return new Map(body.hadiths.map((h) => [h.hadithnumber, new Set(arWords(h.text))]));
    })();
    job.catch(() => libIndexes.delete(book));
    libIndexes.set(book, job);
  }
  return job;
}
/**
 * Collections are numbered differently by different publishers (Kalimat's Sahih Muslim numbers drift
 * from hadith-api's by up to a few hundred). Given a few words of the hadith's Arabic, find the
 * hadith-api number nearest to `n` whose Arabic contains them; keep `n` when nothing matches well.
 */
async function locate(book: string, n: number, hint: string) {
  const words = [...new Set(arWords(hint))];
  if (words.length < 4) return n;
  const index = await libIndex(book).catch(() => null);
  if (!index) return n;
  const score = (k: number) => {
    const set = index.get(k);
    if (!set) return 0;
    let hit = 0;
    for (const w of words) if (set.has(w)) hit++;
    return hit / words.length;
  };
  let best = n;
  let bestScore = score(n);
  if (bestScore >= 0.85) return n;
  for (let d = 1; d <= 400; d++)
    for (const k of [n + d, n - d]) {
      const sc = score(k);
      if (sc > bestScore) {
        best = k;
        bestScore = sc;
      }
    }
  return bestScore >= 0.7 ? best : n;
}

contentRouter.get(
  '/hadith-translations',
  route(async () => ({ data: TRANSLATIONS, source: 'hadithlib', maxAge: 86400 })),
);
contentRouter.get(
  '/hadith-translations/:book/:number',
  route(async (req) => {
    const book = slug(req.params.book, 'book');
    const asked = intIn(req.params.number, 'number', 1, 60000);
    const lang = String(req.query.lang ?? '');
    if (!TRANSLATIONS[book]?.includes(lang)) throw new ContentError(404, 'NOT_AVAILABLE', 'This translation is not available for this collection.');
    const hint = String(req.query.hint ?? '').slice(0, 400);
    const number = hint ? await locate(book, asked, hint) : asked;
    const [tr, ar] = await Promise.all([
      cached<LibHadith>('hadithlib', `/editions/${lang}-${book}/${number}.json`, {}, 90 * DAY),
      cached<LibHadith>('hadithlib', `/editions/ara-${book}/${number}.json`, {}, 90 * DAY),
    ]);
    const t = tr.hadiths[0];
    if (!t?.text?.trim()) throw new ContentError(404, 'NOT_AVAILABLE', 'This hadith has no translation in this language.');
    return {
      data: { book, number, lang, text: t.text.trim(), arabic: ar.hadiths[0]?.text ?? '', grades: t.grades ?? [], reference: t.reference ?? null, collection: tr.metadata?.name ?? book },
      source: 'hadithlib',
      maxAge: 604800,
    };
  }),
);

// ---------- HadeethEnc: translated hadith with explanation, 70+ languages ----------
const hLang = (v: unknown) => {
  const s = String(v ?? 'en');
  if (!/^[a-z]{2,4}$/.test(s)) throw new ContentError(400, 'INVALID_INPUT', 'Invalid language.');
  return s;
};
contentRouter.get(
  '/hadeethenc/languages',
  route(async () => ({ data: await cached<unknown[]>('hadeethenc', '/languages', {}, 7 * DAY), source: 'hadeethenc', maxAge: 86400 })),
);
contentRouter.get(
  '/hadeethenc/categories',
  route(async (req) => ({
    data: await cached<unknown[]>('hadeethenc', '/categories/roots/', { language: hLang(req.query.lang) }, 7 * DAY),
    source: 'hadeethenc',
    maxAge: 86400,
  })),
);
contentRouter.get(
  '/hadeethenc/list',
  route(async (req) => ({
    data: await cached<unknown>(
      'hadeethenc',
      '/hadeeths/list/',
      { language: hLang(req.query.lang), category_id: intIn(req.query.category, 'category', 1, 100000), page: intIn(req.query.page, 'page', 1, 1000, 1), per_page: 20 },
      7 * DAY,
    ),
    source: 'hadeethenc',
    maxAge: 86400,
  })),
);
contentRouter.get(
  '/hadeethenc/:id',
  route(async (req) => ({
    data: await cached<unknown>('hadeethenc', '/hadeeths/one/', { language: hLang(req.query.lang), id: intIn(req.params.id, 'id', 1, 1000000) }, 30 * DAY),
    source: 'hadeethenc',
    maxAge: 86400,
  })),
);
