/**
 * Word-timing aligner that runs inside the API.
 *
 * This is a faithful TypeScript port of `workers/alignment-worker/server.py` (same algorithm,
 * same output contract). `requestAlignment()` uses the Python worker when it is reachable and
 * falls back to this in-process implementation otherwise, so Auto Sync never fails just because
 * the separate worker process is not running ("fetch failed").
 *
 * Algorithm: decode the audio window to 16 kHz mono PCM with FFmpeg, compute a 20 ms RMS energy
 * envelope, find speech segments, then distribute canonical words over the speech time in
 * proportion to their Arabic letter count. Without readable audio it falls back to a
 * character-weighted distribution. Results are always `needs_review` (human approval required).
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { env } from '../../config/env.js';
import { resolveMediaBin } from '../../lib/media-bin.js';

export interface AlignRequest {
  editionId: string;
  reading: string;
  audioDurationMs: number;
  windowStartMs?: number;
  windowEndMs?: number;
  /** Local file path (local storage driver). */
  audioPath?: string;
  /** Signed http(s) URL (object storage); FFmpeg streams it directly. */
  audioUrl?: string;
  words: Array<{ wordId: number; tokenCanonical: string }>;
  /** Word indices where a new Ayah (or the first Ayah after an intro) begins. */
  segmentStarts?: number[];
  /**
   * Exact bounds of each segment (one per Ayah: segmentStarts.length + 1 entries) when the
   * recording was assembled from per-Ayah files. Used instead of estimating Ayah boundaries.
   */
  segmentBounds?: Array<{ startMs: number; endMs: number }>;
}

export interface AlignResult {
  editionId: string;
  reading: string;
  audioDurationMs: number;
  alignmentMethod: string;
  modelVersion: string;
  overallConfidence: number;
  status: 'needs_review' | 'approved';
  words: Array<{ wordId: number; startMs: number; endMs: number; confidence: number }>;
}

const MODEL_VERSION = 'energy-weighted-aligner-v1.0';
const COMBINING_MARK = /\p{M}/u;

/** Relative duration weight from base Arabic letters (diacritics ignored). */
function arabicCharWeight(token: string): number {
  let n = 0;
  for (const ch of token) if (!COMBINING_MARK.test(ch) && !/\s/.test(ch)) n += 1;
  return Math.max(2, n);
}

/** Decodes the window to 16 kHz mono s16le and returns 20 ms RMS frames (0..1), or null. */
async function analyzeAudioEnergy(source: string | undefined, windowStartMs: number, windowEndMs: number): Promise<number[] | null> {
  if (!source) return null;
  const isUrl = /^https?:\/\//i.test(source);
  if (!isUrl && !fs.existsSync(source)) return null;
  const ffmpeg = await resolveMediaBin('ffmpeg');
  const durationSec = Math.max(0.1, (windowEndMs - windowStartMs) / 1000);
  const args = ['-v', 'error', '-ss', (Math.max(0, windowStartMs) / 1000).toFixed(3), '-t', durationSec.toFixed(3), '-i', source, '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1'];
  const pcm = await new Promise<Buffer | null>((resolve) => {
    const chunks: Buffer[] = [];
    let size = 0;
    const proc = spawn(ffmpeg, args, { stdio: ['ignore', 'pipe', 'ignore'] });
    const timer = setTimeout(() => proc.kill('SIGKILL'), 30_000);
    proc.stdout.on('data', (c: Buffer) => {
      size += c.length;
      if (size > 64 * 1024 * 1024) proc.kill('SIGKILL'); // ~35 min of audio: refuse absurd input
      else chunks.push(c);
    });
    proc.on('error', () => {
      clearTimeout(timer);
      resolve(null);
    });
    proc.on('close', (code) => {
      clearTimeout(timer);
      resolve(code === 0 ? Buffer.concat(chunks) : null);
    });
  });
  const frameSamples = 320; // 20 ms at 16 kHz
  const frameBytes = frameSamples * 2;
  if (!pcm || pcm.length < frameBytes) return null;
  const energies: number[] = [];
  for (let off = 0; off + frameBytes <= pcm.length; off += frameBytes) {
    let sum = 0;
    for (let i = 0; i < frameSamples; i += 1) {
      const v = pcm.readInt16LE(off + i * 2);
      sum += v * v;
    }
    energies.push(Math.sqrt(sum / frameSamples) / 32768);
  }
  return energies.length ? energies : null;
}

