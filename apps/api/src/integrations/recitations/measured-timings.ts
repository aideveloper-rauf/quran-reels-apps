/**
 * Turns the published word times of a whole-surah recording into the times of one clip
 * (pure functions, no files or database; tested in tests/studio-recitation.test.ts).
 *
 * Reciters often stop and say a phrase again, so the published list may hold a word twice. The
 * Studio needs every word exactly once and in order ("words"); the other times are kept beside
 * it ("repeats"), so the highlight can go back together with the reciter.
 */

/** One heard word in a whole-surah recording (word-sync/, same wordId as quran_words.id). */
export interface HeardWord {
  wordId: number;
  ayah: number;
  startMs: number;
  endMs: number;
}

/** [wordId, startMs, endMs, confidence] */
export type MeasuredWord = [number, number, number, number];
/** [wordId, startMs, endMs] */
export type RepeatedWord = [number, number, number];
export interface MeasuredTimings {
  words: MeasuredWord[];
  repeats: RepeatedWord[];
}

const MIN_WORD_MS = 20;
/** Published times are automatic but checked; a word without a time of its own is placed by its neighbours. */
const MEASURED = 0.97;
const PLACED = 0.5;
const BISMILLAH_WORDS = 4;

/** The part of the recording that holds the chosen ayahs, in the order heard. Null when it is not there. */
export function heardInRange(heard: HeardWord[], from: number, to: number): { words: HeardWord[]; before: HeardWord | null; after: HeardWord | null } | null {
  const first = heard.findIndex((w) => w.ayah === from);
  if (first < 0) return null;
  // Up to where the next ayah begins for the first time.
  let end = heard.findIndex((w, i) => i > first && w.ayah > to);
  if (end < 0) end = heard.length;
  // A Bismillah that the reciter does not say is listed without a length.
  const words = heard.slice(first, end).filter((w) => w.ayah >= from && w.ayah <= to && w.endMs > w.startMs);
  if (!words.some((w) => w.ayah === to)) return null;
  return { words, before: heard[first - 1] ?? null, after: heard[end] ?? null };
}

/**
 * Every expected word once, in order, inside [0, durationMs], plus the repeats.
 * Times are shifted by -offsetMs (where the clip was cut). Null when too few words were heard.
 */
export function fitMeasuredWords(expected: number[], heard: HeardWord[], offsetMs: number, durationMs: number): MeasuredTimings | null {
  const index = new Map(expected.map((id, i) => [id, i]));
  const main: Array<{ s: number; e: number } | null> = expected.map(() => null);
  const repeats: RepeatedWord[] = [];
  let last = -1;
  let found = 0;
  const clamp = (v: number) => Math.max(0, Math.min(durationMs, Math.round(v - offsetMs)));
  for (const w of [...heard].sort((a, b) => a.startMs - b.startMs)) {
    const i = index.get(w.wordId);
    if (i === undefined) continue;
    const s = clamp(w.startMs);
    const e = clamp(w.endMs);
    if (i > last) {
      main[i] = { s, e };
      last = i;
      found += 1;
    } else if (e > s) {
      repeats.push([w.wordId, s, e]);
    }
  }
  // Our text begins Ayah 1 with the Bismillah; about 1 in 15 recordings leaves its four words out.
  const unsaid = main.findIndex((m) => m !== null);
  const lead = unsaid > 0 && unsaid <= BISMILLAH_WORDS ? unsaid : 0;
  if (found === 0 || found < (expected.length - lead) * 0.6) return null;

  const words: MeasuredWord[] = [];
  let i = 0;
  let prevEnd = 0;
  while (i < expected.length) {
    const own = main[i];
    if (own) {
      const s = Math.max(prevEnd, own.s);
      const e = Math.max(s + MIN_WORD_MS, own.e);
      words.push([expected[i], s, e, MEASURED]);
      prevEnd = e;
      i += 1;
      continue;
    }
    // Words without a time share the room up to the next heard word.
    let j = i;
    while (j < expected.length && !main[j]) j += 1;
    const until = j < expected.length ? main[j]!.s : durationMs;
    const n = j - i;
    // Words nobody says pass in an instant (the highlight skips them) instead of filling the silence.
    const step = i < lead ? MIN_WORD_MS : Math.max(MIN_WORD_MS, Math.floor(Math.max(0, until - prevEnd) / n));
    for (let k = i; k < j; k += 1) {
      words.push([expected[k], prevEnd, prevEnd + step, PLACED]);
      prevEnd += step;
    }
    i = j;
  }
  // Pushed past the end by very short words: move the last ones back.
  let limit = durationMs;
  for (let k = words.length - 1; k >= 0 && words[k][2] > limit; k -= 1) {
    words[k][2] = limit;
    words[k][1] = Math.min(words[k][1], limit - MIN_WORD_MS);
    limit = words[k][1];
  }
  if (limit < 0) return null;
  return { words, repeats };
}

/**
 * The quietest place to cut near a wanted time: the frame closest to `target` among those nearly as
 * quiet as the quietest one between `lo` and `hi`. Levels are dB, one per 20 ms.
 */
export function quietCut(levels: number[], lo: number, hi: number, target: number, frameMs = 20): number {
  const a = Math.max(0, Math.floor(lo / frameMs));
  const b = Math.min(levels.length - 1, Math.floor(hi / frameMs));
  if (b <= a) return Math.max(0, Math.round(target));
  const soft = (k: number) => (levels[Math.max(0, k - 1)] + levels[k] + levels[Math.min(levels.length - 1, k + 1)]) / 3;
  let min = Infinity;
  for (let k = a; k <= b; k += 1) min = Math.min(min, soft(k));
  let best = a;
  let dist = Infinity;
  for (let k = a; k <= b; k += 1) {
    const d = Math.abs(k * frameMs - target);
    if (soft(k) <= min + 3 && d < dist) {
      best = k;
      dist = d;
    }
  }
  return best * frameMs;
}

/** Reads recitations.word_timings_json; null when absent or malformed. */
export function parseMeasuredTimings(value: unknown): MeasuredTimings | null {
  let v = value;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v);
    } catch {
      return null;
    }
  }
  const o = v as { words?: unknown; repeats?: unknown } | null;
  const rows = (x: unknown, n: number) => Array.isArray(x) && x.every((r) => Array.isArray(r) && r.length === n && r.every((c) => Number.isFinite(c)));
  if (!o || !rows(o.words, 4) || !rows(o.repeats ?? [], 3) || (o.words as unknown[]).length === 0) return null;
  return { words: o.words as MeasuredWord[], repeats: (o.repeats ?? []) as RepeatedWord[] };
}

/** The measured times of exactly these words (a project may use only some of the clip's ayahs). */
export function timingsForWords(measured: MeasuredTimings, wordIds: number[]): MeasuredTimings | null {
  const byId = new Map(measured.words.map((w) => [w[0], w]));
  const words = wordIds.map((id) => byId.get(id));
  if (words.some((w) => !w)) return null;
  const out = words as MeasuredWord[];
  // The chosen order must be the recited order.
  for (let i = 1; i < out.length; i += 1) if (out[i][1] < out[i - 1][2]) return null;
  const wanted = new Set(wordIds);
  return { words: out, repeats: measured.repeats.filter((r) => wanted.has(r[0])) };
}
