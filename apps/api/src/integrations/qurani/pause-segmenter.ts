/**
 * Splits a whole-surah recording into its ayahs using the reciter's pauses.
 *
 * Reciters stop between ayahs. We find every silence in the recording, then choose exactly
 * N-1 of them (N ayahs) with dynamic programming: longer, deeper pauses score higher, and each
 * resulting ayah should last roughly in proportion to its letters (compared on a log scale, so
 * a reciter who speeds up or slows down through the surah is not penalised).
 */
import { spawn } from 'node:child_process';
import { resolveMediaBin } from '../../lib/media-bin.js';

const FRAME_MS = 20;
const SAMPLE_RATE = 8000;

export interface Pause {
  startMs: number;
  endMs: number;
  /** 0..1: how far below the speech level the pause sits. */
  depth: number;
}

/** RMS level (dB) of each 20 ms frame of an audio file or URL. */
export async function frameLevels(source: string): Promise<number[]> {
  const ffmpeg = await resolveMediaBin('ffmpeg');
  const perFrame = (SAMPLE_RATE * FRAME_MS) / 1000;
  return new Promise((resolve, reject) => {
    const proc = spawn(ffmpeg, ['-v', 'error', '-i', source, '-ac', '1', '-ar', String(SAMPLE_RATE), '-f', 's16le', 'pipe:1']);
    const levels: number[] = [];
    let carry: Buffer = Buffer.alloc(0);
    proc.stdout.on('data', (chunk: Buffer) => {
      const buf: Buffer = carry.length ? Buffer.concat([carry, chunk]) : chunk;
      const frameBytes = perFrame * 2;
      const whole = Math.floor(buf.length / frameBytes);
      for (let f = 0; f < whole; f += 1) {
        let sum = 0;
        for (let i = 0; i < perFrame; i += 1) {
          const v = buf.readInt16LE(f * frameBytes + i * 2) / 32768;
          sum += v * v;
        }
        levels.push(10 * Math.log10(sum / perFrame + 1e-10));
      }
      carry = buf.subarray(whole * frameBytes);
    });
    proc.on('error', reject);
    proc.on('close', (code) => (code === 0 && levels.length > 0 ? resolve(levels) : reject(new Error(`ffmpeg exited ${code}`))));
  });
}

function percentile(values: number[], p: number): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor(p * s.length)))];
}

/** Silences of at least minMs, relative to the recording's own noise floor and speech level. */
export function findPauses(levels: number[], minMs = 180): Pause[] {
  const floor = percentile(levels, 0.08);
  const speech = percentile(levels, 0.7);
  const threshold = floor + 0.3 * (speech - floor);
  const minFrames = Math.ceil(minMs / FRAME_MS);
  const pauses: Pause[] = [];
  let i = 0;
  while (i < levels.length) {
    if (levels[i] >= threshold) {
      i += 1;
      continue;
    }
    let j = i;
    let sum = 0;
    while (j < levels.length && levels[j] < threshold) sum += levels[j++];
    if (j - i >= minFrames && i > 0 && j < levels.length) {
      const mean = sum / (j - i);
      pauses.push({ startMs: i * FRAME_MS, endMs: j * FRAME_MS, depth: Math.min(1, Math.max(0, (speech - mean) / Math.max(1, speech - floor))) });
    }
    i = j;
  }
  return pauses;
}

/**
 * Picks N-1 pauses as ayah boundaries. Returns each ayah's [start, end] in ms, or null when the
 * recording does not have enough pauses to split it reliably.
 */
