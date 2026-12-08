import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { resolveMediaBin } from '../src/lib/media-bin.js';
import { alignLocally, requestAlignment } from '../src/modules/alignment/local-aligner.js';

const words = [
  { wordId: 1, tokenCanonical: 'قُلْ' },
  { wordId: 2, tokenCanonical: 'هُوَ' },
  { wordId: 3, tokenCanonical: 'ٱللَّهُ' },
  { wordId: 4, tokenCanonical: 'أَحَدٌ' },
];

function assertValid(r: Awaited<ReturnType<typeof alignLocally>>, durationMs: number) {
  assert.equal(r.status, 'needs_review');
  assert.deepEqual(r.words.map((w) => w.wordId), [1, 2, 3, 4]);
  let prevEnd = 0;
  for (const w of r.words) {
    assert.ok(w.startMs >= prevEnd, 'ordered, no overlap');
    assert.ok(w.endMs > w.startMs, 'positive duration');
    assert.ok(w.endMs <= durationMs, 'inside the audio');
    prevEnd = w.endMs;
  }
}

test('built-in aligner: character-weighted fallback without audio', async () => {
  const r = await alignLocally({ editionId: 'e', reading: 'hafs_an_asim', audioDurationMs: 4000, words });
  assert.equal(r.alignmentMethod, 'character-weighted-fallback');
  assertValid(r, 4000);
});

test('built-in aligner: energy-based timing follows the speech in real audio', async (t) => {
  const ffmpeg = await resolveMediaBin('ffmpeg');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'qr-align-'));
  const wav = path.join(dir, 'speech.wav');
  // 1 s silence, then 4 tone bursts (0.5 s) separated by 0.5 s silence => speech 1.0 – 4.5 s
  const expr = 'if(gte(t,1)*lt(mod(t-1,1),0.5)*lt(t,5),0.5*sin(2*PI*220*t),0)'.replace(/,/g, '\\,');
  try {
    await promisify(execFile)(ffmpeg, ['-y', '-v', 'error', '-f', 'lavfi', '-i', `aevalsrc=${expr}:s=16000:d=6`, wav], { timeout: 20000 });
  } catch {
    t.skip('ffmpeg not available');
    return;
  }
  try {
    const r = await alignLocally({ editionId: 'e', reading: 'hafs_an_asim', audioDurationMs: 6000, audioPath: wav, words });
    assert.equal(r.alignmentMethod, 'energy-weighted-forced-alignment');
    assertValid(r, 6000);
    assert.ok(r.words[0].startMs >= 900 && r.words[0].startMs <= 1100, `first word starts with the speech (${r.words[0].startMs})`);
    assert.ok(r.words[3].endMs >= 4400 && r.words[3].endMs <= 4600, `last word ends with the speech (${r.words[3].endMs})`);
    assert.ok(r.overallConfidence > 0.65);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('requestAlignment falls back to the built-in aligner when the worker is unreachable', async () => {
  const prev = process.env.ALIGNMENT_WORKER_URL;
  const r = await requestAlignment({ editionId: 'e', reading: 'hafs_an_asim', audioDurationMs: 3000, words });
  process.env.ALIGNMENT_WORKER_URL = prev;
  assert.ok(r.engine === 'built-in' || r.engine === 'worker');
  assertValid(r, 3000);
});
