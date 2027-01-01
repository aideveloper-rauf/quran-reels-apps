/**
 * Quran Studio on Cloudflare (Phase 1: public reader, no server).
 *
 * Static assets (the built website) are served by Cloudflare directly; this Worker only runs for
 * /api/*. It answers the public reader's API with:
 *   - /_data files exported from our database and sync pipeline (apps/edge/scripts/export-data.mjs):
 *     verified Quran text, surah list, ayah and word timings for the prepared reciters;
 *   - the same Qurani.ai service code the Node API uses (validated, mapped, attributed) for
 *     translations, tafsir, tajweed, search, reciter audio and MP3 download.
 * Everything else under /api (sign-in, Studio, rendering) is forwarded to the Studio server
 * (env.API_ORIGIN, Phase 2). Without API_ORIGIN it answers "coming soon".
 */
import { SURAHS_114 } from '../../api/src/database/surahs-data.js';
import { QuraniProviderError } from '../../api/src/integrations/qurani/qurani.client.js';
import {
  DEFAULT_QURAN_EDITION,
  DiscoverInputError,
  getAyah,
  getDiscoverStatus,
  getPassage,
  getRandomAyah,
  getTajweed,
  listEditions,
  listLanguages,
  parseEditionList,
  search,
} from '../../api/src/integrations/qurani/qurani.service.js';
import type { DiscoverAudioManifest, DiscoverAyahTimings, DiscoverPassageKind, DiscoverReciter, DiscoverSource } from '@quran-reels/shared-types';
import { setEdgeQuranSource } from '../stubs/mysql.ts';
import { liveNews } from './news.ts';
import { rootInfo, wordInfo } from './words.ts';
import { liveMedia, mediaImage, type MediaFile, type MediaKind } from './media.ts';

interface Env {
  ASSETS: { fetch(input: Request | string): Promise<Response> };
  /** Studio server origin, e.g. https://api.quranstudio.org. Unset = Phase 1 "coming soon". */
  API_ORIGIN?: string;
  /**
   * Shared secret with the Studio server's nginx (Worker secret, never in git). With it, nginx
   * trusts X-QS-Client-IP as the visitor's IP; Worker subrequests otherwise arrive from a
   * Cloudflare Worker address, which would merge every visitor into one rate-limit bucket.
   */
  EDGE_PROXY_SECRET?: string;
}

const CACHE = {
  long: 'public, max-age=86400, stale-while-revalidate=604800',
  medium: 'public, max-age=3600, stale-while-revalidate=86400',
  short: 'public, max-age=300',
  none: 'no-store',
} as const;

class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

function json(body: unknown, status = 200, cache: string = CACHE.none): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });
}

function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) return json({ error: { code: err.code, message: err.message } }, err.status);
  if (err instanceof DiscoverInputError) return json({ error: { code: err.code, message: err.message } }, 400);
  if (err instanceof QuraniProviderError) return json({ error: { code: err.code, message: err.message } }, err.httpStatus);
  console.error('[edge] unhandled', err);
  return json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } }, 500);
}

// ---------------------------------------------------------------------------
// Exported data (/_data/*)
// ---------------------------------------------------------------------------

async function dataFile(env: Env, origin: string, rel: string): Promise<Response | null> {
  const res = await env.ASSETS.fetch(new Request(`${origin}/_data/${rel}`));
  if (!res.ok) return null;
  // Asset 404s fall back to the SPA page; only real JSON counts.
  if (!(res.headers.get('content-type') ?? '').includes('json')) return null;
  return res;
}

async function dataJson<T>(env: Env, origin: string, rel: string): Promise<T | null> {
  const res = await dataFile(env, origin, rel);
  return res ? ((await res.json()) as T) : null;
}

function passThrough(res: Response, cache: string): Response {
  return new Response(res.body, {
    status: 200,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  });
}

/** Our own catalogue of complete recordings (recitations/): who recites, and the folder with 001.mp3 to 114.mp3. */
interface Recitation {
  id: string;
  name: string;
  englishName: string;
  narrator: string;
  style: string;
  nationality: DiscoverReciter['nationality'];
  url: string;
  ayahSync: boolean;
  photo: string | null;
}
interface Recitations {
  source: { name: string; url: string };
  reciters: Recitation[];
}
let recitationsPromise: Promise<Recitations | null> | null = null;
async function recitations(env: Env, origin: string): Promise<Recitations> {
  recitationsPromise ??= dataJson<Recitations>(env, origin, 'recitations.json').catch(() => null);
  const r = await recitationsPromise;
  if (!r) {
    recitationsPromise = null;
    throw new HttpError(503, 'RECITERS_UNAVAILABLE', 'The reciter list is not available right now. Please try again.');
  }
  return r;
}
async function recitation(env: Env, origin: string, id: string): Promise<Recitation> {
  const r = (await recitations(env, origin)).reciters.find((x) => x.id === id);
  if (!r) throw new HttpError(404, 'RECITER_NOT_FOUND', 'This reciter is not available. Please choose another reciter.');
  return r;
}

/** What the VPS has ready (word-sync/publisher): reciters with word timings, and recitations copied in full. */
interface Ready {
  words: string[];
  /** Still being measured: the surahs finished so far already have word timings. */
  early?: string[];
  audio: string[];
}
let readyState: { at: number; value: Ready } | null = null;
/**
 * News, Talks and Nasheeds as the main server last collected them (feeds.timer, every hour, with or without visitors):
 * https://api.quranstudio.org/feeds/<name>.json. Null when the server is not reachable: the copy saved at build time is used.
 */
async function serverFeed<T>(env: Env, name: 'news' | 'talks' | 'nasheeds'): Promise<T | null> {
  try {
    const res = await fetch(`${env.API_ORIGIN}/feeds/${name}.json`, { signal: AbortSignal.timeout(4000), cf: { cacheTtl: 300 } } as RequestInit);
    return res.ok ? ((await res.json()) as T) : null;
  } catch {
    return null;
  }
}

