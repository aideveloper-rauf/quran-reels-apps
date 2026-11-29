import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('STU-007 editor and export validation endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const r1 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/editor`,
    );
    assert.equal(r1.status, 401);

    const r2 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/editor/save`,
      { method: 'POST' },
    );
    assert.equal(r2.status, 401);

    const r3 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/export/validate`,
      { method: 'POST' },
    );
    assert.equal(r3.status, 401);

    const r4 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/render-jobs/test-job/cancel`,
      { method: 'POST' },
    );
    assert.equal(r4.status, 401);

    const r5 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/render-jobs/test-job/retry`,
      { method: 'POST' },
    );
    assert.equal(r5.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