/** Distributes words over speech segments in proportion to their Arabic letter count. */
function allocateWords(
  words: AlignRequest['words'],
  speechSegments: Array<[number, number]>,
  windowStartMs: number,
  windowEndMs: number,
  energies: number[] | null,
): AlignResult['words'] {
  const peak = energies ? Math.max(...energies) || 1e-6 : 1;
  const totalSpeechMs = speechSegments.reduce((sum, [s, e]) => sum + Math.max(10, e - s), 0);
  const weights = words.map((w) => arabicCharWeight(String(w.tokenCanonical ?? '')));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || words.length;
  const lastSeg = speechSegments[speechSegments.length - 1];

  const speechOffsetToMs = (offsetMs: number): number => {
    let rem = Math.max(0, Math.min(totalSpeechMs, offsetMs));
    for (const seg of speechSegments) {
      const segLen = Math.max(10, seg[1] - seg[0]);
      if (rem <= segLen || seg === lastSeg) return Math.round(Math.min(seg[1], seg[0] + rem));
      rem -= segLen;
    }
    return lastSeg[1];
  };

  const out: AlignResult['words'] = [];
  let cursor = 0;
  words.forEach((w, idx) => {
    const share = totalSpeechMs * (weights[idx] / totalWeight);
    let startMs = speechOffsetToMs(cursor);
    let endMs = idx === words.length - 1 ? lastSeg[1] : speechOffsetToMs(cursor + share);
    cursor += share;
    if (endMs <= startMs) endMs = startMs + 1;
    if (endMs > windowEndMs) {
      endMs = windowEndMs;
      if (startMs >= endMs) startMs = Math.max(0, endMs - 1);
    }
    let confidence = 0.65;
    if (energies) {
      const fStart = Math.max(0, Math.min(energies.length - 1, Math.floor((startMs - windowStartMs) / 20)));
      const fEnd = Math.max(fStart + 1, Math.min(energies.length, Math.floor((endMs - windowStartMs) / 20) + 1));
      let sum = 0;
      for (let i = fStart; i < fEnd; i += 1) sum += energies[i];
      const ratio = Math.min(1, sum / Math.max(1, fEnd - fStart) / peak);
      confidence = Number((0.68 + 0.24 * ratio).toFixed(4));
    }
    out.push({ wordId: w.wordId, startMs, endMs, confidence });
  });

  return out;
}

/** End of the quietest ~240 ms stretch within ±radius of `aroundMs` (where speech resumes), if it is a real pause. */
function findPauseNear(energies: number[], windowStartMs: number, aroundMs: number, radiusMs: number): number | null {
  const win = 12; // 12 × 20 ms
  const from = Math.max(0, Math.floor((aroundMs - radiusMs - windowStartMs) / 20));
  const to = Math.min(energies.length - win, Math.floor((aroundMs + radiusMs - windowStartMs) / 20));
  if (to <= from) return null;
  const sorted = [...energies].sort((x, y) => x - y);
  const median = sorted[Math.floor(sorted.length / 2)] || 1e-6;
  let best = -1;
  let bestVal = Infinity;
  for (let i = from; i <= to; i += 1) {
    let sum = 0;
    for (let k = 0; k < win; k += 1) sum += energies[i + k];
    const avg = sum / win;
    // prefer pauses closer to the estimate when they are about equally quiet
    const score = avg * (1 + Math.abs(i + win / 2 - (aroundMs - windowStartMs) / 20) / (radiusMs / 20) * 0.25);
    if (score < bestVal) {
      bestVal = score;
      best = i;
    }
  }
  if (best < 0) return null;
  let avg = 0;
  for (let k = 0; k < win; k += 1) avg += energies[best + k];
  avg /= win;
  if (avg > median * 0.45) return null; // not a real pause
  // first frame after the quiet stretch where the voice comes back
  let i = best + win;
  while (i < energies.length && energies[i] < median * 0.45) i += 1;
  return windowStartMs + i * 20;
}