/** Items added by admins and items they hid (admin.quranstudio.org → Content Management). */
interface SiteContent {
  talks: Array<{ id: number; title: string; videoId: string; speaker: string; lang: string; text?: string; cats?: string[]; createdAt: string }>;
  nasheeds: SiteContent['talks'];
  news: Array<{ id: number; title: string; url: string; src: string; text?: string; cat?: string; region?: string; lang: 'en' | 'ar'; createdAt: string }>;
  hidden: { talks: string[]; nasheeds: string[]; news: string[] };
}
async function siteContent(env: Env): Promise<SiteContent | null> {
  try {
    const res = await fetch(`${env.API_ORIGIN}/api/v1/site-content`, { signal: AbortSignal.timeout(3000), cf: { cacheTtl: 60 } } as RequestInit);
    return res.ok ? ((await res.json()) as SiteContent) : null;
  } catch {
    return null;
  }
}

async function readyOnServer(env: Env): Promise<Ready> {
  if (readyState && Date.now() - readyState.at < 300_000) return readyState.value;
  let value: Ready = readyState?.value ?? { words: [], audio: [] };
  try {
    const res = await fetch(`${env.API_ORIGIN}/sync/ready.json`, { signal: AbortSignal.timeout(4000), cf: { cacheTtl: 300 } } as RequestInit);
    if (res.ok) value = (await res.json()) as Ready;
  } catch {
    // The VPS is not reachable: the site goes on with the source's recordings and ayah highlighting.
  }
  readyState = { at: Date.now(), value };
  return value;
}
const ownRecordingUrl = (id: string, surah: number) => `https://audio.quranstudio.org/${id}/${String(surah).padStart(3, '0')}.webm`;
const recordingUrl = (r: Recitation, surah: number) => `${r.url}${String(surah).padStart(3, '0')}.mp3`;
const recitationSource = (c: Recitations): DiscoverSource => ({
  provider: 'mp3quran.net',
  providerName: c.source.name,
  providerUrl: c.source.url,
  editionIdentifier: null,
  editionName: null,
  cached: true,
  fetchedAt: new Date().toISOString(),
});
/** Listed first, until word timings decide the order. */
const WELL_KNOWN = [
  'ar.alafasy.hafs', 'ar.abdulbasitmurattal.hafs', 'ar.husary.hafs', 'ar.minshawi.hafs', 'ar.abdurrahmaansudais.hafs',
  'ar.mahermuaiqly.hafs', 'ar.saoodshuraym.hafs', 'ar.yasseraldossari.hafs', 'ar.ghamdi.hafs', 'ar.ahmedajamy.hafs',
];

// Our verified text for the shared code's integrity check (canonicalMatch, e.g. tajweed colouring).
const surahTextCache = new Map<number, Promise<Map<number, string> | null>>();
function surahText(env: Env, origin: string, n: number): Promise<Map<number, string> | null> {
  if (!Number.isInteger(n) || n < 1 || n > 114) return Promise.resolve(null);
  let p = surahTextCache.get(n);
  if (!p) {
    p = dataJson<{ ayahs: Array<{ ayahNumber: number; textCanonical: string }> }>(env, origin, `quran/ayahs/${n}.json`).then((d) =>
      d ? new Map(d.ayahs.map((a) => [a.ayahNumber, a.textCanonical])) : null,
    );
    p.then((m) => m ?? surahTextCache.delete(n), () => surahTextCache.delete(n));
    surahTextCache.set(n, p);
  }
  return p;
}

let editionPromise: Promise<string | null> | null = null;
function verifiedEditionId(env: Env, origin: string): Promise<string | null> {
  editionPromise ??= dataJson<{ editions: Array<{ id: string; isApproved: boolean; isActive: boolean }> }>(env, origin, 'quran/editions.json').then(
    (d) => d?.editions.find((e) => e.isApproved && e.isActive)?.id ?? null,
  );
  editionPromise.then((id) => id ?? (editionPromise = null), () => (editionPromise = null));
  return editionPromise;
}

// ---------------------------------------------------------------------------
// Verified-text search (mirrors /quran/search in the Node API)
// ---------------------------------------------------------------------------

/** Same as normalizeArabicForSearch in apps/api/src/database/seed.ts (search column only). */
function normalizeArabicForSearch(text: string): string {
  return text
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim();
}

type IndexRow = { id: number; editionId: string; surahNumber: number; ayahNumber: number; textCanonical: string; norm: string };
let indexPromise: Promise<IndexRow[]> | null = null;

function searchIndex(env: Env, origin: string): Promise<IndexRow[]> {
  indexPromise ??= (async () => {
    // Built by build.mjs from the exported ayah files: [id, editionId, surah, ayah, textCanonical].
    const data = await dataJson<Array<[number, string, number, number, string]>>(env, origin, 'quran/search-index.json');
    const rows: IndexRow[] = (data ?? []).map(([id, editionId, surahNumber, ayahNumber, textCanonical]) => ({
      id,
      editionId,
      surahNumber,
      ayahNumber,
      textCanonical,
      norm: normalizeArabicForSearch(textCanonical),
    }));
    if (rows.length === 0) throw new Error('search index is empty');
    return rows;
  })();
  indexPromise.catch(() => (indexPromise = null));
  return indexPromise;
}

