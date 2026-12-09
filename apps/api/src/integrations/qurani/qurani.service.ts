/**
 * Qurani.ai service: the only place that knows Qurani.ai paths. Routers call these functions;
 * swapping provider later means re-implementing this file, not the routes or the UI.
 */
import type mysql from 'mysql2/promise';
import type {
  DiscoverAudioManifest,
  DiscoverAyah,
  DiscoverAyahResult,
  DiscoverEdition,
  DiscoverPassage,
  DiscoverPassageKind,
  DiscoverReciter,
  DiscoverSearchResult,
  DiscoverSource,
  DiscoverStatus,
  DiscoverTajweedResult,
} from '@quran-reels/shared-types';
import { z } from 'zod';
import { getMysqlPool } from '../../database/mysql.js';
import { SURAHS_114 } from '../../database/surahs-data.js';
import { PER_AYAH_AUDIO, WHOLE_SURAH_AUDIO } from './audio-catalog.js';
import { QURANI_PROVIDER, QuraniProviderError, getQuraniClient } from './qurani.client.js';
import {
  AyahSchema,
  EditionSchema,
  PassageSchema,
  SearchSchema,
  TajweedSchema,
  groupReciters,
  mapAyah,
  mapEdition,
  mapSurahRef,
  mapTajweedWords,
  safeMediaUrl,
  sameAyahText,
} from './qurani.schemas.js';

const HOUR = 60 * 60 * 1000;
const TTL = {
  editions: 24 * HOUR,
  text: 7 * 24 * HOUR, // Quran text, translations and tafsir are immutable per edition version.
  search: 1 * HOUR,
} as const;

export const DEFAULT_QURAN_EDITION = 'quran-uthmani';
export const DEFAULT_TRANSLATION_EDITION = 'en.sahih';

/** Valid number ranges for each browsable division of the Mushaf. */
export const PASSAGE_RANGES: Record<Exclude<DiscoverPassageKind, 'sajda'>, number> = {
  surah: 114,
  juz: 30,
  hizb: 60,
  hizbQuarter: 240,
  page: 604,
  manzil: 7,
  ruku: 556,
};

export class DiscoverInputError extends Error {
  readonly httpStatus = 400;
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// Input validation
// ---------------------------------------------------------------------------

const EDITION_ID = /^[a-z0-9][a-z0-9._-]{1,63}$/i;

export function assertEditionId(value: string, field = 'edition'): string {
  if (!EDITION_ID.test(value)) {
    throw new DiscoverInputError('INVALID_EDITION', `"${field}" must be an edition identifier such as quran-uthmani or en.sahih.`);
  }
  return value;
}

export function parseEditionList(value: string | undefined, fallback: string[]): string[] {
  if (!value) return fallback;
  const list = [...new Set(value.split(',').map((s) => s.trim()).filter(Boolean))];
  if (list.length === 0) return fallback;
  if (list.length > 5) throw new DiscoverInputError('TOO_MANY_EDITIONS', 'At most 5 editions can be requested at once.');
  return list.map((e) => assertEditionId(e, 'editions'));
}

export interface AyahReference {
  surah: number;
  ayah: number;
  /** Canonical provider reference: "surah:ayah". */
  ref: string;
}

/** Global ayah number (1–6236) or "surah:ayah", validated against the real ayah counts. */
export function parseAyahReference(raw: string): AyahReference {
  const value = raw.trim();
  if (/^\d{1,4}$/.test(value)) {
    let n = Number(value);
    if (n < 1 || n > 6236) throw new DiscoverInputError('INVALID_REFERENCE', 'Global ayah number must be between 1 and 6236.');
    for (const s of SURAHS_114) {
      if (n <= s.ayahs) return { surah: s.number, ayah: n, ref: `${s.number}:${n}` };
      n -= s.ayahs;
    }
  }
  const m = /^(\d{1,3}):(\d{1,3})$/.exec(value);
  if (m) {
    const surah = Number(m[1]);
    const ayah = Number(m[2]);
    const meta = SURAHS_114[surah - 1];
    if (!meta) throw new DiscoverInputError('INVALID_REFERENCE', 'Surah number must be between 1 and 114.');
    if (ayah < 1 || ayah > meta.ayahs) {
      throw new DiscoverInputError('INVALID_REFERENCE', `Surah ${surah} has ${meta.ayahs} ayahs.`);
    }
    return { surah, ayah, ref: `${surah}:${ayah}` };
  }
  throw new DiscoverInputError('INVALID_REFERENCE', 'Use a global ayah number (1–6236) or surah:ayah, e.g. 2:255.');
}

export function assertPassageNumber(kind: Exclude<DiscoverPassageKind, 'sajda'>, n: number): number {
  const max = PASSAGE_RANGES[kind];
  if (!Number.isInteger(n) || n < 1 || n > max) {
    throw new DiscoverInputError('INVALID_NUMBER', `${kind} number must be between 1 and ${max}.`);
  }
  return n;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function source(edition: DiscoverEdition | null, cached: boolean, fetchedAt: string): DiscoverSource {
  return {
    provider: 'qurani.ai',
    providerName: QURANI_PROVIDER.name,
    providerUrl: QURANI_PROVIDER.url,
    editionIdentifier: edition?.identifier ?? null,
    editionName: edition ? edition.englishName || edition.name : null,
    cached,
    fetchedAt,
  };
}

function parseOrThrow<T>(schema: z.ZodType<T>, data: unknown, what: string): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, `Qurani.ai returned an unexpected ${what} response.`);
  }
  return parsed.data;
}