export async function alignLocally(req: AlignRequest): Promise<AlignResult> {
  const words = req.words;
  const audioDurationMs = Math.round(req.audioDurationMs);
  if (!words.length || audioDurationMs <= 0) throw new Error('words and positive audioDurationMs are required');

  let windowStartMs = Math.max(0, Math.round(req.windowStartMs ?? 0));
  let windowEndMs = Math.min(audioDurationMs, Math.round(req.windowEndMs ?? audioDurationMs));
  if (windowEndMs <= windowStartMs) {
    windowStartMs = 0;
    windowEndMs = audioDurationMs;
  }

  const energies = await analyzeAudioEnergy(req.audioPath ?? req.audioUrl, windowStartMs, windowEndMs);
  let alignmentMethod: string;
  let speechSegments: Array<[number, number]>;

  if (energies) {
    alignmentMethod = 'energy-weighted-forced-alignment';
    const peak = Math.max(...energies) || 1e-6;
    const threshold = Math.max(0.008, peak * 0.06);
    // Group active 20 ms frames into speech segments, bridging gaps < 160 ms (8 frames).
    const raw: Array<[number, number]> = [];
    let inSeg = false;
    let segStart = 0;
    energies.forEach((e, i) => {
      if (e >= threshold && !inSeg) {
        inSeg = true;
        segStart = i;
      } else if (e < threshold && inSeg) {
        inSeg = false;
        raw.push([segStart, i]);
      }
    });
    if (inSeg) raw.push([segStart, energies.length]);
    const merged: Array<[number, number]> = [];
    for (const [s, e] of raw) {
      if (merged.length && s - merged[merged.length - 1][1] <= 8) merged[merged.length - 1] = [merged[merged.length - 1][0], e];
      else if (e - s >= 3) merged.push([s, e]);
    }
    if (!merged.length) merged.push([0, energies.length]);
    speechSegments = merged.map(([s, e]) => [windowStartMs + s * 20, Math.min(windowEndMs, windowStartMs + e * 20)]);
  } else {
    alignmentMethod = 'character-weighted-fallback';
    const padMs = Math.min(250, Math.floor((windowEndMs - windowStartMs) / 12));
    const effStart = windowStartMs + padMs;
    const effEnd = Math.max(effStart + words.length * 10, windowEndMs - padMs);
    speechSegments = [[effStart, effEnd]];
  }

  let out = allocateWords(words, speechSegments, windowStartMs, windowEndMs, energies);

  // Snap Ayah boundaries (and the end of an Isti'adha intro) to the nearest real pause, then
  // spread each Ayah's words inside its own span. Much closer to the recitation than one global
  // letter-count distribution.
  if (energies && req.segmentStarts?.length) {
    const starts = [...new Set(req.segmentStarts.filter((k) => k > 0 && k < words.length))].sort((x, y) => x - y);
    const exact = req.segmentBounds && req.segmentBounds.length === starts.length + 1 ? req.segmentBounds : null;
    const bounds: number[] = exact ? [exact[0].startMs] : [out[0].startMs];
    for (let si = 0; si < starts.length; si += 1) {
      if (exact) {
        bounds.push(exact[si + 1].startMs);
        continue;
      }
      const est = out[starts[si]].startMs;
      const dip = findPauseNear(energies, windowStartMs, est, 1800);
      const prev = bounds[bounds.length - 1];
      bounds.push(Math.max(prev + 200, dip ?? est));
    }
    bounds.push(exact ? exact[exact.length - 1].endMs : windowEndMs);
    const segIdx = [0, ...starts, words.length];
    const next: AlignResult['words'] = [];
    for (let i = 0; i < segIdx.length - 1; i += 1) {
      const from = bounds[i];
      const to = Math.max(from + 50, bounds[i + 1]);
      const clipped = speechSegments
        .map(([s0, e0]) => [Math.max(s0, from), Math.min(e0, to)] as [number, number])
        .filter(([s0, e0]) => e0 - s0 >= 20);
      next.push(...allocateWords(words.slice(segIdx[i], segIdx[i + 1]), clipped.length ? clipped : [[from, to]], windowStartMs, to, energies));
    }
    if (next.length === words.length) out = next;
  }

  const overall = Number((out.reduce((s, w) => s + w.confidence, 0) / Math.max(1, out.length)).toFixed(4));
  return {
    editionId: req.editionId,
    reading: req.reading || 'hafs_an_asim',
    audioDurationMs,
    alignmentMethod,
    modelVersion: MODEL_VERSION,
    overallConfidence: overall,
    status: 'needs_review',
    words: out,
  };
}