async function quranSearch(env: Env, origin: string, q: string): Promise<Response> {
  const query = q.trim();
  if (query.length < 2) throw new HttpError(400, 'INVALID_QUERY', 'Search query q must be at least 2 characters.');
  const needle = normalizeArabicForSearch(query);
  const rows = await searchIndex(env, origin);
  const results = rows
    .filter((r) => r.norm.includes(needle))
    .slice(0, 25)
    .map((r) => {
      const meta = SURAHS_114[r.surahNumber - 1];
      return {
        ayahId: r.id,
        editionId: r.editionId,
        surahNumber: r.surahNumber,
        ayahNumber: r.ayahNumber,
        surahNameArabic: meta.arabic,
        surahNameTransliteration: meta.translit,
        textCanonical: r.textCanonical,
      };
    });
  return json({ query, results }, 200, CACHE.short);
}

// ---------------------------------------------------------------------------
// Routing
// ---------------------------------------------------------------------------

const PASSAGE_KINDS: Record<string, Exclude<DiscoverPassageKind, 'sajda'>> = {
  surah: 'surah',
  juz: 'juz',
  hizb: 'hizb',
  'hizb-quarter': 'hizbQuarter',
  page: 'page',
  manzil: 'manzil',
  ruku: 'ruku',
};

function int(v: string | null, field: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, 'INVALID_QUERY', `${field} must be ${min}–${max}.`);
  return n;
}

function reciterParam(v: string | null): string {
  if (!v || !/^[\w.-]{1,96}$/.test(v)) throw new HttpError(400, 'INVALID_RECITER', 'Choose a reciter.');
  return v;
}

const COMING_SOON = new HttpError(
  503,
  'STUDIO_COMING_SOON',
  'Quran Studio video creation is coming soon. Reading and listening are available now.',
);

async function downloadAudio(url: URL, env: Env, origin: string): Promise<Response> {
  const reciter = reciterParam(url.searchParams.get('reciter'));
  const surah = int(url.searchParams.get('surah'), 'surah', 1, 114);
  const upstream = await fetch(recordingUrl(await recitation(env, origin, reciter), surah));
  if (!upstream.ok || !upstream.body) {
    throw new HttpError(502, 'PROVIDER_UNAVAILABLE', 'The recording could not be downloaded right now. Please try again.');
  }
  const meta = SURAHS_114[surah - 1];
  const fileName = `${String(surah).padStart(3, '0')}-${meta.translit.replace(/[^a-z0-9]+/gi, '-')}-${reciter.replace(/[^a-z0-9.]+/gi, '-')}.mp3`;
  const headers = new Headers({
    'Content-Type': upstream.headers.get('content-type') ?? 'audio/mpeg',
    'Content-Disposition': `attachment; filename="${fileName}"`,
    'Cache-Control': 'public, max-age=86400',
  });
  const length = upstream.headers.get('content-length');
  if (length) headers.set('Content-Length', length);
  return new Response(upstream.body, { status: 200, headers });
}

/** Headers that must not be forwarded hop-to-hop to the Studio server. */
const HOP_HEADERS = [
  'host', 'connection', 'keep-alive', 'transfer-encoding', 'upgrade',
  'cf-connecting-ip', 'x-forwarded-for', 'x-real-ip', 'x-qs-client-ip', 'x-qs-edge-secret',
];

/**
 * Forwards a request the edge does not answer (sign-in, Studio, rendering) to the Studio server.
 * Same-origin for the browser, so the HttpOnly refresh cookie stays first-party. Never cached.
 */
async function proxyToStudio(request: Request, url: URL, env: Env): Promise<Response> {
  if (!env.API_ORIGIN) throw COMING_SOON;
  const target = new URL(url.pathname + url.search, env.API_ORIGIN);
  const headers = new Headers(request.headers);
  for (const h of HOP_HEADERS) headers.delete(h);
  const clientIp = request.headers.get('cf-connecting-ip');
  if (clientIp) headers.set('X-Forwarded-For', clientIp);
  if (clientIp && env.EDGE_PROXY_SECRET) {
    headers.set('X-QS-Client-IP', clientIp);
    headers.set('X-QS-Edge-Secret', env.EDGE_PROXY_SECRET);
  }
  // Country only (two letters), for the admin's visitor numbers; the API stores no IP address.
  const country = (request as Request & { cf?: { country?: string } }).cf?.country;
  if (country) headers.set('X-QS-Country', country);
  else headers.delete('X-QS-Country');
  // Approximate city and time zone, only where a newsletter reader's place is kept (sign-in and subscribing).
  for (const h of ['X-QS-Lat', 'X-QS-Lng', 'X-QS-City', 'X-QS-TZ']) headers.delete(h);
  if (/^\/api\/v1\/(auth\/|newsletter\/subscribe$)/.test(url.pathname)) {
    const at = (request as Request & { cf?: Record<string, unknown> }).cf ?? {};
    for (const [h, v] of [['X-QS-Lat', at.latitude], ['X-QS-Lng', at.longitude], ['X-QS-City', at.city], ['X-QS-TZ', at.timezone]] as const)
      if (typeof v === 'string' && v) headers.set(h, encodeURIComponent(v).replaceAll('%2F', '/'));
  }
  headers.set('X-Forwarded-Host', url.host);
  headers.set('X-Forwarded-Proto', 'https');
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });
  } catch (err) {
    console.error('[edge] studio server unreachable', err);
    throw new HttpError(502, 'STUDIO_UNAVAILABLE', 'The Studio server is not reachable right now. Please try again shortly.');
  }
  const out = new Response(upstream.body, upstream);
  out.headers.set('Cache-Control', upstream.headers.get('Cache-Control') ?? 'no-store');
  return out;
}