const enc = encodeURIComponent;

/**
 * Integrity: for Arabic Quran editions, attach our canonical text (when our DB holds an approved
 * edition) and whether the provider text matches it. Clients display `canonicalText` first.
 * Best-effort — Discover still works without a database.
 */
export async function attachCanonical(ayahs: DiscoverAyah[], edition: DiscoverEdition | null, pool?: mysql.Pool | null) {
  if (!edition || edition.type !== 'quran' || ayahs.length === 0) return;
  const db = pool === undefined ? getMysqlPool() : pool;
  if (!db) return;
  try {
    const [eds] = await db.query<mysql.RowDataPacket[]>(
      `SELECT id FROM quran_editions WHERE is_approved = TRUE AND is_active = TRUE
       ORDER BY is_demo_sample ASC, name ASC LIMIT 1`,
    );
    if (eds.length === 0) return;
    const editionId = String(eds[0].id);
    const tuples = ayahs.map(() => '(?, ?)').join(', ');
    const params: Array<string | number> = [editionId];
    for (const a of ayahs) params.push(a.surah.number, a.numberInSurah);
    const [rows] = await db.query<mysql.RowDataPacket[]>(
      `SELECT surah_number, ayah_number, text_canonical FROM quran_ayahs
       WHERE edition_id = ? AND (surah_number, ayah_number) IN (${tuples})`,
      params,
    );
    const byRef = new Map(rows.map((r) => [`${r.surah_number}:${r.ayah_number}`, String(r.text_canonical)]));
    for (const a of ayahs) {
      const canonical = byRef.get(`${a.surah.number}:${a.numberInSurah}`) ?? null;
      a.canonicalText = canonical;
      a.canonicalMatch = canonical === null ? null : sameAyahText(canonical, a.text, a.surah.number, a.numberInSurah);
    }
  } catch (err) {
    console.warn('[discover] canonical cross-check skipped:', (err as Error).message);
  }
}

// ---------------------------------------------------------------------------
// Public operations
// ---------------------------------------------------------------------------

export function getDiscoverStatus(): DiscoverStatus {
  const client = getQuraniClient();
  return {
    enabled: client.enabled,
    reason: client.disabledReason,
    provider: { name: QURANI_PROVIDER.name, url: QURANI_PROVIDER.url, termsUrl: QURANI_PROVIDER.termsUrl, baseUrl: client.baseUrl },
    circuitOpen: client.isCircuitOpen(),
    cache: client.cache.stats(),
    persistentCache: client.persistentStats,
    lastError: client.lastError,
    lastLatencyMs: client.lastLatencyMs,
  };
}

