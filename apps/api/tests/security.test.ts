import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import test, { after } from 'node:test';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { closeMysqlPool } from '../src/database/mysql.js';
import { DEFAULT_ROLE_PERMISSIONS, requirePermission, requireRole } from '../src/middleware/auth.js';
import { LOCAL_STORAGE_ROOT, resolveLocalObjectPath } from '../src/providers/object-storage/r2.js';

after(async () => {
  await closeMysqlPool();
});

function mockRes() {
  const state: { status?: number; body?: unknown } = {};
  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(body: unknown) {
      state.body = body;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

function runGuard(
  guard: (req: Request, res: Response, next: NextFunction) => void,
  authUser: Request['authUser'],
) {
  const { res, state } = mockRes();
  let nextCalled = false;
  guard({ authUser } as Request, res, () => {
    nextCalled = true;
  });
  return { nextCalled, status: state.status };
}

test('requirePermission allows holders and admins, denies others with 403', () => {
  const guard = requirePermission('upload_custom_audio');
  assert.equal(
    runGuard(guard, { userId: 'u1', email: 'a@b.c', roles: ['user'], permissions: DEFAULT_ROLE_PERMISSIONS.user }).nextCalled,
    true,
  );
  assert.equal(
    runGuard(guard, { userId: 'u2', email: 'a@b.c', roles: ['admin'], permissions: [] }).nextCalled,
    true,
  );
  const denied = runGuard(guard, { userId: 'u3', email: 'a@b.c', roles: ['viewer'], permissions: [] });
  assert.equal(denied.nextCalled, false);
  assert.equal(denied.status, 403);
  assert.equal(runGuard(guard, undefined).status, 401);
});

test('requireRole("admin") rejects non-admin users with 403', () => {
  const guard = requireRole('admin');
  const r = runGuard(guard, { userId: 'u1', email: 'a@b.c', roles: ['user', 'creator'], permissions: [] });
  assert.equal(r.nextCalled, false);
  assert.equal(r.status, 403);
});

test('resolveLocalObjectPath never escapes the local storage root', () => {
  for (const key of ['../../etc/passwd', '..\\..\\windows\\win.ini', '/uploads/../../x', 'uploads/audio/a.mp3']) {
    const resolved = resolveLocalObjectPath(key);
    assert.ok(
      resolved === LOCAL_STORAGE_ROOT || resolved.startsWith(LOCAL_STORAGE_ROOT + path.sep),
      `${key} resolved outside root: ${resolved}`,
    );
  }
});

test('tokens signed with another secret or alg=none are rejected', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  try {
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const forged = jwt.sign({ email: 'x@y.z', roles: ['admin'] }, 'not-the-real-secret', { subject: 'u1' });
    const unsigned = jwt.sign({ email: 'x@y.z', roles: ['admin'] }, '', { subject: 'u1', algorithm: 'none' });
    const [a, b] = await Promise.all([
      fetch(`${base}/admin/settings`, { headers: { Authorization: `Bearer ${forged}` } }),
      fetch(`${base}/admin/settings`, { headers: { Authorization: `Bearer ${unsigned}` } }),
    ]);
    assert.equal(a.status, 401);
    assert.equal(b.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('a validly signed token for a non-existent user cannot reach admin APIs', async (t) => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  try {
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    const health = (await (await fetch(`${base}/health`)).json()) as { checks: { mysql: { status: string } } };
    if (health.checks.mysql.status !== 'ok') {
      t.skip('MySQL not available');
      return;
    }
    // Token claims "admin" but roles are resolved from the DB, so it must be refused.
    const token = jwt.sign({ email: 'ghost@example.com', roles: ['admin'] }, env.JWT_SECRET, {
      subject: '00000000-0000-0000-0000-000000000000',
      algorithm: 'HS256',
    });
    const res = await fetch(`${base}/admin/settings`, { headers: { Authorization: `Bearer ${token}` } });
    assert.equal(res.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('malformed JSON bodies return a clean 400 instead of a 500', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email":',
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as { error: { code: string } };
    assert.equal(body.error.code, 'INVALID_JSON');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});