/** Answers public reader routes at the edge; returns null for anything the Studio server handles. */
async function route(url: URL, env: Env): Promise<Response | null> {
  const origin = url.origin;
  const p = url.pathname.replace(/^\/api\/v1/, '').replace(/\/+$/, '');
  const q = url.searchParams;
  let m: RegExpMatchArray | null;

  // --- Verified Quran text (exported from our database) ---
  if (p === '/quran/surahs' || p === '/quran/editions') {
    const res = await dataFile(env, origin, `${p.slice(1)}.json`);
    if (!res) throw new HttpError(503, 'DATA_UNAVAILABLE', 'Quran data is not available right now.');
    return passThrough(res, CACHE.long);
  }
  if ((m = p.match(/^\/quran\/surahs\/(\d{1,3})\/ayahs$/))) {
    const n = int(m[1], 'surah', 1, 114);
    // With a translation (the Studio), the server answers: it joins the imported translations.
    if (q.get('translationId')) return null;
    const res = await dataFile(env, origin, `quran/ayahs/${n}.json`);
    if (!res) throw new HttpError(503, 'DATA_UNAVAILABLE', 'Quran data is not available right now.');
    return passThrough(res, CACHE.long);
  }
  if ((m = p.match(/^\/quran\/meanings\/(\d{1,3})$/))) {
    const res = await dataFile(env, origin, `quran/meanings/${int(m[1], 'surah', 1, 114)}.json`);
    if (!res) throw new HttpError(503, 'DATA_UNAVAILABLE', 'The word meanings are not available right now.');
    return passThrough(res, CACHE.long);
  }
  if ((m = p.match(/^\/quran\/word\/(\d{1,3}:\d{1,3}:\d{1,3})$/)) || (m = decodeURIComponent(p).match(/^\/quran\/root\/([ء-ي]{2,5})$/))) {
    const found = await (p.includes('/word/') ? wordInfo(m[1]) : rootInfo(m[1])).catch(() => null);
    if (!found) throw new HttpError(502, 'PROVIDER_UNAVAILABLE', 'The word analysis is not available right now.');
    return json(found, 200, CACHE.long);
  }
  if (p === '/quran/search') return quranSearch(env, origin, q.get('q') ?? '');

  // --- Talks and Nasheeds: the speakers' and artists' own channels ---
  if ((m = p.match(/^\/content\/(talks|nasheeds)$/))) {
    const kind = m[1] as MediaKind;
    const [data, extra] = await Promise.all([
      liveMedia(kind, (await serverFeed<MediaFile>(env, kind)) ?? (await dataJson<MediaFile>(env, origin, `media/${kind}.json`))),
      siteContent(env),
    ]);
    if (extra) {
      // Admin picks first (each under its own "channel": the speaker's name), hidden videos left out.
      const added = extra[kind];
      // One "channel" per speaker name; keys fit the /media/c/<key>.jpg pattern.
      const chKey = (speaker: string) => `qs${speaker.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 12) || 'picks'}`;
      const hidden = new Set([...extra.hidden[kind], ...added.map((a) => a.videoId)]);
      data.items = [
        ...added.map((a) => ({ id: a.videoId, ch: chKey(a.speaker), title: a.title, date: a.createdAt.slice(0, 10), views: 0, cats: a.cats ?? [], lang: a.lang, ...(a.text ? { text: a.text } : {}) })),
        ...data.items.filter((i) => !hidden.has(i.id)),
      ];
      const speakers = [...new Map(added.map((a) => [chKey(a.speaker), a.speaker])).entries()];
      data.channels = [...data.channels, ...speakers.map(([key, name]) => ({ key, name, ar: name, role: ['Added by Quran Studio', 'أضافه فريق Quran Studio'] as [string, string], handle: '' }))];
    }
    return json({ data, sources: [{ name: 'YouTube', url: 'https://www.youtube.com' }] }, 200, extra ? 'public, max-age=120' : CACHE.medium);
  }
  // --- News: the list saved at build time, then each publisher's feed ---
  if (p === '/content/news') {
    type NewsData = { data: { sources: Array<{ key: string; name: string; site: string; lang: string }>; items: Array<{ url: string } & Record<string, unknown>> }; sources?: unknown };
    const [fresh, extra] = await Promise.all([serverFeed<NewsData>(env, 'news'), siteContent(env)]);
    const news = fresh?.data ? fresh : await dataJson<NewsData>(env, origin, 'media/news.json');
    if (!news?.data) throw new HttpError(503, 'DATA_UNAVAILABLE', 'The news is not available right now.');
    if (extra) {
      // Admin-added articles first (each under its publisher's name), hidden articles left out.
      const hidden = new Set([...extra.hidden.news, ...extra.news.map((a) => a.url)]);
      news.data.items = [
        ...extra.news.map((a) => ({ url: a.url, src: `qs${a.id}`, title: a.title, text: a.text ?? '', at: a.createdAt, cat: a.cat ?? 'ummah', region: a.region ?? 'global', lang: a.lang })),
        ...news.data.items.filter((i) => !hidden.has(i.url)),
      ];
      news.data.sources = [...news.data.sources, ...extra.news.map((a) => ({ key: `qs${a.id}`, name: a.src, site: new URL(a.url).hostname.replace(/^www\./, ''), lang: a.lang }))];
    }
    return json(news, 200, extra ? 'public, max-age=120' : 'public, max-age=900, stale-while-revalidate=3600');
  }
  if ((m = p.match(/^\/content\/news\/([a-z]{2,16})$/))) {
    const live = await liveNews(m[1]).catch(() => {
      throw new HttpError(502, 'FEED_UNAVAILABLE', 'This source is not available right now.');
    });
    if (!live) throw new HttpError(404, 'NOT_FOUND', 'Unknown source.');
    return json({ data: live, sources: [] }, 200, 'public, max-age=1800');
  }
  // Speakers added by admins have no YouTube channel picture: show the site's icon.
  if ((m = p.match(/^\/media\/c\/qs[\w-]{1,14}\.jpg$/))) return Response.redirect(`${origin}/icons/icon-192.png`, 302);
  if ((m = p.match(/^\/media\/([vhc])\/([\w-]{2,16})\.jpg$/))) return (await mediaImage(m[1], m[2])) ?? new Response('Not found', { status: 404 });

  // --- Discover (Qurani.ai via the shared service code) ---
  if (p === '/discover/status') return json(getDiscoverStatus());
  if (p === '/discover/editions') {
    const type = q.get('type');
    const language = q.get('language');
    const format = q.get('format') === 'audio' ? 'audio' : 'text';
    const filter = type ? ({ by: 'type', value: type } as const) : language ? ({ by: 'language', value: language } as const) : ({ by: 'format', value: format } as const);
    return json(await listEditions(filter), 200, CACHE.long);
  }
  if (p === '/discover/languages') return json(await listLanguages(), 200, CACHE.long);
  if (p === '/discover/reciters') {
    // Reciters with word timings first (syncReady), then everyone else by name.
    const [catalog, server] = await Promise.all([recitations(env, origin), readyOnServer(env)]);
    const ready = new Set(server.words);
    const order = [...new Set([...ready, ...WELL_KNOWN])];
    const rank = (id: string) => (order.includes(id) ? order.indexOf(id) : order.length);
    const reciters: DiscoverReciter[] = catalog.reciters
      .map((r) => ({
        identifier: r.id,
        name: r.name,
        englishName: r.englishName,
        imageUrl: r.photo ? `/reciters/${r.photo}.webp` : null,
        description: null,
        nationality: r.nationality,
        narratorIdentifier: `quran-${r.narrator}`,
        recitationType: r.style,
        hasSurahAudio: true,
        hasVerseByVerseAudio: false,
        hasWordByWordAudio: false,
        language: 'ar',
        isQuranRecitation: r.narrator === 'hafs',
        perAyahAudio: false,
        wholeSurahAudio: true,
        syncReady: ready.has(r.id),
        ayahSync: r.ayahSync,
      }))
      .sort((a, b) => rank(a.identifier) - rank(b.identifier) || a.englishName.localeCompare(b.englishName));
    return json({ reciters, source: recitationSource(catalog) }, 200, CACHE.medium);
  }
  if (p === '/discover/ayah/random') {
    return json(await getRandomAyah(parseEditionList(q.get('editions') ?? undefined, [DEFAULT_QURAN_EDITION])));
  }
  if ((m = p.match(/^\/discover\/ayah\/([^/]+)$/))) {
    return json(await getAyah(decodeURIComponent(m[1]), parseEditionList(q.get('editions') ?? undefined, [DEFAULT_QURAN_EDITION])), 200, CACHE.long);
  }
  if ((m = p.match(/^\/discover\/tajweed\/([^/]+)$/))) return json(await getTajweed(decodeURIComponent(m[1])), 200, CACHE.long);
  if (p === '/discover/sajdas') return json(await getPassage('sajda', null, q.get('edition') || DEFAULT_QURAN_EDITION), 200, CACHE.long);
  if (p === '/discover/search') {
    const keyword = q.get('q') ?? '';
    if (!keyword) throw new HttpError(400, 'INVALID_QUERY', 'Enter something to search for.');
    const surah = q.get('surah');
    return json(
      await search({
        keyword,
        language: q.get('language') ?? undefined,
        edition: q.get('edition') ?? undefined,
        surah: surah ? Number(surah) : undefined,
        exact: q.get('exact') === 'true',
        limit: Number(q.get('limit') ?? 10) || 10,
        offset: Number(q.get('offset') ?? 0) || 0,
      }),
      200,
      CACHE.short,
    );
  }
  if (p === '/discover/timings' || p === '/discover/word-timings') {
    const reciter = reciterParam(q.get('reciter'));
    const surah = int(q.get('surah'), 'surah', 1, 114);
    if (p === '/discover/timings') {
      const starts = (await dataJson<Record<string, number[]>>(env, origin, `ayah-times/${reciter}.json`))?.[surah];
      if (!starts) throw new HttpError(404, 'TIMINGS_NOT_READY', 'Highlighting is not available for this reciter yet.');
      const timings: DiscoverAyahTimings = {
        reciter,
        surahNumber: surah,
        durationMs: 0, // not known: the times are those of the file itself
        method: 'aligned',
        ayahs: starts.slice(0, -1).map((startMs, i) => ({ ayah: i + 1, startMs, endMs: starts[i + 1] })),
      };
      if (surah !== 1 && surah !== 9 && starts[0] > 2500) timings.bismillah = { startMs: 0, endMs: starts[0] };
      return json(timings, 200, CACHE.long);
    }
    const server = await readyOnServer(env);
    const ready = server.words.includes(reciter) || server.early?.includes(reciter);
    const res = ready
      ? await fetch(`${env.API_ORIGIN}/sync/word-times/${reciter}/${surah}.json?v=2`, { signal: AbortSignal.timeout(10_000), cf: { cacheTtlByStatus: { '200-299': 86400, '400-599': 0 } } } as RequestInit).catch(() => null)
      : null;
    if (!res?.ok) throw new HttpError(404, 'TIMINGS_NOT_READY', 'Highlighting is not available for this reciter yet.');
    return passThrough(res, CACHE.long);
  }
  if (p === '/discover/audio-download') return downloadAudio(url, env, origin);
  if (p === '/discover/audio') {
    const reciter = reciterParam(q.get('reciter'));
    const surah = int(q.get('surah'), 'surah', 1, 114);
    const last = SURAHS_114[surah - 1].ayahs;
    const from = q.get('from') ? int(q.get('from'), 'from', 1, last) : 1;
    const to = q.get('to') ? int(q.get('to'), 'to', 1, last) : last;
    const [catalog, r, server] = await Promise.all([recitations(env, origin), recitation(env, origin, reciter), readyOnServer(env)]);
    const manifest: DiscoverAudioManifest = {
      reciter,
      surahNumber: surah,
      fromAyah: from,
      toAyah: to,
      surahAudioUrl: recordingUrl(r, surah),
      ownAudioUrl: server.audio.includes(r.id) ? ownRecordingUrl(r.id, surah) : null,
      tracks: [],
      narration: `quran-${r.narrator}`,
      numberingNotice: null,
      source: recitationSource(catalog),
    };
    // Short: the address changes when our own copy of a recording is ready.
    return json(manifest, 200, CACHE.short);
  }
  if ((m = p.match(/^\/discover\/([a-z-]+)\/(\d+)$/)) && PASSAGE_KINDS[m[1]]) {
    return json(await getPassage(PASSAGE_KINDS[m[1]], Number(m[2]), q.get('edition') || DEFAULT_QURAN_EDITION), 200, CACHE.long);
  }

  if (p === '/health') return json({ ok: true, mode: 'edge' });
  // Sign-in, Studio, library audio, rendering: the Studio server.
  return null;
}

