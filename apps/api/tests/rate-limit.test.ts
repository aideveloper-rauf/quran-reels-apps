import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';

test('the session check on every page view does not use up the sign-in allowance', async () => {
  const server = createApp().listen(0);
  try {
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/auth`;
    const post = (path: string) => fetch(`${base}/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const left = async () => Number((await post('logout')).headers.get('ratelimit-remaining'));
    const before = await left();
    const check = await post('refresh');
    await post('refresh/');
    assert.notEqual(check.status, 429);
    assert.ok(Number(check.headers.get('ratelimit-limit')) >= 3000);
    assert.equal(await left(), before - 1);
  } finally {
    server.close();
  }
});

test('password guessing stays limited to 10 failed attempts', () => {
  const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8');
  assert.match(src, /credentialLimiter = rateLimit\(\{\s+windowMs: 15 \* 60 \* 1000,\s+max: env\.NODE_ENV === 'production' \? 10 /);
});
