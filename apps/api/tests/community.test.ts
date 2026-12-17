import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import test, { after } from 'node:test';
import { createApp } from '../src/app.js';
import { closeMysqlPool, getMysqlPool } from '../src/database/mysql.js';
import { invalidateUserAccessCache } from '../src/middleware/auth.js';

after(async () => {
  await closeMysqlPool();
});

test('community: guests read, members write, reports hide, moderators decide', async (t) => {
  const server = http.createServer(createApp());
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  const pool = getMysqlPool();
  const ids: string[] = [];
  try {
    const health = (await (await fetch(`${base}/health`)).json()) as { checks: { mysql: { status: string } } };
    if (!pool || health.checks.mysql.status !== 'ok') return t.skip('MySQL not available');
    const [tbl] = await pool.query("SHOW TABLES LIKE 'community_posts'");
    if ((tbl as unknown[]).length === 0) return t.skip('Run db:migrate (014_community.sql) first');

    const member = async (displayName: string) => {
      const r = await fetch(`${base}/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: `it-${crypto.randomUUID().slice(0, 8)}@example.test`, password: 'Initial-Pass-123', displayName }) });
      const b = (await r.json()) as { accessToken: string; user: { id: string } };
      assert.equal(r.status, 201, JSON.stringify(b));
      ids.push(b.user.id);
      await pool.query('UPDATE users SET email_verified_at = NOW(3) WHERE id = ?', [b.user.id]);
      return b.accessToken;
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const call = async (path: string, token?: string, method = 'GET', body?: unknown): Promise<{ s: number; b: any }> => {
      const r = await fetch(`${base}/community${path}`, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
      return { s: r.status, b: await r.json() };
    };
    const [asker, helper, c, d] = [await member('Asker One'), await member('helper@example.test'), await member('Third'), await member('Fourth')];
    const mark = crypto.randomUUID().slice(0, 8);
    const input = { kind: 'question', topic: 'quran', title: `How to begin memorising ${mark}?`, body: 'I would like to begin.\n\n\n\nWhere do I start? <b>100%</b>' };

    // Guests cannot write; bad input is refused.
    assert.equal((await call('/posts', undefined, 'POST', input)).s, 401);
    assert.equal((await call('/posts', asker, 'POST', { ...input, title: 'short' })).s, 400);
    assert.equal((await call('/posts', asker, 'POST', { ...input, topic: 'politics' })).s, 400);
    assert.equal((await call('/posts', asker, 'POST', { ...input, body: 'http://a.b http://a.b http://a.b buy now' })).s, 400);

    const made = await call('/posts', asker, 'POST', input);
    assert.equal(made.s, 201);
    const id = made.b.post.id as string;
    assert.equal(made.b.post.body, 'I would like to begin.\n\nWhere do I start? <b>100%</b>');
    assert.equal((await call('/posts', asker, 'POST', input)).s, 409);

    // Guests read; no e-mail address or user id is given away.
    const list = await call(`/posts?q=${mark}`);
    assert.equal(list.b.total, 1);
    assert.equal(list.b.posts[0].mine, false);
    assert.equal(list.b.posts[0].author.id, undefined);
    assert.equal((await call('/posts?q=100%25')).b.posts.some((p: { id: string }) => p.id === id), true);
    assert.equal((await call(`/posts?sort=open&q=${mark}`)).b.total, 1);
    assert.equal((await call('/posts?mine=1')).s, 401);

    const ans = await call(`/posts/${id}/answers`, helper, 'POST', { body: 'Begin with the short surahs.' });
    assert.equal(ans.s, 201);
    const answerId = ans.b.id as string;
    const thread = await call(`/posts/${id}`);
    assert.equal(thread.b.answers[0].author.name, 'helper');
    assert.equal(JSON.stringify(thread.b).includes('example.test'), false);
    assert.equal((await call(`/posts?sort=open&q=${mark}`)).b.total, 0);

    // The bell, then read.
    assert.equal((await call('/me', asker)).b.unread, 1);
    assert.equal((await call('/notifications', asker)).b.notes[0].fresh, true);
    await call('/seen', asker, 'POST', {});
    assert.equal((await call('/me', asker)).b.unread, 0);

    // Likes count once; only the asker marks the helpful answer.
    await call(`/answers/${answerId}/like`, c, 'POST', { on: true });
    assert.equal((await call(`/answers/${answerId}/like`, c, 'POST', { on: true })).b.likes, 1);
    assert.equal((await call(`/answers/${answerId}/like`, c, 'POST', { on: false })).b.likes, 0);
    assert.equal((await call(`/posts/${id}/best`, helper, 'POST', { answerId })).s, 403);
    assert.equal((await call(`/posts/${id}/best`, asker, 'POST', { answerId })).b.best, answerId);

    // Nobody deletes or moderates what is not theirs.
    assert.equal((await call(`/posts/${id}`, helper, 'DELETE')).s, 403);
    assert.equal((await call('/reports', helper)).s, 403);
    assert.equal((await call('/moderate', helper, 'POST', { type: 'posts', id, action: 'hide' })).s, 403);

    // Three different members hide it; the same member counts once.
    for (const who of [helper, helper, c]) await call(`/posts/${id}/report`, who, 'POST', { reason: 'other' });
    assert.equal((await call(`/posts/${id}`)).s, 200);
    await call(`/posts/${id}/report`, d, 'POST', { reason: 'spam' });
    assert.equal((await call(`/posts/${id}`)).s, 404);
    assert.equal((await call(`/posts/${id}`, asker)).b.post.hidden, true);

    // A moderator puts it back, then stops a member from writing.
    const [role] = (await pool.query("SELECT id FROM roles WHERE name = 'moderator'")) as unknown as [{ id: number }[]];
    if (role.length) {
      await pool.query('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)', [ids[2], role[0].id]);
      invalidateUserAccessCache();
      const reports = await call('/reports', c);
      assert.equal(reports.b.reports.find((r: { id: string }) => r.id === id).reports, 3);
      await call('/moderate', c, 'POST', { type: 'posts', id, action: 'keep' });
      assert.equal((await call(`/posts/${id}`)).s, 200);
      await call('/moderate', c, 'POST', { type: 'answers', id: answerId, action: 'block' });
      assert.equal((await call(`/posts/${id}/answers`, helper, 'POST', { body: 'Once more' })).b.error.code, 'BLOCKED');
    }

    // One's own data can be taken along, and goes with the post.
    const exported = (await (await fetch(`${base}/me/export`, { headers: { Authorization: `Bearer ${asker}` } })).json()) as { community: { posts: unknown[] } };
    assert.equal(exported.community.posts.length, 1);
    assert.equal((await call(`/posts/${id}`, asker, 'DELETE')).s, 200);
    const [left] = (await pool.query('SELECT COUNT(*) AS n FROM community_reports WHERE target_id = ?', [id])) as unknown as [{ n: number }[]];
    assert.equal(Number(left[0].n), 0);
  } finally {
    if (pool && ids.length) {
      await pool.query('DELETE FROM users WHERE id IN (?)', [ids]);
      await pool.query('DELETE FROM audit_logs WHERE actor_user_id IN (?)', [ids]);
    }
    server.close();
  }
});