/**
 * Our own audio files (/audio/...), with byte ranges: Safari on iPhone and iPad only plays audio
 * from servers that answer "Range" requests, which static assets alone do not. Files are a few MB.
 */
async function rangedAudio(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  const url = new URL(request.url);
  if (!/^\/audio\/(hisn|duas)\/\d{1,4}\.mp3$/.test(url.pathname)) return new Response('Not found', { status: 404 });
  const res = await env.ASSETS.fetch(new Request(url.toString()));
  if (!res.ok) return new Response('Not found', { status: 404 });
  const body = await res.arrayBuffer();
  const size = body.byteLength;
  const headers = new Headers({
    'Content-Type': 'audio/mpeg',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=2592000',
    'X-Content-Type-Options': 'nosniff',
  });
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') ?? '');
  if (!m || (!m[1] && !m[2])) {
    headers.set('Content-Length', String(size));
    return new Response(request.method === 'HEAD' ? null : body, { status: 200, headers });
  }
  let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (start >= size || start > end) {
    headers.set('Content-Range', `bytes */${size}`);
    return new Response(null, { status: 416, headers });
  }
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(request.method === 'HEAD' ? null : body.slice(start, end + 1), { status: 206, headers });
}

const SITE = 'quranstudio.org';
/** Other names people type or that search engines remember, and the page they belong to. */
const MOVED: Record<string, string> = {
  '/kids': '/kids/quran', '/quiz': '/competitions', '/recitations': '/reciters', '/recitation': '/reciters', '/qari': '/reciters', '/adhkar': '/daily-adhkar', '/azkar': '/daily-adhkar',
  '/dua': '/duas', '/hadid': '/hadith', '/hadiths': '/hadith', '/tajweed': '/learn/tajweed', '/courses': '/learn/courses', '/prayer-times': '/ummah', '/qibla': '/ummah', '/quran-studio': '/', '/home': '/',
  '/99-names': '/99-names-of-allah', '/asma-ul-husna': '/99-names-of-allah', '/names-of-allah': '/99-names-of-allah', '/ayat-al-kursi': '/ayatul-kursi', '/juz-amma': '/juz/30', '/rabbana-duas': '/quranic-duas', '/40-hadith': '/40-hadith-nawawi', '/nawawi': '/40-hadith-nawawi',
  '/surah': '/quran', '/studio': '/quran-video-maker', '/video-maker': '/quran-video-maker', '/my/about': '/about', '/sadaka': '/sadaqah', '/sadaqa': '/sadaqah', '/sadaka-now': '/sadaqah', '/donate': '/sadaqah', '/my/contact': '/contact', '/privacy-policy': '/privacy',
};
/** Screens of one person (sign-in, library, settings, Studio): open, but not for search results. */
const PERSONAL = /^\/(app|my|profile|login|register|forgot-password|reset-password|verify-email|learn|reciters)(\/|$)/;
const isFile = (path: string) => path.startsWith('/assets/') || (/\.[a-z0-9]{2,11}$/i.test(path) && !(path.startsWith('/reciters/') && !/\.(webp|png|jpe?g|avif|svg)$/i.test(path)));
const get = (env: Env, request: Request, url: URL, path: string) => env.ASSETS.fetch(new Request(`${url.origin}${path}`, { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers: request.headers }));
const moveTo = (url: URL, path: string) => new Response(null, { status: 301, headers: { Location: `${url.origin}${path}${url.search}`, 'Cache-Control': CACHE.medium } });

