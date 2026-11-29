import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('STU-005 alignment endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const r1 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/alignment/latest`,
    );
    assert.equal(r1.status, 401);

    const r2 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/alignment/start`,
      { method: 'POST' },
    );
    assert.equal(r2.status, 401);

    const r3 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/alignment/test-job/retry-ayah`,
      { method: 'POST' },
    );
    assert.equal(r3.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