export type EditionFilter =
  | { by: 'format'; value: 'text' | 'audio' }
  | { by: 'type'; value: string }
  | { by: 'language'; value: string };

export async function listEditions(filter: EditionFilter): Promise<{ editions: DiscoverEdition[]; source: DiscoverSource }> {
  if (filter.by === 'type' && !/^[a-z]{2,32}$/.test(filter.value)) {
    throw new DiscoverInputError('INVALID_TYPE', 'Edition type must be a word such as translation, tafsir or quran.');
  }
  if (filter.by === 'language' && !/^[a-z]{2,4}$/.test(filter.value)) {
    throw new DiscoverInputError('INVALID_LANGUAGE', 'Language must be an ISO code such as en, ar or ur.');
  }
  const { data, cached, fetchedAt } = await getQuraniClient().get(`edition/${filter.by}/${enc(filter.value)}`, TTL.editions);
  const raw = parseOrThrow(z.array(EditionSchema), data, 'edition list');
  const editions = raw.map(mapEdition).sort((a, b) => a.language.localeCompare(b.language) || a.englishName.localeCompare(b.englishName));
  return { editions, source: source(null, cached, fetchedAt) };
}

export async function listLanguages(): Promise<{ languages: string[]; source: DiscoverSource }> {
  const { data, cached, fetchedAt } = await getQuraniClient().get('edition/language', TTL.editions);
  const languages = parseOrThrow(z.array(z.string()), data, 'language list').slice().sort();
  return { languages, source: source(null, cached, fetchedAt) };
}

export async function listReciters(): Promise<{ reciters: DiscoverReciter[]; source: DiscoverSource }> {
  const { data, cached, fetchedAt } = await getQuraniClient().get('edition/format/audio', TTL.editions);
  const raw = parseOrThrow(z.array(EditionSchema), data, 'audio edition list');
  // Coverage comes from the CDN survey (audio-catalog.ts); editions added since then fall back
  // to what the provider advertises.
  const reciters = groupReciters(raw).map((r) => {
    const known = WHOLE_SURAH_AUDIO.has(r.identifier) || PER_AYAH_AUDIO.has(r.identifier);
    return {
      ...r,
      perAyahAudio: known ? PER_AYAH_AUDIO.has(r.identifier) : r.hasVerseByVerseAudio,
      wholeSurahAudio: known ? WHOLE_SURAH_AUDIO.has(r.identifier) : r.hasSurahAudio,
    };
  });
  return { reciters, source: source(null, cached, fetchedAt) };
}

/** One ayah in one or more editions (e.g. Arabic + translation + tafsir). */
export async function getAyah(reference: string, editions: string[]): Promise<DiscoverAyahResult> {
  const ref = parseAyahReference(reference);
  const client = getQuraniClient();
  const { data, cached, fetchedAt } =
    editions.length === 1
      ? await client.get(`ayah/${enc(ref.ref)}/${enc(editions[0])}`, TTL.text)
      : await client.get(`ayah/${enc(ref.ref)}/editions/${editions.map(enc).join(',')}`, TTL.text);
  const rawList = Array.isArray(data) ? data : [data];
  const parsed = parseOrThrow(z.array(AyahSchema), rawList, 'ayah');
  const ayahs = parsed.map((raw) => {
    if (!raw.edition) throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, 'Ayah response has no edition.');
    const edition = mapEdition(raw.edition);
    return { ...mapAyah(raw, null), edition };
  });
  // Guard against a provider answering with a different ayah than requested.
  for (const a of ayahs) {
    if (a.surah.number !== ref.surah || a.numberInSurah !== ref.ayah) {
      throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, 'Qurani.ai returned a different ayah than requested.');
    }
  }
  for (const a of ayahs) await attachCanonical([a], a.edition);
  return { ayahs, source: source(ayahs[0]?.edition ?? null, cached, fetchedAt) };
}