/** The app without the home page's words, kept out of search results. */
async function shell(env: Env, request: Request, url: URL, title: string, status = 200): Promise<Response> {
  // Without the visitor's "do I have it already?" headers: the answer is always the whole page.
  const home = await env.ASSETS.fetch(new Request(`${url.origin}/`));
  const gone = { element: (el: RwEl) => el.remove() };
  const out = new HTMLRewriter()
    .on('div#root', { element: (el) => el.setInnerContent('') })
    .on('title', { element: (el) => el.setInnerContent(title) })
    .on('meta[name="robots"]', gone)
    .on('meta[name="description"]', gone)
    .on('link[rel="canonical"]', gone)
    .on('link[hreflang]', gone)
    .on('script[type="application/ld+json"]', gone)
    .on('head', { element: (el) => el.append('<meta name="robots" content="noindex, follow">', { html: true }) })
    .transform(home);
  const res = new Response(request.method === 'HEAD' ? null : out.body, { status, headers: out.headers });
  res.headers.delete('ETag');
  res.headers.set('X-Robots-Tag', 'noindex, follow');
  if (status === 404) res.headers.set('Cache-Control', 'no-store');
  return res;
}

const escHtml = (v: unknown) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Our own question to the Studio server on behalf of this visitor (its rate limit counts visitors). */
const visitor = (request: Request): Record<string, string> => {
  const ip = request.headers.get('cf-connecting-ip');
  return ip ? { 'cf-connecting-ip': ip } : {};
};

