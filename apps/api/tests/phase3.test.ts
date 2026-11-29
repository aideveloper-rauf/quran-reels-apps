import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { generateQuranAssScript } from '../../../workers/render-worker/src/ass-generator.js';

test('generateQuranAssScript preserves canonical Arabic tokens verbatim with karaoke timings', () => {
  const ass = generateQuranAssScript(
    [
      { ayahNumber: 1, wordPosition: 1, tokenCanonical: 'قُلْ', startMs: 100, endMs: 400 },
      { ayahNumber: 1, wordPosition: 2, tokenCanonical: 'هُوَ', startMs: 400, endMs: 700 },
    ],
    {
      arabicFont: 'Amiri',
      arabicFontSize: 68,
      arabicColorAss: '&H00FCFAF8',
      highlightColorAss: '&H0024BFFB',
      safeMarginPx: 96,
    },
  );

  assert.match(ass, /PlayResX: 1080/);
  assert.match(ass, /PlayResY: 1920/);
  assert.match(ass, /\{\\kf30\}قُلْ \{\\kf30\}هُوَ/);
});

test('POST /api/v1/projects/:id/verify and /render reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const verifyRes = await fetch(`http://127.0.0.1:${address.port}/api/v1/projects/test-id/verify`, {
      method: 'POST',
    });
    assert.equal(verifyRes.status, 401);

    const renderRes = await fetch(`http://127.0.0.1:${address.port}/api/v1/projects/test-id/render`, {
      method: 'POST',
    });
    assert.equal(renderRes.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