export function segmentByPausesScored(
  pauses: Pause[],
  letters: number[],
  durationMs: number,
  speechStartMs: number,
  speechEndMs: number,
): { segs: Array<{ startMs: number; endMs: number }>; score: number } | null {
  const n = letters.length;
  if (n === 1) return { segs: [{ startMs: 0, endMs: durationMs }], score: 0 };
  const candidates = pauses.filter((p) => p.startMs > speechStartMs && p.endMs < speechEndMs);
  if (candidates.length < n - 1) return null;

  const totalLetters = letters.reduce((a, b) => a + Math.max(1, b), 0);
  const msPerLetter = (speechEndMs - speechStartMs) / totalLetters;
  // A boundary sits where the next ayah's voice begins (just before the end of the pause).
  const at = candidates.map((p) => p.endMs - Math.min(120, (p.endMs - p.startMs) / 2));
  const gain = candidates.map((p) => Math.log1p(Math.min(2500, p.endMs - p.startMs) / 150) * (0.4 + 0.6 * p.depth));
  const cost = (k: number, from: number, to: number) => {
    const expected = Math.max(1, letters[k]) * msPerLetter;
    const r = Math.log(Math.max(1, to - from) / expected);
    return 1.4 * r * r;
  };

  const G = candidates.length;
  // dp[k][g]: best score with the end of ayah k (0-based, k < n-1) at candidate g.
  const NEG = -Infinity;
  const dp: Float64Array[] = Array.from({ length: n - 1 }, () => new Float64Array(G).fill(NEG));
  const from: Int32Array[] = Array.from({ length: n - 1 }, () => new Int32Array(G).fill(-1));
  for (let g = 0; g < G; g += 1) dp[0][g] = gain[g] - cost(0, speechStartMs, at[g]);
  for (let k = 1; k < n - 1; k += 1) {
    const expected = Math.max(1, letters[k]) * msPerLetter;
    let lo = 0;
    for (let g = k; g < G; g += 1) {
      // Only consider previous boundaries giving this ayah 1/6x..6x its expected length.
      while (lo < g && at[g] - at[lo] > expected * 6) lo += 1;
      let best = NEG;
      let arg = -1;
      for (let h = Math.max(lo, k - 1); h < g; h += 1) {
        if (dp[k - 1][h] === NEG) continue;
        const len = at[g] - at[h];
        if (len < expected / 6) break;
        const v = dp[k - 1][h] + gain[g] - cost(k, at[h], at[g]);
        if (v > best) {
          best = v;
          arg = h;
        }
      }
      dp[k][g] = best;
      from[k][g] = arg;
    }
  }
  let bestEnd = -1;
  let bestScore = NEG;
  for (let g = n - 2; g < G; g += 1) {
    if (dp[n - 2][g] === NEG) continue;
    const v = dp[n - 2][g] - cost(n - 1, at[g], speechEndMs);
    if (v > bestScore) {
      bestScore = v;
      bestEnd = g;
    }
  }
  if (bestEnd < 0) return null;
  const picks: number[] = [];
  for (let k = n - 2, g = bestEnd; k >= 0; k -= 1) {
    picks.unshift(g);
    g = from[k][g];
    if (k > 0 && g < 0) return null;
  }
  const starts = [0, ...picks.map((g) => Math.round(at[g]))];
  return {
    segs: starts.map((s, i) => ({ startMs: s, endMs: i === starts.length - 1 ? durationMs : starts[i + 1] })),
    score: bestScore,
  };
}

export function segmentByPauses(
  pauses: Pause[],
  letters: number[],
  durationMs: number,
  speechStartMs: number,
  speechEndMs: number,
): Array<{ startMs: number; endMs: number }> | null {
  return segmentByPausesScored(pauses, letters, durationMs, speechStartMs, speechEndMs)?.segs ?? null;
}

/** First and last voiced moments (ms) of the recording. */
export function speechSpan(levels: number[]): { startMs: number; endMs: number } {
  const floor = percentile(levels, 0.08);
  const speech = percentile(levels, 0.7);
  const threshold = floor + 0.3 * (speech - floor);
  let a = 0;
  while (a < levels.length && levels[a] < threshold) a += 1;
  let b = levels.length - 1;
  while (b > a && levels[b] < threshold) b -= 1;
  return { startMs: a * FRAME_MS, endMs: (b + 1) * FRAME_MS };
}
