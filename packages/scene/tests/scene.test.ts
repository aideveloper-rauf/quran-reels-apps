import assert from 'node:assert/strict';
import test from 'node:test';
import { buildScene, outputSize, renderSceneFrame, sceneKeyTimes, unitPx } from '../src/index.js';

const words = [
  { wordId: 1, ayahNumber: 1, token: 'قُلْ', startMs: 0, endMs: 500 },
  { wordId: 2, ayahNumber: 1, token: 'هُوَ', startMs: 500, endMs: 1000 },
  { wordId: 3, ayahNumber: 2, token: 'ٱللَّهُ', startMs: 2000, endMs: 2600 },
];

const base = { words, translations: { 1: 'Say, He is Allah', 2: 'Allah, the Eternal' }, durationMs: 4000 };

test('identical scene renders proportionally identical at any size (editor vs 4K)', () => {
  const scene = buildScene({ ...base, design: { typography: { arabicFontSize: 40 } } });
  const small = renderSceneFrame(scene, 600, { width: 288, height: 512 });
  const big = renderSceneFrame(scene, 600, { width: 2160, height: 3840 });
  const fs = (html: string) => Number(/data-layer="arabic"[^>]*font-size:([\d.]+)px/.exec(html)![1]);
  assert.equal(fs(small), 40);
  assert.equal(fs(big), 40 * (2160 / 288));
  // positions are percentages, so they are size-independent
  const pos = (html: string) => /data-layer="arabic"[^>]*left:([\d.]+)%;top:([\d.]+)%/.exec(html)!.slice(1).join(',');
  assert.equal(pos(small), pos(big));
});

test('rendering is deterministic for the same timestamp', () => {
  const scene = buildScene({ ...base, design: { transition: 'zoom' } });
  assert.equal(renderSceneFrame(scene, 1234, { width: 1080, height: 1920 }), renderSceneFrame(scene, 1234, { width: 1080, height: 1920 }));
});

test('canonical Arabic tokens are emitted verbatim and active word is highlighted', () => {
  const scene = buildScene({ ...base, design: {} });
  const html = renderSceneFrame(scene, 700, { width: 1080, height: 1920 });
  assert.ok(html.includes('قُلْ') && html.includes('هُوَ'));
  assert.ok(!html.includes('ٱللَّهُ'), 'next ayah must not be shown yet');
  assert.match(html, /text-shadow:0 0 [\d.]+px #D4AF6A[^"]*">هُوَ/);
});

test('user text and colours cannot inject markup', () => {
  const scene = buildScene({
    ...base,
    design: { typography: { arabicColor: 'red;}</style><script>alert(1)</script>' } },
    customTextClips: [{ id: 'c1', startMs: 0, endMs: 4000, properties: { customText: '<img src=x onerror=alert(1)>', color: 'url(javascript:x)' } }],
  });
  const html = renderSceneFrame(scene, 100, { width: 1080, height: 1920 });
  assert.ok(!html.includes('<script') && !html.includes('<img src=x') && !html.includes('javascript:'));
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
});

test('key times include word boundaries and sampled transition frames', () => {
  const scene = buildScene({ ...base, design: { transition: 'crossfade', transitionMs: 300 } });
  const times = sceneKeyTimes(scene, 30);
  for (const t of [0, 500, 1000, 2000, 2600]) assert.ok(times.includes(t), `missing ${t}`);
  assert.ok(times.filter((t) => t >= 2000 && t <= 2300).length >= 9, 'transition window sampled at fps');
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
});

test('decorative elements are rendered (previously missing from MP4 output)', () => {
  const scene = buildScene({
    ...base,
    design: { elements: [{ id: 'e1', type: 'bismillah_banner', enabled: true, xPct: 50, yPct: 15 }, { id: 'e2', type: 'library', assetKey: 'star-8', enabled: true }] },
  });
  const html = renderSceneFrame(scene, 100, { width: 1080, height: 1920 });
  assert.ok(html.includes('data-layer="el:e1"') && html.includes('data-layer="el:e2"'));
});

test('output sizes and unit scale', () => {
  assert.deepEqual(outputSize('9:16', '2160p'), { width: 2160, height: 3840 });
  assert.deepEqual(outputSize('16:9', '1080p'), { width: 1920, height: 1080 });
  assert.equal(unitPx(1920, 1080), 1080 / 288);
});

test('frame 0 (the social thumbnail) shows the first Ayah fully, even with a transition', () => {
  const scene = buildScene({ ...base, design: { transition: 'crossfade', transitionMs: 500 } });
  const html = renderSceneFrame(scene, 0, { width: 1080, height: 1920 });
  assert.match(html, /data-layer="arabic"[^>]*opacity:1\.000/);
  // the second Ayah still fades in
  const mid = renderSceneFrame(scene, 2100, { width: 1080, height: 1920 });
  assert.doesNotMatch(mid, /data-layer="arabic"[^>]*opacity:1\.000/);
});
