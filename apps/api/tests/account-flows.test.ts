import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test, { after } from 'node:test';
import { createApp } from '../src/app.js';
import { closeMysqlPool, getMysqlPool } from '../src/database/mysql.js';

after(async () => {
  await closeMysqlPool();
});

const sha = (v: string) => crypto.createHash('sha256').update(v).digest('hex');

function cookieFrom(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  const m = /qr_refresh=([^;]+)/.exec(raw);
  return m ? `qr_refresh=${m[1]}` : '';
}

test('account lifecycle: cookie session, rotation, reset, verification, password change', async (t) => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  const pool = getMysqlPool();
  let accessToken = '';

  try {
    const health = (await (await fetch(`${base}/health`)).json()) as { checks: { mysql: { status: string } } };
    if (!pool || health.checks.mysql.status !== 'ok') {
      t.skip('MySQL not available');
      return;
    }
    const [tbl] = await pool.query("SHOW TABLES LIKE 'auth_action_tokens'");
    if ((tbl as unknown[]).length === 0) {
      t.skip('Run db:migrate (008_account_security.sql) first');
      return;
    }

    const email = `it-${crypto.randomUUID().slice(0, 8)}@example.test`;
    const password = 'Initial-Pass-123';
    const json = { 'Content-Type': 'application/json' };
    const cookieMode = { ...json, 'X-Auth-Transport': 'cookie' };

    // Register (browser mode): refresh token only as HttpOnly cookie.
    const reg = await fetch(`${base}/auth/register`, {
      method: 'POST',
      headers: cookieMode,
      body: JSON.stringify({ email, password, displayName: 'Integration Test' }),
    });
    assert.equal(reg.status, 201);
    const regBody = (await reg.json()) as { accessToken: string; refreshToken?: string; user: { roles: string[]; permissions: string[] } };
    assert.equal(regBody.refreshToken, undefined, 'refresh token must not be exposed to browser JS');
    assert.match(reg.headers.get('set-cookie') ?? '', /HttpOnly/i);
    assert.ok(regBody.user.permissions.includes('use_ai_alignment'), 'default role should allow AI alignment');
    accessToken = regBody.accessToken;
    const cookie1 = cookieFrom(reg);
    assert.ok(cookie1);

    // Refresh via cookie rotates it.
    const ref = await fetch(`${base}/auth/refresh`, { method: 'POST', headers: { ...cookieMode, Cookie: cookie1 }, body: '{}' });
    assert.equal(ref.status, 200);
    const cookie2 = cookieFrom(ref);
    assert.ok(cookie2 && cookie2 !== cookie1);
    // Immediate reuse of the rotated cookie fails but does NOT kill the new session (multi-tab grace).
    const reuse = await fetch(`${base}/auth/refresh`, { method: 'POST', headers: { ...cookieMode, Cookie: cookie1 }, body: '{}' });
    assert.equal(reuse.status, 401);
    const ref2 = await fetch(`${base}/auth/refresh`, { method: 'POST', headers: { ...cookieMode, Cookie: cookie2 }, body: '{}' });
    assert.equal(ref2.status, 200);
    accessToken = ((await ref2.json()) as { accessToken: string }).accessToken;

    // Settings PATCH of one field must not reset the others.
    const proj = await fetch(`${base}/projects`, {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        title: 'IT',
        editionId: 'tanzil-uthmani-v1',
        verses: [{ surahNumber: 1, ayahNumber: 1 }],
        settings: { fps: 60, arabicFont: 'Lateef' },
      }),
    });
    if (proj.status === 201) {
      const { id } = (await proj.json()) as { id: string };
      const patch = await fetch(`${base}/projects/${id}`, {
        method: 'PATCH',
        headers: { ...json, Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ settings: { description: 'changed' } }),
      });
      assert.equal(patch.status, 200);
      const detail = (await (await fetch(`${base}/projects/${id}`, { headers: { Authorization: `Bearer ${accessToken}` } })).json()) as {
        project?: { settings?: Record<string, unknown> };
        settings?: Record<string, unknown>;
      };
      const settings = detail.project?.settings ?? detail.settings ?? {};
      assert.equal(settings.fps, 60);
      assert.equal(settings.arabicFont, 'Lateef');
    }

    // Forgot password never reveals whether an account exists.
    const unknown = await fetch(`${base}/auth/forgot-password`, { method: 'POST', headers: json, body: JSON.stringify({ email: 'nobody-x@example.test' }) });
    const known = await fetch(`${base}/auth/forgot-password`, { method: 'POST', headers: json, body: JSON.stringify({ email }) });
    assert.equal(unknown.status, 200);
    assert.deepEqual(await unknown.json(), await known.json());

    // Reset with a bogus token fails; with a valid single-use token succeeds and revokes sessions.
    const bogus = await fetch(`${base}/auth/reset-password`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ token: 'x'.repeat(40), password: 'Another-Pass-456' }),
    });
    assert.equal(bogus.status, 400);

    const [userRows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    const userId = String((userRows as Array<{ id: string }>)[0].id);
    const resetToken = crypto.randomBytes(32).toString('base64url');
    await pool.query(
      "INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at) VALUES (UUID(), ?, 'password_reset', ?, DATE_ADD(NOW(3), INTERVAL 1 HOUR))",
      [userId, sha(resetToken)],
    );
    const reset = await fetch(`${base}/auth/reset-password`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ token: resetToken, password: 'Another-Pass-456' }),
    });
    assert.equal(reset.status, 200);
    const reused = await fetch(`${base}/auth/reset-password`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ token: resetToken, password: 'Third-Pass-789' }),
    });
    assert.equal(reused.status, 400, 'reset tokens are single-use');
    const afterReset = await fetch(`${base}/auth/refresh`, { method: 'POST', headers: { ...cookieMode, Cookie: cookieFrom(ref2) }, body: '{}' });
    assert.equal(afterReset.status, 401, 'password reset signs out existing sessions');

    const oldLogin = await fetch(`${base}/auth/login`, { method: 'POST', headers: json, body: JSON.stringify({ email, password }) });
    assert.equal(oldLogin.status, 401);
    const newLogin = await fetch(`${base}/auth/login`, {
      method: 'POST',
      headers: json,
      body: JSON.stringify({ email, password: 'Another-Pass-456' }),
    });
    assert.equal(newLogin.status, 200);
    const loginBody = (await newLogin.json()) as { accessToken: string; refreshToken?: string };
    assert.ok(loginBody.refreshToken, 'non-browser clients still receive the refresh token in the body');
    accessToken = loginBody.accessToken;

    // Email verification token.
    await pool.query('UPDATE users SET email_verified_at = NULL WHERE id = ?', [userId]);
    const verifyToken = crypto.randomBytes(32).toString('base64url');
    await pool.query(
      "INSERT INTO auth_action_tokens (id, user_id, purpose, token_hash, expires_at) VALUES (UUID(), ?, 'email_verify', ?, DATE_ADD(NOW(3), INTERVAL 1 HOUR))",
      [userId, sha(verifyToken)],
    );
    const verify = await fetch(`${base}/auth/verify-email`, { method: 'POST', headers: json, body: JSON.stringify({ token: verifyToken }) });
    assert.equal(verify.status, 200);
    const me = (await (await fetch(`${base}/me`, { headers: { Authorization: `Bearer ${accessToken}` } })).json()) as { emailVerified: boolean };
    assert.equal(me.emailVerified, true);

    // Change password requires the current one.
    const wrong = await fetch(`${base}/auth/change-password`, {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ currentPassword: 'nope', newPassword: 'Fourth-Pass-000' }),
    });
    assert.equal(wrong.status, 400);
    const ok = await fetch(`${base}/auth/change-password`, {
      method: 'POST',
      headers: { ...json, Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ currentPassword: 'Another-Pass-456', newPassword: 'Fourth-Pass-000' }),
    });
    assert.equal(ok.status, 200);
  } finally {
    if (accessToken) {
      await fetch(`${base}/me`, { method: 'DELETE', headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => undefined);
    }
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});