/** One day's newsletter with its own title and its real words, so each issue is a page of its own. */
async function newsletterPage(request: Request, url: URL, env: Env, date: string): Promise<Response> {
  const at = new URL(`${url.origin}/api/v1/newsletter/issue/${date}`);
  const answer = await proxyToStudio(new Request(at, { headers: visitor(request) }), at, env).catch(() => null);
  if (answer && (answer.status === 404 || answer.status === 400)) return shell(env, request, url, 'Page not found | Quran Studio', 404);
  const base = await get(env, new Request(url.origin), url, '/daily-newsletter');
  if (!answer?.ok || !base.ok) return base;
  interface Part { ok: boolean; data?: Record<string, unknown> }
  const { issue } = (await answer.json()) as { issue: { date: string; content: { longDate?: string } & Record<string, Part> } };
  const c = issue.content;
  const day = c.longDate ?? issue.date;
  const link = `https://${SITE}/daily-newsletter/${issue.date}`;
  const { ayah, hadith, dua, dhikr } = c;
  const title = `Daily Islamic Newsletter, ${day} — Ayah, Hadith and Dua | Quran Studio`;
  const description = `${ayah?.ok ? `“${String(ayah.data?.translation ?? '').slice(0, 150)}” (Quran ${ayah.data?.surah}:${ayah.data?.ayah}). ` : ''}The ayah, hadith, dua, adhkar and Islamic news of ${day}.`;
  const block = (head: string, part: Part | undefined, text: unknown, ref: unknown) =>
    part?.ok ? `<h2 class="mt-8 text-xl font-bold">${head}</h2><p lang="ar" dir="rtl" class="mt-2 text-2xl leading-loose">${escHtml(part.data?.arabic)}</p><p class="mt-2 text-[#CBD5E1]">${escHtml(text)}</p><p>${escHtml(ref)}</p>` : '';
  const body = `<main class="mx-auto max-w-4xl px-4 py-12 text-[#F5F1E8]"><p><a href="/daily-newsletter">Daily Islamic Newsletter</a></p><h1 class="mt-2 text-3xl font-bold">Daily Islamic Newsletter — ${escHtml(day)}</h1>${block('Quran ayah of the day', ayah, ayah?.data?.translation, `Surah ${ayah?.data?.surahName} (${ayah?.data?.surah}:${ayah?.data?.ayah})`)}${block('Hadith of the day', hadith, hadith?.data?.english, hadith?.data?.attribution)}${block('Dua of the day', dua, dua?.data?.translation, dua?.data?.reference)}${block('Dhikr of the day', dhikr, dhikr?.data?.translation, dhikr?.data?.reference)}</main>`;
  const set = (value: string) => ({ element: (el: RwEl) => el.setAttribute('content', value) });
  const out = new HTMLRewriter()
    .on('div#root', { element: (el) => el.setInnerContent(body, { html: true }) })
    .on('title', { element: (el) => el.setInnerContent(title) })
    .on('meta[name="description"]', set(description))
    .on('meta[property="og:title"]', set(title))
    .on('meta[property="og:description"]', set(description))
    .on('meta[property="og:url"]', set(link))
    .on('meta[name="twitter:title"]', set(title))
    .on('meta[name="twitter:description"]', set(description))
    .on('link[rel="canonical"]', { element: (el) => el.setAttribute('href', link) })
    .on('link[hreflang]', { element: (el) => el.remove() })
    .on('script[type="application/ld+json"]', { element: (el) => el.remove() })
    .transform(base);
  const res = new Response(request.method === 'HEAD' ? null : out.body, { status: 200, headers: out.headers });
  res.headers.delete('ETag');
  res.headers.set('Cache-Control', CACHE.short);
  return res;
}

/** /sitemap-newsletter.xml: one address for each issue. */
async function newsletterSitemap(request: Request, url: URL, env: Env): Promise<Response> {
  const at = new URL(`${url.origin}/api/v1/newsletter/archive`);
  const { items } = (await (await proxyToStudio(new Request(at, { headers: visitor(request) }), at, env)).json()) as { items: { date: string }[] };
  const rows = items.map((i) => `  <url><loc>https://${SITE}/daily-newsletter/${escHtml(i.date)}</loc><lastmod>${escHtml(i.date)}</lastmod></url>`).join('\n');
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': CACHE.medium } });
}

/**
 * Every page. The built file when there is one (its Arabic version for ?lang=ar); the plain app for personal screens; and a
 * true "not found" for anything else. (Unknown addresses used to get the home page, which search engines report as
 * "soft 404" and "duplicate".) A missing style, script or picture is a plain 404: Safari once kept a page under such a name.
 */
async function page(request: Request, url: URL, env: Env): Promise<Response> {
  const path = url.pathname;
  if (path === '/sitemap-newsletter.xml') return newsletterSitemap(request, url, env).catch(() => new Response('Try again later', { status: 503, headers: { 'Retry-After': '600' } }));
  if (isFile(path) && !path.endsWith('.html')) {
    const res = await env.ASSETS.fetch(request);
    // Data files have no canonical tag to show: search engines may read them, not list them.
    if (res.ok && (path.startsWith('/_data/') || /\.(json|webmanifest)$/i.test(path))) {
      const data = new Response(res.body, res);
      data.headers.set('X-Robots-Tag', 'noindex');
      return data;
    }
    return res.status === 404 ? new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } }) : res;
  }
  const clean = path.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  const target = MOVED[clean] ?? clean;
  if (target !== path) return moveTo(url, target);
  const missing = () => shell(env, request, url, 'Page not found | Quran Studio', 404);
  if (path.startsWith('/_')) return missing();
  const issue = /^\/daily-newsletter\/(\d{4}-\d\d-\d\d)$/.exec(path);
  if (issue) return newsletterPage(request, url, env, issue[1]);
  // /listen/36 plays the same surah as /quran/36, and the children's screens are parts of one page.
  const file = path.replace(/^\/listen\/(\d{1,3})$/, '/quran/$1').replace(/^\/kids\/.+$/, '/kids/quran');
  if (url.searchParams.get('lang') === 'ar') {
    const ar = await get(env, request, url, `/_ar${file === '/' ? '' : file}`);
    if (ar.status === 200 || ar.status === 304) return ar;
  }
  const res = await get(env, request, url, file);
  if (res.status === 200 || res.status === 304) return res;
  return PERSONAL.test(path) ? shell(env, request, url, 'Quran Studio') : missing();
}

