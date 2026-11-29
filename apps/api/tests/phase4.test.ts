import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('GET /api/v1/media and /api/v1/exports reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const mediaRes = await fetch(`http://127.0.0.1:${address.port}/api/v1/media`);
    assert.equal(mediaRes.status, 401);

    const exportsRes = await fetch(`http://127.0.0.1:${address.port}/api/v1/exports`);
    assert.equal(exportsRes.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