/**
 * Keeps every Ayah's words inside its exact bounds. Ayahs whose words already lie inside are
 * left untouched; others are mapped linearly into the bounds (relative spacing preserved).
 */
export function fitWordsToSegmentBounds(
  words: AlignResult['words'],
  segmentStarts: number[],
  bounds: Array<{ startMs: number; endMs: number }>,
): AlignResult['words'] {
  const segIdx = [0, ...segmentStarts, words.length];
  if (bounds.length !== segIdx.length - 1) return words;
  const out: AlignResult['words'] = [];
  for (let i = 0; i < bounds.length; i += 1) {
    const seg = words.slice(segIdx[i], segIdx[i + 1]);
    if (seg.length === 0) continue;
    const { startMs: b0, endMs: b1 } = bounds[i];
    const s0 = Math.min(...seg.map((w) => w.startMs));
    const e0 = Math.max(...seg.map((w) => w.endMs));
    if (s0 >= b0 && e0 <= b1) {
      out.push(...seg);
      continue;
    }
    const scale = (b1 - b0) / Math.max(1, e0 - s0);
    let prevEnd = b0;
    for (const w of seg) {
      const startMs = Math.max(prevEnd, Math.round(b0 + (w.startMs - s0) * scale));
      const endMs = Math.min(b1, Math.max(startMs + 10, Math.round(b0 + (w.endMs - s0) * scale)));
      out.push({ ...w, startMs, endMs });
      prevEnd = endMs;
    }
  }
  return out.length === words.length ? out : words;
}

let workerDownUntil = 0;

/**
 * Aligns with the external Python worker when it is reachable, otherwise in-process.
 * A down worker is remembered for 60 s so each request does not wait on a dead port.
 */
export async function requestAlignment(req: AlignRequest): Promise<AlignResult & { engine: 'worker' | 'built-in' }> {
  if (env.ALIGNMENT_WORKER_URL && Date.now() > workerDownUntil) {
    try {
      const res = await fetch(`${env.ALIGNMENT_WORKER_URL.replace(/\/+$/, '')}/align`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(req),
        signal: AbortSignal.timeout(120_000),
      });
      if (res.ok) return { ...((await res.json()) as AlignResult), engine: 'worker' };
      console.warn(`[alignment] worker HTTP ${res.status}; using built-in aligner`);
    } catch (err) {
      workerDownUntil = Date.now() + 60_000;
      console.warn(`[alignment] worker unreachable at ${env.ALIGNMENT_WORKER_URL} (${err instanceof Error ? err.message : err}); using built-in aligner`);
    }
  }
  return { ...(await alignLocally(req)), engine: 'built-in' };
}

/** The Isti'adha said before recitation (not an Ayah), as tokens for timing only. */
const ISTIADHA_TOKENS = ['أَعُوذُ', 'بِٱللَّهِ', 'مِنَ', 'ٱلشَّيْطَٰنِ', 'ٱلرَّجِيمِ'];

/**
 * Aligns, optionally accounting for an Isti'adha at the start of the recording: its words are
 * aligned as placeholders (so its audio is not assigned to the first Ayah) and then removed, so
 * only real Quran words are ever stored.
 */
export async function requestAlignmentWithIntro(req: AlignRequest, istiadha: boolean): Promise<AlignResult & { engine: 'worker' | 'built-in' }> {
  if (req.segmentBounds) {
    // Assembled from per-Ayah files: no intro in the audio, and Ayah bounds are exact.
    const result = await requestAlignment(req);
    return { ...result, words: fitWordsToSegmentBounds(result.words, req.segmentStarts ?? [], req.segmentBounds) };
  }
  if (!istiadha || (req.windowStartMs ?? 0) > 0) return requestAlignment(req);
  const intro = ISTIADHA_TOKENS.map((tokenCanonical, i) => ({ wordId: -(i + 1), tokenCanonical }));
  const result = await requestAlignment({
    ...req,
    words: [...intro, ...req.words],
    segmentStarts: [intro.length, ...(req.segmentStarts ?? []).map((k) => k + intro.length)],
  });
  const words = result.words.filter((w) => w.wordId > 0);
  const conf = words.length ? Number((words.reduce((a, w) => a + w.confidence, 0) / words.length).toFixed(4)) : result.overallConfidence;
  return { ...result, words, overallConfidence: conf };
}
