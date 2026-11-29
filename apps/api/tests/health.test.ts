import assert from 'node:assert/strict';
import http from 'node:http';
import test, { after } from 'node:test';
import { createApp } from '../src/app.js';
import { closeMysqlPool } from '../src/database/mysql.js';

after(async () => {
  await closeMysqlPool();
});

test('GET /api/v1/health returns structured status payload', async () => {
  const app = createApp();
  const server = http.createServer(app);

  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/health`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      service: string;
      checks: { api: { status: string }; mysql: { status: string }; objectStorage: { status: string } };
    };
    assert.equal(body.service, 'quran-reels-api');
    assert.equal(body.checks.api.status, 'ok');
    assert.ok(['ok', 'unconfigured', 'error'].includes(body.checks.mysql.status));
    assert.ok(['ok', 'unconfigured'].includes(body.checks.objectStorage.status));
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
