/**
 * /api/v1/discover — Quran browsing, search, tafsir, tajweed and reciter audio backed by the
 * free Qurani.ai General APIs, proxied through our backend (validated, cached, attributed).
 * Public read-only endpoints: no account needed, same as /api/v1/quran.
 */
import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';
import type { DiscoverPassageKind } from '@quran-reels/shared-types';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { QuraniProviderError } from '../../integrations/qurani/qurani.client.js';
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
    res.setHeader('Cache-Control', CACHE.long);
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
