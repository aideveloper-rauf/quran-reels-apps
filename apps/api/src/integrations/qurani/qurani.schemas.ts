/**
 * Validation of Qurani.ai responses and mapping to our Discover types.
 * Schemas were recorded from live responses on 2026-12-08 (not just from the docs, which
 * contain sample mismatches). They are intentionally tolerant of extra fields.
 */
import { z } from 'zod';
import type {
  DiscoverAyah,
  DiscoverEdition,
  DiscoverReciter,
  DiscoverSurahRef,
  DiscoverTajweedWord,
} from '@quran-reels/shared-types';

/** Media hosts the provider serves from. Anything else is dropped before reaching clients. */
export const ALLOWED_MEDIA_HOSTS = new Set(['quranhub.b-cdn.net']);

export function safeMediaUrl(value: unknown): string | null {
  if (typeof value !== 'string' || !value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !ALLOWED_MEDIA_HOSTS.has(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const LocalizedSchema = z.record(z.string(), z.string()).nullable().optional();

export const EditionSchema = z.looseObject({
  identifier: z.string().min(1),
  language: z.string().default(''),
  name: z.string().default(''),
  englishName: z.string().nullable().optional(),
  format: z.string().default('text'),
  type: z.string().default(''),
  direction: z.string().nullable().optional(),
  narratorIdentifier: z.string().nullable().optional(),
  imageUrl: z.string().nullable().optional(),
  shortDescription: LocalizedSchema,
  nationality: LocalizedSchema,
  recitationType: z.string().nullable().optional(),
});
export type RawEdition = z.infer<typeof EditionSchema>;

export const SurahRefSchema = z.looseObject({
  number: z.number().int().min(1).max(114),
  name: z.string(),
  englishName: z.string().default(''),
  englishNameTranslation: z.string().default(''),
  revelationType: z.string().default(''),
  numberOfAyahs: z.number().int().positive(),
});

// false, true, a sajda id (number) or an object — any truthy value marks a sajda ayah.
const SajdaSchema = z.union([z.boolean(), z.number(), z.looseObject({}), z.null()]).optional();

export const AyahSchema = z.looseObject({
  number: z.number().int().min(1).max(6236),
  // Tafsir editions return null where one commentary covers several ayahs (e.g. Ibn Kathir 2:251).
  text: z.string().nullable().transform((v) => v ?? ''),
  numberInSurah: z.number().int().min(1).max(286),
  surah: SurahRefSchema.optional(),
  edition: EditionSchema.optional(),
  juz: z.number().int().optional(),
  manzil: z.number().int().optional(),
  page: z.number().int().optional(),
  ruku: z.number().int().optional(),
  hizbQuarter: z.number().int().optional(),
  hizb: z.number().int().optional(),
  sajda: SajdaSchema,
  audio: z.string().nullable().optional(),
  audioSecondary: z.array(z.string()).nullable().optional(),
});
export type RawAyah = z.infer<typeof AyahSchema>;

export const PassageSchema = z.looseObject({
  number: z.number().int().optional(),
  ayahs: z.array(AyahSchema),
  edition: EditionSchema.optional(),
  // Surah passages carry the surah fields at the top level.
  name: z.string().optional(),
  englishName: z.string().optional(),
  englishNameTranslation: z.string().optional(),
  revelationType: z.string().optional(),
  numberOfAyahs: z.number().int().optional(),
  audio: z.string().nullable().optional(),
});

export const SearchSchema = z.looseObject({
  keyword: z.string().default(''),
  normalizedKeyword: z.string().default(''),
  isArabic: z.boolean().default(false),
  exactSearch: z.boolean().default(true),
  searchType: z.string().default(''),
  count: z.number().int().default(0),
  ayahs: z.array(
    AyahSchema.extend({
      similarity: z.looseObject({ relevanceScore: z.number().nullable().optional() }).nullable().optional(),
    }),
  ),
  edition: EditionSchema.optional(),
});

export const TajweedSchema = z.looseObject({
  surah_number: z.number().int(),
  ayah_number: z.number().int(),
  words: z.array(
    z.looseObject({
      position: z.number().int(),
      text: z.string(),
      location: z.string().default(''),
      tajweed: z
        .looseObject({
          rules: z
            .array(
              z.looseObject({
                cls: z.string(),
                len: z.number().int().default(1),
                span: z.string().default(''),
                offset: z.number().int(),
              }),
            )
            .default([]),
        })
        .nullable()
        .optional(),
    }),
  ),
});

export function mapEdition(e: RawEdition): DiscoverEdition {
  const dir = e.direction === 'rtl' || e.direction === 'ltr' ? e.direction : null;
  return {
    identifier: e.identifier,
    language: e.language,
    name: e.name,
    englishName: e.englishName ?? e.name,
    format: e.format,
    type: e.type,
    direction: dir,
    narratorIdentifier: e.narratorIdentifier ?? null,
    imageUrl: safeMediaUrl(e.imageUrl),
  };
}

export function mapSurahRef(s: z.infer<typeof SurahRefSchema>): DiscoverSurahRef {
  return {
    number: s.number,
    name: s.name,
    englishName: s.englishName,
    englishNameTranslation: s.englishNameTranslation,
    revelationType: s.revelationType,
    numberOfAyahs: s.numberOfAyahs,
  };
}

export function mapAyah(a: RawAyah, fallbackSurah: DiscoverSurahRef | null): DiscoverAyah {
  const surah = a.surah ? mapSurahRef(a.surah) : fallbackSurah;
  if (!surah) {
    throw new Error(`Ayah ${a.number} has no surah reference.`);
  }
  const secondary = Array.isArray(a.audioSecondary) ? a.audioSecondary : [];
  return {
    number: a.number,
    numberInSurah: a.numberInSurah,
    surah,
    text: a.text.replace(/^\uFEFF/, ''),
    juz: a.juz ?? 0,
    manzil: a.manzil ?? 0,
    page: a.page ?? 0,
    ruku: a.ruku ?? 0,
    hizbQuarter: a.hizbQuarter ?? 0,
    sajda: Boolean(a.sajda),
    audioUrl: safeMediaUrl(a.audio),
    audioUrlLow: safeMediaUrl(secondary[0]),
  };
}

/**
 * Convert a provider tajweed offset (1-based UTF-8 byte position, verified against live data:
 * in "ٱلۡحَمۡدُ" the rule on "م" has offset 11) to a 0-based UTF-16 index. Returns -1 when the
 * offset does not land on a character boundary.
 */
export function byteOffsetToIndex(text: string, oneBasedByteOffset: number): number {
  const target = oneBasedByteOffset - 1;
  let bytes = 0;
  let index = 0;
  for (const ch of text) {
    if (bytes === target) return index;
    const cp = ch.codePointAt(0)!;
    bytes += cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
    index += ch.length;
  }
  return -1;
}

const foldYa = (t: string) => t.replace(/\u0649/g, '\u064A');

export function mapTajweedWords(raw: z.infer<typeof TajweedSchema>): DiscoverTajweedWord[] {
  return raw.words
    .slice()
    .sort((x, y) => x.position - y.position)
    .map((w) => ({
      position: w.position,
      location: w.location,
      text: w.text,
      rules: (w.tajweed?.rules ?? []).flatMap((r) => {
        const offset = byteOffsetToIndex(w.text, r.offset);
        // Keep a rule only if the letters at that position are exactly the span it names —
        // never colour the wrong letters.
        if (offset < 0 || !r.span) return [];
        const actual = w.text.slice(offset, offset + r.span.length);
        // The provider sometimes names ي (ya) as ى (alif maqsura) in a span; the position is still right.
        if (foldYa(actual) !== foldYa(r.span)) return [];
        return [{ cls: r.cls, span: actual, offset, len: actual.length }];
      }),
    }));
}

/** Group audio editions (one per type: surah / versebyverse / wordbyword) into reciters. */
export function groupReciters(editions: RawEdition[]): DiscoverReciter[] {
  const byId = new Map<string, DiscoverReciter>();
  for (const e of editions) {
    if (e.format !== 'audio') continue;
    let r = byId.get(e.identifier);
    if (!r) {
      r = {
        identifier: e.identifier,
        name: e.name,
        englishName: e.englishName ?? e.name,
        imageUrl: safeMediaUrl(e.imageUrl),
        description: e.shortDescription ?? null,
        nationality: e.nationality ?? null,
        narratorIdentifier: e.narratorIdentifier ?? null,
        recitationType: e.recitationType ?? null,
        hasSurahAudio: false,
        hasVerseByVerseAudio: false,
        hasWordByWordAudio: false,
        language: e.language,
        isQuranRecitation: e.language === 'ar' && e.narratorIdentifier === 'quran-hafs',
        perAyahAudio: false,
        wholeSurahAudio: false,
      };
      byId.set(e.identifier, r);
    }
    if (!r.imageUrl) r.imageUrl = safeMediaUrl(e.imageUrl);
    if (e.type === 'surah') r.hasSurahAudio = true;
    if (e.type === 'versebyverse') r.hasVerseByVerseAudio = true;
    if (e.type === 'wordbyword') r.hasWordByWordAudio = true;
  }
  return [...byId.values()].sort((a, b) => a.englishName.localeCompare(b.englishName));
}

/**
 * Comparison key for Arabic text across editions: letters only, with orthographic variants folded
 * (hamza carriers, alif forms, alif maqsura, ta marbuta, and "ءا" vs "آ"/"ا" spellings).
 * Used only to compare; never to display or store Quran text.
 */
export function arabicComparisonKey(text: string): string {
  return text
    .replace(/\uFEFF/g, '')
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // أ إ آ ٱ → ا
    .replace(/\u0621\u0627/g, '\u0627') // ءا → ا
    .replace(/\u0649/g, '\u064A') // ى → ي
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(/[^\u0621-\u064A]/g, '');
}

/** Key of "بسم الله الرحمن الرحيم", which some editions prefix to ayah 1 of every surah. */
export const BISMILLAH_KEY = arabicComparisonKey('\u0628\u0633\u0645 \u0627\u0644\u0644\u0647 \u0627\u0644\u0631\u062D\u0645\u0646 \u0627\u0644\u0631\u062D\u064A\u0645');

/**
 * True when two texts of the same ayah agree, allowing for the Bismillah being prefixed to ayah 1
 * (surahs other than Al-Fatihah and At-Tawbah) in one edition and not the other.
 */
export function sameAyahText(a: string, b: string, surah: number, ayah: number): boolean {
  let ka = arabicComparisonKey(a);
  let kb = arabicComparisonKey(b);
  if (ka === kb) return true;
  if (ayah === 1 && surah !== 1 && surah !== 9) {
    if (ka.startsWith(BISMILLAH_KEY)) ka = ka.slice(BISMILLAH_KEY.length);
    if (kb.startsWith(BISMILLAH_KEY)) kb = kb.slice(BISMILLAH_KEY.length);
  }
  return ka === kb;
}
