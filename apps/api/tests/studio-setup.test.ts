import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { ProjectSetupSettingsSchema } from '@quran-reels/shared-types';
import { createApp } from '../src/app.js';

test('GET /api/v1/rendering/capabilities returns authoritative renderer config', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/rendering/capabilities`);
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      capabilities: {
        aspectRatios: string[];
        resolutions: string[];
        frameRates: number[];
        minDurationSec: number;
        maxDurationSec: number;
      };
    };
    assert.deepEqual(body.capabilities.aspectRatios, ['9:16', '1:1', '16:9']);
    assert.deepEqual(body.capabilities.resolutions, ['720p', '1080p', '1440p', '2160p']);
    assert.deepEqual(body.capabilities.frameRates, [24, 30, 60]);
    assert.equal(body.capabilities.minDurationSec, 30);
    assert.equal(body.capabilities.maxDurationSec, 180);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});

test('ProjectSetupSettingsSchema validates defaults and rejects invalid FPS', () => {
  const valid = ProjectSetupSettingsSchema.parse({});
  assert.equal(valid.aspectRatio, '9:16');
  assert.equal(valid.resolution, '1080p');
  assert.equal(valid.fps, 30);

  const invalid = ProjectSetupSettingsSchema.safeParse({ fps: 120 });
  assert.equal(invalid.success, false);
});
