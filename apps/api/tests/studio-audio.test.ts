import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { hasValidAudioSignature } from '../src/modules/reciters/reciters.router.js';

test('hasValidAudioSignature recognizes MP3 ID3v2 and WAV RIFF/WAVE and rejects invalid headers', () => {
  const mp3Id3 = Buffer.from([0x49, 0x44, 0x33, 0x04, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  assert.equal(hasValidAudioSignature(mp3Id3), true);

  const wav = Buffer.from('RIFF\x24\x00\x00\x00WAVEfmt ', 'latin1');
  assert.equal(hasValidAudioSignature(wav), true);

  const invalid = Buffer.from('NOT_AN_AUDIO_FILE', 'utf8');
  assert.equal(hasValidAudioSignature(invalid), false);
});

test('POST /api/v1/projects/:id/validate-recitation rejects unauthenticated requests with 401', async () => {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const address = server.address();
  assert(address && typeof address === 'object');

  try {
    const res = await fetch(
      `http://127.0.0.1:${address.port}/api/v1/projects/test-id/validate-recitation`,
      { method: 'POST' },
    );
    assert.equal(res.status, 401);
  } finally {
    await new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    );
  }
});
