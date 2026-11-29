import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { validateTimingSequence } from '../src/modules/alignment/alignment.router.js';

test('validateTimingSequence accepts ordered non-overlapping word timings', () => {
  const result = validateTimingSequence(
    [
      { wordId: 10, startMs: 100, endMs: 450 },
      { wordId: 11, startMs: 450, endMs: 900 },
    ],
    [10, 11],
    3000,
  );
  assert.equal(result.valid, true);
});

test('validateTimingSequence rejects overlapping timings', () => {
  const result = validateTimingSequence(
    [
      { wordId: 10, startMs: 100, endMs: 500 },
      { wordId: 11, startMs: 400, endMs: 900 },
    ],
    [10, 11],
    3000,
  );
  assert.equal(result.valid, false);
  assert.match(result.reason ?? '', /Overlapping/);
});

test('validateTimingSequence rejects out-of-order wordId', () => {
  const result = validateTimingSequence(
    [
      { wordId: 11, startMs: 100, endMs: 400 },
      { wordId: 10, startMs: 400, endMs: 900 },
    ],
    [10, 11],
    3000,
  );
  assert.equal(result.valid, false);
  assert.match(result.reason ?? '', /order mismatch/);
});

test('GET /api/v1/projects rejects unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/projects`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
