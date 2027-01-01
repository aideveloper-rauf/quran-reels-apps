/**
 * /api/v1/discover — Quran browsing, search, tafsir, tajweed and reciter audio backed by the
 * free Qurani.ai General APIs, proxied through our backend (validated, cached, attributed).
 * Read endpoints are public (no account needed, same as /api/v1/quran); importing a reciter
 * as a project recitation (POST /recitations) needs a signed-in creator.
 */
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';
import type { DiscoverPassageKind } from '@quran-reels/shared-types';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { QuraniProviderError } from '../../integrations/qurani/qurani.client.js';
import { importCatalogRecitation, studioReciters } from '../../integrations/recitations/studio-recitation.js';
import { getAyahTimings, getWordTimings } from '../../integrations/qurani/ayah-timings.js';
import { requireAuth } from '../../middleware/auth.js';
import {
  DEFAULT_QURAN_EDITION,
  DiscoverInputError,
  getAudioManifest,
  getAyah,
  getDiscoverStatus,
  getPassage,
  getRandomAyah,
  getTajweed,
  listEditions,
  listLanguages,
  listReciters,
  parseEditionList,
  search,
} from '../../integrations/qurani/qurani.service.js';

export const discoverRouter = Router();

const CACHE = {
  long: 'public, max-age=86400, stale-while-revalidate=604800',
  medium: 'public, max-age=3600, stale-while-revalidate=86400',
  short: 'public, max-age=300',
  none: 'no-store',
} as const;

function handleError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof DiscoverInputError) {
    res.status(400).json({ error: { code: err.code, message: err.message } });
    return;
  }
  if (err instanceof QuraniProviderError) {
    res.status(err.httpStatus).json({ error: { code: err.code, message: err.message } });
    return;
  }
  next(err);
}

discoverRouter.get('/status', (_req, res) => {
  res.setHeader('Cache-Control', CACHE.none);
  res.json(getDiscoverStatus());
});

const EditionsQuery = z.object({
  format: z.enum(['text', 'audio']).optional(),
  type: z.string().optional(),
  language: z.string().optional(),
});