export async function getRandomAyah(editions: string[]): Promise<DiscoverAyahResult> {
  // Pick the ayah ourselves so the request is a normal (cacheable, verified) ayah lookup.
  const n = 1 + Math.floor(Math.random() * 6236);
  return getAyah(String(n), editions);
}

export async function getPassage(kind: DiscoverPassageKind, n: number | null, edition: string): Promise<DiscoverPassage> {
  assertEditionId(edition);
  const path =
    kind === 'sajda'
      ? `sajda/${enc(edition)}`
      : `${kind}/${assertPassageNumber(kind, Number(n))}/${enc(edition)}`;
  const { data, cached, fetchedAt } = await getQuraniClient().get(path, TTL.text);
  const raw = parseOrThrow(PassageSchema, data, kind);
  const ed = raw.edition ? mapEdition(raw.edition) : null;

  let fallbackSurah = null;
  if (kind === 'surah') {
    const meta = SURAHS_114[Number(n) - 1];
    fallbackSurah = mapSurahRef({
      number: Number(n),
      name: raw.name ?? meta.arabic,
      englishName: raw.englishName ?? meta.translit,
      englishNameTranslation: raw.englishNameTranslation ?? meta.english,
      revelationType: raw.revelationType ?? (meta.place === 'makkah' ? 'Meccan' : 'Medinan'),
      numberOfAyahs: raw.numberOfAyahs ?? meta.ayahs,
    });
  }
  const ayahs = raw.ayahs.map((a) => mapAyah(a, fallbackSurah));
  const expected = kind === 'surah' ? SURAHS_114[Number(n) - 1].ayahs : 0;
  // Recordings in other riwayat (e.g. al-Duri: 41 ayahs in surah 78) use another counting school.
  // Audio editions are still returned (getAudioManifest falls back to the whole-surah file);
  // a text edition that does not match our Hafs numbering cannot be shown beside it.
  if (kind === 'surah' && ayahs.length !== expected && ed?.format !== 'audio') {
    throw new QuraniProviderError('NUMBERING_DIFFERS', 422, numberingMessage(ed, Number(n), ayahs.length, expected));
  }
  await attachCanonical(ayahs, ed);
  return {
    kind,
    number: kind === 'sajda' ? 0 : Number(n),
    edition: ed,
    audioUrl: kind === 'surah' ? safeMediaUrl(raw.audio) : null,
    ayahs,
    source: source(ed, cached, fetchedAt),
  };
}

export interface SearchParams {
  keyword: string;
  language?: string;
  edition?: string;
  surah?: number;
  exact: boolean;
  limit: number;
  offset: number;
}

export async function search(params: SearchParams): Promise<DiscoverSearchResult> {
  const keyword = params.keyword.trim();
  if (keyword.length < 2 || keyword.length > 100) {
    throw new DiscoverInputError('INVALID_QUERY', 'Search text must be 2–100 characters.');
  }
  const qs = new URLSearchParams();
  if (params.edition) qs.set('editionIdentifier', assertEditionId(params.edition));
  else if (params.language) {
    if (!/^[a-z]{2,4}$/.test(params.language)) throw new DiscoverInputError('INVALID_LANGUAGE', 'Language must be an ISO code.');
    qs.set('language', params.language);
  }
  if (params.surah !== undefined) {
    if (!Number.isInteger(params.surah) || params.surah < 1 || params.surah > 114) {
      throw new DiscoverInputError('INVALID_SURAH', 'Surah filter must be between 1 and 114.');
    }
    qs.set('surahNumber', String(params.surah));
  }
  const limit = Math.min(20, Math.max(1, Math.trunc(params.limit))); // Provider maximum is 20.
  const offset = Math.max(0, Math.trunc(params.offset));
  qs.set('exactSearch', String(params.exact));
  qs.set('limit', String(limit));
  qs.set('offset', String(offset));

  const { data, cached, fetchedAt } = await getQuraniClient().get(`search/${enc(keyword)}?${qs.toString()}`, TTL.search);
  const raw = parseOrThrow(SearchSchema, data, 'search');
  const edition = raw.edition ? mapEdition(raw.edition) : null;
  const hits = raw.ayahs.map((a) => ({
    ...mapAyah(a, null),
    relevanceScore: a.similarity?.relevanceScore ?? null,
  }));
  await attachCanonical(hits, edition);
  return {
    keyword: raw.keyword || keyword,
    normalizedKeyword: raw.normalizedKeyword,
    isArabic: raw.isArabic,
    exactSearch: raw.exactSearch,
    searchType: raw.searchType,
    count: raw.count,
    limit,
    offset,
    hits,
    edition,
    source: source(edition, cached, fetchedAt),
  };
}

