import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';

test('Phase 5 user export/delete and admin monitoring endpoints require auth', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const [expRes, delRes, jobsRes, logsRes] = await Promise.all([
      fetch(`${base}/me/export`),
      fetch(`${base}/me`, { method: 'DELETE' }),
      fetch(`${base}/admin/jobs`),
      fetch(`${base}/admin/audit-logs`),
    ]);

    assert.equal(expRes.status, 401);
    assert.equal(delRes.status, 401);
    assert.equal(jobsRes.status, 401);
    assert.equal(logsRes.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
