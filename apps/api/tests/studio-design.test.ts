import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { ProjectDesignConfigSchema } from '@quran-reels/shared-types';
import { createApp } from '../src/app.js';

test('ProjectDesignConfigSchema applies defaults and rejects invalid themeColor', () => {
  const valid = ProjectDesignConfigSchema.parse({});
  assert.equal(valid.themeColor, 'gold');
  assert.equal(valid.highlightEffect, 'glow');
  assert.equal(valid.autoWordHighlight, true);

  assert.throws(() => {
    ProjectDesignConfigSchema.parse({ themeColor: 'neon-pink' });
  });
});

test('STU-006 design and media stream endpoints reject unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const r1 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/validate-design`,
      { method: 'POST' },
    );
    assert.equal(r1.status, 401);

    const r2 = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/media/test-media/stream-url`,
    );
    assert.equal(r2.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
