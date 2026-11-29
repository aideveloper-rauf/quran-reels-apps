import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('Phase 6 abuse reporting and admin health-summary require auth', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const [abuseRes, summaryRes] = await Promise.all([
      fetch(`${base}/reports/abuse`, { method: 'POST' }),
      fetch(`${base}/admin/health-summary`),
    ]);

    assert.equal(abuseRes.status, 401);
    assert.equal(summaryRes.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
