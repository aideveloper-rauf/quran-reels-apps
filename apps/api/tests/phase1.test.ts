import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { normalizeArabicForSearch } from '../src/database/seed.js';

test('normalizeArabicForSearch strips diacritics without mutating input', () => {
  const canonical = 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ';
  const normalized = normalizeArabicForSearch(canonical);
  assert.equal(canonical, 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ');
  assert.equal(normalized, 'بسم الله الرحمن الرحيم');
});

test('GET /api/v1/me rejects unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/me`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test('GET /api/v1/admin/editions rejects unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/admin/editions`);
    assert.equal(res.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
