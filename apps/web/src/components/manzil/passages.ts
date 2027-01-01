/** The passages of the Manzil; also read when the site is built (seo/content.ts), so nothing of the app is imported here. */
export interface ManzilSurah {
  surah: number;
  ranges: [from: number, to: number][];
}
export const MANZIL: ManzilSurah[] = [
  { surah: 1, ranges: [[1, 7]] },
  { surah: 2, ranges: [[1, 5], [163, 163], [255, 257], [284, 286]] },
  { surah: 3, ranges: [[18, 18], [26, 27]] },
  { surah: 7, ranges: [[54, 56]] },
  { surah: 17, ranges: [[110, 111]] },
  { surah: 23, ranges: [[115, 118]] },
  { surah: 37, ranges: [[1, 11]] },
  { surah: 55, ranges: [[33, 40]] },
  { surah: 59, ranges: [[21, 24]] },
  { surah: 72, ranges: [[1, 4]] },
  { surah: 109, ranges: [[1, 6]] },
  { surah: 112, ranges: [[1, 4]] },
  { surah: 113, ranges: [[1, 5]] },
  { surah: 114, ranges: [[1, 6]] },
];
export const ayahCount = (m: ManzilSurah) => m.ranges.reduce((n, [a, b]) => n + b - a + 1, 0);
export const TOTAL_AYAHS = MANZIL.reduce((n, m) => n + ayahCount(m), 0);
