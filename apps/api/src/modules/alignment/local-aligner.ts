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

  const peak = energies ? Math.max(...energies) || 1e-6 : 1;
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