discoverRouter.get('/editions', async (req, res, next) => {
  try {
    const q = EditionsQuery.parse(req.query);
    const filter = q.type
      ? ({ by: 'type', value: q.type } as const)
      : q.language
        ? ({ by: 'language', value: q.language } as const)
        : ({ by: 'format', value: q.format ?? 'text' } as const);
    const result = await listEditions(filter);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/languages', async (_req, res, next) => {
  try {
    const result = await listLanguages();
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/reciters', async (_req, res, next) => {
  try {
    const result = await listReciters();
    // One hour: the list carries coverage flags that change when the audio catalogue is refreshed.
    res.setHeader('Cache-Control', CACHE.medium);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/ayah/random', async (req, res, next) => {
  try {
    const editions = parseEditionList(req.query.editions as string | undefined, [DEFAULT_QURAN_EDITION]);
    const result = await getRandomAyah(editions);
    res.setHeader('Cache-Control', CACHE.none);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/ayah/:reference', async (req, res, next) => {
  try {
    const editions = parseEditionList(req.query.editions as string | undefined, [DEFAULT_QURAN_EDITION]);
    const result = await getAyah(req.params.reference, editions);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/tajweed/:reference', async (req, res, next) => {
  try {
    const result = await getTajweed(req.params.reference);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

const PASSAGE_KINDS: Record<string, Exclude<DiscoverPassageKind, 'sajda'>> = {
  surah: 'surah',
  juz: 'juz',
  hizb: 'hizb',
  'hizb-quarter': 'hizbQuarter',
  page: 'page',
  manzil: 'manzil',
  ruku: 'ruku',
};

discoverRouter.get('/sajdas', async (req, res, next) => {
  try {
    const edition = (req.query.edition as string | undefined) || DEFAULT_QURAN_EDITION;
    const result = await getPassage('sajda', null, edition);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

discoverRouter.get('/:kind/:number', async (req, res, next) => {
  const kind = PASSAGE_KINDS[req.params.kind];
  if (!kind) {
    next();
    return;
  }
  try {
    const edition = (req.query.edition as string | undefined) || DEFAULT_QURAN_EDITION;
    const result = await getPassage(kind, Number(req.params.number), edition);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

const SearchQuery = z.object({
  q: z.string().min(1, 'Enter something to search for.'),
  language: z.string().optional(),
  edition: z.string().optional(),
  surah: z.coerce.number().int().optional(),
  exact: z.enum(['true', 'false']).optional(),
  limit: z.coerce.number().int().optional(),
  offset: z.coerce.number().int().optional(),
});

discoverRouter.get('/search', async (req, res, next) => {
  try {
    const q = SearchQuery.parse(req.query);
    const result = await search({
      keyword: q.q,
      language: q.language,
      edition: q.edition,
      surah: q.surah,
      exact: q.exact === 'true',
      limit: q.limit ?? 10,
      offset: q.offset ?? 0,
    });
    res.setHeader('Cache-Control', CACHE.short);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

const AudioQuery = z.object({
  reciter: z.string().min(1),
  surah: z.coerce.number().int(),
  from: z.coerce.number().int().optional(),
  to: z.coerce.number().int().optional(),
});

const ImportBody = z.object({
  reciter: z.string().min(1).max(96),
  surah: z.coerce.number().int().min(1).max(114),
  from: z.coerce.number().int().min(1),
  to: z.coerce.number().int().min(1),
});

/** Cuts the chosen ayahs out of a catalogue reciter's recording, with their published word times. */
discoverRouter.post('/recitations', requireAuth, async (req, res, next) => {
  try {
    const parsed = ImportBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'reciter, surah, from and to are required.' } });
      return;
    }
    const result = await importCatalogRecitation({ userId: req.authUser!.userId, ...parsed.data });
    res.setHeader('Cache-Control', CACHE.none);
    res.status(result.reused ? 200 : 201).json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

/** Reciters who can be used for these ayahs in a video. */
discoverRouter.get('/studio-reciters', async (req, res, next) => {
  try {
    const q = ImportBody.omit({ reciter: true }).parse(req.query);
    if (q.to < q.from || q.to > SURAHS_114[q.surah - 1].ayahs) {
      res.status(400).json({ error: { code: 'INVALID_RANGE', message: 'Choose ayahs within the surah.' } });
      return;
    }
    res.setHeader('Cache-Control', CACHE.short);
    res.json({ reciters: await studioReciters(q.surah, q.from, q.to) });
  } catch (err) {
    handleError(err, res, next);
  }
});

const TimingsQuery = z.object({
  reciter: z.string().min(1).max(96),
  surah: z.coerce.number().int().min(1).max(114),
});

/** Ayah start/end times in a whole-surah recording (reciter "library" = our own recording). */
discoverRouter.get('/timings', async (req, res, next) => {
  try {
    const q = TimingsQuery.parse(req.query);
    const result = await getAyahTimings(q.reciter, q.surah);
    res.setHeader('Cache-Control', result.method !== 'estimated' ? CACHE.long : CACHE.short);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

/** Word start/end times in a whole-surah recording (word-by-word highlighting). */
discoverRouter.get('/word-timings', async (req, res, next) => {
  try {
    const q = TimingsQuery.parse(req.query);
    const result = await getWordTimings(q.reciter, q.surah);
    res.setHeader('Cache-Control', result.method !== 'estimated' ? CACHE.long : CACHE.short);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});

/**
 * Saves a whole-surah recording as a file. The provider's CDN is another origin, where browsers
 * ignore the "download" attribute, so the file is streamed through here with an attachment
 * header. Only URLs on the provider's allow-listed media hosts are fetched (see safeMediaUrl).
 */
const DownloadQuery = z.object({ reciter: z.string().min(1).max(80), surah: z.coerce.number().int().min(1).max(114) });
discoverRouter.get('/audio-download', async (req, res, next) => {
  try {
    const q = DownloadQuery.parse(req.query);
    const manifest = await getAudioManifest(q.reciter, q.surah, 1, SURAHS_114[q.surah - 1].ayahs);
    const url = manifest.surahAudioUrl;
    if (!url) {
      res.status(404).json({ error: { code: 'AUDIO_NOT_FOUND', message: 'This reciter has no recording of this surah.' } });
      return;
    }
    const abort = new AbortController();
    req.on('close', () => abort.abort());
    const upstream = await fetch(url, { signal: abort.signal });
    if (!upstream.ok || !upstream.body) {
      res.status(502).json({ error: { code: 'PROVIDER_UNAVAILABLE', message: 'The recording could not be downloaded right now. Please try again.' } });
      return;
    }
    const meta = SURAHS_114[q.surah - 1];
    const reciterSlug = q.reciter.replace(/[^a-z0-9.]+/gi, '-');
    const fileName = `${String(q.surah).padStart(3, '0')}-${meta.translit.replace(/[^a-z0-9]+/gi, '-')}-${reciterSlug}.mp3`;
    res.setHeader('Content-Type', upstream.headers.get('content-type') ?? 'audio/mpeg');
    const length = upstream.headers.get('content-length');
    if (length) res.setHeader('Content-Length', length);
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    Readable.fromWeb(upstream.body as unknown as NodeReadableStream).on('error', () => res.destroy()).pipe(res);
  } catch (err) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'Choose a reciter and a surah (1–114).' } });
      return;
    }
    if ((err as Error).name === 'AbortError') return;
    handleError(err, res, next);
  }
});

discoverRouter.get('/audio', async (req, res, next) => {
  try {
    const q = AudioQuery.parse(req.query);
    // Omitted "to" means "to the end of the surah".
    const lastAyah = SURAHS_114[q.surah - 1]?.ayahs ?? 1;
    const result = await getAudioManifest(q.reciter, q.surah, q.from ?? 1, q.to ?? lastAyah);
    res.setHeader('Cache-Control', CACHE.long);
    res.json(result);
  } catch (err) {
    handleError(err, res, next);
  }
});
