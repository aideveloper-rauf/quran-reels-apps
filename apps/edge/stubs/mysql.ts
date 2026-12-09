/**
 * Edge replacement for apps/api/src/database/mysql.ts. There is no database on the edge; the
 * Worker registers a read-only source of our verified Quran text (the exported files), and this
 * stand-in answers the two queries the shared Qurani code makes for its integrity check
 * (attachCanonical): the approved edition id and text_canonical for given ayahs. Any other
 * query (e.g. the content cache) gets no rows, which the shared code treats as a cache miss.
 */
type SurahText = (surah: number) => Promise<Map<number, string> | null>;

let source: { editionId: string; surahText: SurahText } | null = null;

export function setEdgeQuranSource(next: { editionId: string; surahText: SurahText } | null): void {
  source = next;
}

const pool = {
  async query(sql: string, params: unknown[] = []): Promise<[unknown[], unknown[]]> {
    if (!source) return [[], []];
    if (/FROM\s+quran_editions/i.test(sql)) return [[{ id: source.editionId }], []];
    if (/FROM\s+quran_ayahs/i.test(sql)) {
      const rows: Array<{ surah_number: number; ayah_number: number; text_canonical: string }> = [];
      for (let i = 1; i + 1 < params.length; i += 2) {
        const surah = Number(params[i]);
        const ayah = Number(params[i + 1]);
        const text = (await source.surahText(surah))?.get(ayah);
        if (text !== undefined) rows.push({ surah_number: surah, ayah_number: ayah, text_canonical: text });
      }
      return [rows, []];
    }
    return [[], []];
  },
  async execute(): Promise<[unknown[], unknown[]]> {
    return [[], []];
  },
};

export function getMysqlPool(): typeof pool | null {
  return source ? pool : null;
}
export async function closeMysqlPool(): Promise<void> {}
export async function checkMysqlHealth() {
  return { configured: false, ok: false };
}
