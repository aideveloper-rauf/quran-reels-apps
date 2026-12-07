import type mysql from 'mysql2/promise';

/**
 * Validates and normalizes the Ayah range a recording claims to cover.
 * - `fullSurah: true` (or ayahEnd = 0) means the file is the complete Surah.
 * - The range must lie within the Surah's real Ayah count, with start <= end.
 * Returns the normalized range, or an error message for the client.
 */
export async function resolveAyahRange(
  pool: mysql.Pool,
  input: { surahNumber: number; ayahStart?: number; ayahEnd?: number; fullSurah?: boolean },
): Promise<{ ayahStart: number; ayahEnd: number } | { error: string }> {
  const [rows] = await pool.query<mysql.RowDataPacket[]>(
    'SELECT ayah_count FROM quran_surahs WHERE surah_number = ?',
    [input.surahNumber],
  );
  if (rows.length === 0) return { error: `Surah ${input.surahNumber} does not exist.` };
  const ayahCount = Number(rows[0].ayah_count);

  if (input.fullSurah || !input.ayahEnd) {
    return { ayahStart: 1, ayahEnd: ayahCount };
  }
  const ayahStart = Number(input.ayahStart ?? 1);
  const ayahEnd = Number(input.ayahEnd);
  if (!Number.isInteger(ayahStart) || !Number.isInteger(ayahEnd) || ayahStart < 1 || ayahEnd < ayahStart) {
    return { error: 'Ayah range is invalid: the start Ayah must be 1 or more and not after the end Ayah.' };
  }
  if (ayahEnd > ayahCount) {
    return { error: `Surah ${input.surahNumber} has only ${ayahCount} Ayahs (requested up to ${ayahEnd}).` };
  }
  return { ayahStart, ayahEnd };
}