export async function getTajweed(reference: string): Promise<DiscoverTajweedResult> {
  const ref = parseAyahReference(reference);
  const { data, cached, fetchedAt } = await getQuraniClient().get(`ayah/${enc(ref.ref)}/tajweed`, TTL.text);
  const raw = parseOrThrow(TajweedSchema, data, 'tajweed');
  if (raw.surah_number !== ref.surah || raw.ayah_number !== ref.ayah) {
    throw new QuraniProviderError('PROVIDER_INVALID_RESPONSE', 502, 'Qurani.ai returned tajweed for a different ayah.');
  }
  return {
    surahNumber: ref.surah,
    ayahNumber: ref.ayah,
    words: mapTajweedWords(raw),
    source: { ...source(null, cached, fetchedAt), editionIdentifier: 'tajweed', editionName: 'Tajweed rules' },
  };
}

/** Per-ayah audio URLs for a range inside one surah (plus the whole-surah file when available). */
/** User-facing explanation of a riwayah ayah-count difference. */
export function numberingMessage(ed: DiscoverEdition | null, surah: number, got: number, expected: number): string {
  const riwayah = ed?.narratorIdentifier ? `the ${ed.narratorIdentifier.replace(/^quran-/, '')} riwayah` : 'a different riwayah';
  const name = ed?.englishName ?? 'This edition';
  return `${name} follows ${riwayah}, which counts Surah ${surah} as ${got} ayahs; our verified text (Hafs) has ${expected}. Ayah-by-ayah highlighting is not possible — choose a Hafs reciter for that.`;
}

export async function getAudioManifest(
  reciter: string,
  surahNumber: number,
  fromAyah: number,
  toAyah: number,
): Promise<DiscoverAudioManifest> {
  assertEditionId(reciter, 'reciter');
  assertPassageNumber('surah', surahNumber);
  const count = SURAHS_114[surahNumber - 1].ayahs;
  if (!Number.isInteger(fromAyah) || !Number.isInteger(toAyah) || fromAyah < 1 || toAyah > count || fromAyah > toAyah) {
    throw new DiscoverInputError('INVALID_RANGE', `Ayah range must be within 1–${count} and from ≤ to.`);
  }
  const passage = await getPassage('surah', surahNumber, reciter);
  if (passage.edition?.format !== 'audio') {
    throw new DiscoverInputError('NOT_AN_AUDIO_EDITION', `"${reciter}" is not an audio edition.`);
  }
  // The surah endpoint omits the riwayah; the (cached) reciter directory has it.
  const narration =
    passage.edition?.narratorIdentifier ??
    (await listReciters().catch(() => null))?.reciters.find((r) => r.identifier === reciter)?.narratorIdentifier ??
    null;
  const edition = passage.edition ? { ...passage.edition, narratorIdentifier: narration } : null;
  const numberingNotice =
    passage.ayahs.length !== count ? numberingMessage(edition, surahNumber, passage.ayahs.length, count) : null;
  const tracks = (numberingNotice ? [] : passage.ayahs)
    .filter((a) => a.numberInSurah >= fromAyah && a.numberInSurah <= toAyah && a.audioUrl)
    .map((a) => ({
      surahNumber,
      ayahNumber: a.numberInSurah,
      globalNumber: a.number,
      url: a.audioUrl as string,
      urlLow: a.audioUrlLow,
    }));
  return {
    reciter,
    surahNumber,
    fromAyah,
    toAyah,
    surahAudioUrl: passage.audioUrl,
    tracks,
    narration,
    numberingNotice,
    source: passage.source,
  };
}