// Cloudflare's streaming HTML editor (a Workers global).
interface RwEl { setInnerContent(c: string, o?: { html: boolean }): void; setAttribute(name: string, value: string): void; remove(): void; append(c: string, o: { html: boolean }): void }
interface Rw { on(selector: string, handler: { element(el: RwEl): void }): Rw; transform(res: Response): Response }
declare const HTMLRewriter: new () => Rw;
const ADMIN_HOST = 'admin.quranstudio.org';
const PRIVATE = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' };

/** The admin panel (admin.quranstudio.org): the app's empty shell, never indexed or cached. */
async function adminPage(request: Request, url: URL, env: Env): Promise<Response> {
  if (url.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain', ...PRIVATE } });
  if (url.pathname.startsWith('/assets/') || /\.[a-z0-9]{2,11}$/i.test(url.pathname)) return page(request, url, env);
  const shell = await env.ASSETS.fetch(new Request(`${url.origin}/`, { headers: request.headers }));
  const out = new HTMLRewriter()
    .on('div#root', { element: (el) => el.setInnerContent('') })
    .on('title', { element: (el) => el.setInnerContent('Quran Studio Admin') })
    .on('meta[name="robots"]', { element: (el) => el.remove() })
    .on('link[rel="canonical"]', { element: (el) => el.remove() })
    .on('link[hreflang]', { element: (el) => el.remove() })
    .on('head', { element: (el) => el.append('<meta name="robots" content="noindex, nofollow">', { html: true }) })
    .transform(shell);
  const res = new Response(out.body, out);
  for (const [k, v] of Object.entries(PRIVATE)) res.headers.set(k, v);
  return res;
}

type Ctx = { waitUntil(p: Promise<unknown>): void };
export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const url = new URL(request.url);
    const reading = request.method === 'GET' || request.method === 'HEAD';
    const api = url.pathname.startsWith('/api/');
    // One address for the site: https://quranstudio.org. Not http, not www, not the workers.dev copy.
    const ours = url.hostname === SITE || url.hostname === ADMIN_HOST;
    if (reading && !api && ((ours && url.protocol === 'http:') || url.hostname === `www.${SITE}` || url.hostname.endsWith('.workers.dev'))) {
      return Response.redirect(`https://${url.hostname === ADMIN_HOST ? ADMIN_HOST : SITE}${url.pathname}${url.search}`, 301);
    }
    const res = await answer(request, env, ctx, url);
    if (!api) return res;
    // Search engines may read the data (pages are empty to them without it) but do not list it.
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex');
    return out;
  },
};

async function answer(request: Request, env: Env, ctx: Ctx, url: URL): Promise<Response> {
    const isAdmin = url.hostname === ADMIN_HOST || (url.hostname !== 'quranstudio.org' && /^\/admin(\/|$)/.test(url.pathname));
    if (url.hostname === 'quranstudio.org' && /^\/admin(\/|$)/.test(url.pathname)) {
      return Response.redirect(`https://${ADMIN_HOST}${url.pathname.replace(/^\/admin/, '') || '/'}${url.search}`, 301);
    }
    if (isAdmin && !url.pathname.startsWith('/api/')) return adminPage(request, url, env);
    if (url.pathname.startsWith('/audio/')) return rangedAudio(request, env);
    if (!url.pathname.startsWith('/api/')) return page(request, url, env);

    // Approximate place of the visitor, from Cloudflare's own lookup of their connection, so the home page
    // can show local prayer times before (or without) the browser's location prompt. Nothing is stored.
    if (url.pathname === '/api/v1/where') {
      const cf = (request as unknown as { cf?: Record<string, unknown> }).cf ?? {};
      const lat = Number(cf.latitude);
      const lng = Number(cf.longitude);
      const body = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng, city: typeof cf.city === 'string' ? cf.city : null, country: typeof cf.country === 'string' ? cf.country : null } : { lat: null, lng: null, city: null, country: null };
      return new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' } });
    }

    // Writes (sign-in, Studio saves, uploads, render requests) always go to the Studio server.
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      try {
        return await proxyToStudio(request, url, env);
      } catch (err) {
        return errorResponse(err);
      }
    }

    // Edge cache for public GETs (not the MP3 stream, which is large and cached by the provider's CDN).
    const cacheable = !url.pathname.endsWith('/audio-download');
    const cache = (globalThis as unknown as { caches: { default: Cache } }).caches.default;
    if (cacheable) {
      const hit = await cache.match(request);
      if (hit) return hit;
    }
    let res: Response;
    try {
      const editionId = await verifiedEditionId(env, url.origin);
      setEdgeQuranSource(editionId ? { editionId, surahText: (n) => surahText(env, url.origin, n) } : null);
      const edge = await route(url, env);
      // Not a public reader route: the Studio server answers it, uncached.
      if (!edge) return await proxyToStudio(request, url, env);
      res = edge;
    } catch (err) {
      return errorResponse(err);
    }
    if (cacheable && res.status === 200 && (res.headers.get('Cache-Control') ?? '').startsWith('public')) {
      ctx.waitUntil(cache.put(request, res.clone()));
    }
    return res;
}
