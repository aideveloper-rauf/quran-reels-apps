import assert from 'node:assert/strict';
import test from 'node:test';
import { buildScene, ELEMENT_LIBRARY, ISTIADHA_TEXT, getLibraryElement, outputSize, renderSceneFrame, sceneKeyTimes, unitPx } from '../src/index.js';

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

test('long Ayahs are auto-fitted so they never overlap the translation / badge', () => {
  const longWords = Array.from({ length: 50 }, (_, i) => ({
    wordId: 100 + i,
    ayahNumber: 255,
    token: 'ٱلْقَيُّومُ',
    startMs: i * 100,
    endMs: (i + 1) * 100,
  }));
  const input = {
    design: { typography: { arabicFontSize: 30 } },
    words: longWords,
    translations: { 255: 'Allah – there is no deity except Him, the Ever-Living, the Sustainer of existence.' },
    durationMs: 6000,
  };
  const size = { width: 1080, height: 1920 };
  const fontPx = (html: string) => Number(/data-layer="arabic"[^>]*font-size:([\d.]+)px/.exec(html)?.[1]);
  const fitted = fontPx(renderSceneFrame(buildScene(input), 50, size));
  const unfitted = fontPx(renderSceneFrame(buildScene({ ...input, design: { ...input.design, layout: { autoFitText: false } } }), 50, size));
  assert.ok(unfitted > 0 && fitted < unfitted, `expected fitted ${fitted} < ${unfitted}`);
  // short Ayahs keep the size the user chose
  const short = fontPx(renderSceneFrame(buildScene({ ...input, words: longWords.slice(0, 3) }), 50, size));
  assert.equal(short, unfitted);
});

test('layer order drives z-index; new layers land on top', () => {
  const scene = buildScene({
    ...base,
    design: {
      elements: [{ id: 'e1', type: 'library', assetKey: 'circle', enabled: true }],
      layout: { layerOrder: ['arabic', 'el:e1'] },
    },
  });
  // stored order first, then unknown layers (badge, translation) appended on top
  assert.deepEqual(scene.layerStack.slice(0, 2), ['arabic', 'el:e1']);
  const html = renderSceneFrame(scene, 100, { width: 1080, height: 1920 });
  const z = (id: string) => Number(new RegExp(`data-layer="${id}"[^>]*z-index:([0-9]+)`).exec(html)?.[1]);
  assert.ok(z('el:e1') > z('arabic'), 'element moved above the Arabic text');
});

test('locked layers are marked and element stretch is applied', () => {
  const scene = buildScene({
    ...base,
    design: {
      elements: [{ id: 'e1', type: 'library', assetKey: 'circle', enabled: true, stretchX: 2, stretchY: 0.5, locked: true }],
      layout: { lockedLayers: ['arabic'] },
    },
  });
  const html = renderSceneFrame(scene, 100, { width: 1080, height: 1920 });
  assert.match(html, /data-layer="el:e1" data-locked="1"[^>]*scale\(2\.0000,0\.5000\)/);
  assert.match(html, /data-layer="arabic" data-locked="1"/);
});

test('text, timer and icon elements render (and text is escaped)', () => {
  const scene = buildScene({
    ...base,
    design: {
      elements: [
        { id: 't1', type: 'text', enabled: true, text: 'Share <b>this</b>', textStyle: { fontFamily: 'Poppins', fontSize: 14 } },
        { id: 'tm', type: 'timer', variant: 'elapsed', enabled: true },
        { id: 'ring', type: 'timer', variant: 'ring', enabled: true },
        { id: 'ic', type: 'library', assetKey: 'icon-moon', enabled: true },
      ],
    },
  });
  const html = renderSceneFrame(scene, 1500, { width: 1080, height: 1920 });
  assert.ok(html.includes('data-layer="el:t1"') && html.includes('Share &lt;b&gt;this&lt;/b&gt;'));
  assert.match(html, /data-layer="el:tm"[\s\S]*0:01 \/ 0:04/);
  assert.ok(html.includes('data-layer="el:ring"') && html.includes('stroke-dasharray'));
  assert.ok(html.includes('data-layer="el:ic"') && html.includes('scale(4.1667)'));
  // timers make the renderer capture frames over time
  assert.ok(sceneKeyTimes(scene, 30).filter((t) => t > 2600).length >= 4);
});

test('frame overrides, tint, logo options and highlight offset are applied', () => {
  const logo = 'data:image/png;base64,iVBORw0KGgo=';
  const scene = buildScene({
    ...base,
    design: {
      highlightOffsetMs: 600,
      layout: { frameBorder: 'gold-thin', frameColor: '#ff0000', frameWidth: 4, frameRadius: 0, frameInset: 20, overlayColor: '#000000', overlayOpacity: 0.4 },
      branding: { logoUrl: logo, logoScale: 2, logoShape: 'square', watermarkText: '' },
    },
  });
  const size = { width: 1080, height: 1920 };
  const html = renderSceneFrame(scene, 0, size);
  const u = unitPx(1080, 1920);
  assert.ok(html.includes('border-color:#ff0000') && html.includes(`border-width:${(4 * u).toFixed(2)}px`) && html.includes(`left:${(20 * u).toFixed(2)}px`));
  assert.ok(html.includes('background:rgba(0,0,0,0.4)'));
  assert.ok(html.includes(`width:${(26 * u).toFixed(2)}px`) && html.includes('border-radius:0'));
  // word 2 starts at 500 ms: with +600 ms offset it is highlighted already at t=0
  const hl = (h: string) => /<span style="[^"]*text-shadow:0 0[^"]*">([^<]+)<\/span>/.exec(h)?.[1];
  assert.equal(hl(html), 'هُوَ');
});

test('element library includes the extra shapes and icons', () => {
  assert.ok(ELEMENT_LIBRARY.length >= 200);
  for (const key of ['hexagon', 'mihrab', 'khatam', 'divider-flourish', 'icon-moon', 'icon-book-open']) assert.ok(getLibraryElement(key), key);
});

test("Isti'adha intro shows before Ayah 1 without an Ayah badge, and is skipped when not set", () => {
  const late = words.map((w) => ({ ...w, startMs: w.startMs + 3000, endMs: w.endMs + 3000 }));
  const withIntro = buildScene({ ...base, words: late, durationMs: 7000, intro: { text: ISTIADHA_TEXT } });
  const early = renderSceneFrame(withIntro, 1000, { width: 1080, height: 1920 });
  assert.ok(early.includes('data-intro="istiadha"') && early.includes('أَعُوذُ'));
  assert.ok(!early.includes('data-layer="ayahBadge"') && !early.includes('data-layer="arabic"'));
  const after = renderSceneFrame(withIntro, 3200, { width: 1080, height: 1920 });
  assert.ok(!after.includes('data-intro') && after.includes('data-layer="arabic"'));
  assert.ok(sceneKeyTimes(withIntro, 30).includes(3000));
  const without = renderSceneFrame(buildScene({ ...base, words: late, durationMs: 7000 }), 1000, { width: 1080, height: 1920 });
  assert.ok(!without.includes('data-intro') && without.includes('data-layer="arabic"'));
});

test('a repeated phrase moves the highlight back without doubling the text', () => {
  const words = [1, 2, 3].map((id, i) => ({ wordId: id, ayahNumber: 1, token: `w${id}`, startMs: i * 1000 + (id === 3 ? 2000 : 0), endMs: i * 1000 + 1000 + (id === 3 ? 2000 : 0) }));
  const scene = buildScene({ design: {}, words, repeats: [{ wordId: 1, startMs: 2000, endMs: 3000 }, { wordId: 9, startMs: 0, endMs: 5 }], translations: {}, durationMs: 6000 });
  const plain = buildScene({ design: {}, words, translations: {}, durationMs: 6000 });
  const at = (s: typeof scene, t: number) => renderSceneFrame(s, t, { width: 288, height: 512 });
  assert.notEqual(at(scene, 2500), at(plain, 2500)); // back on word 1, not still on word 2
  assert.equal((at(scene, 2500).match(/w1/g) ?? []).length, (at(plain, 2500).match(/w1/g) ?? []).length);
  assert.ok(sceneKeyTimes(scene, 30).includes(2000));
});

test('words that are not in the voice (20 ms) never light up', () => {
  const words = [0, 20].map((ms, i) => ({ wordId: i + 1, ayahNumber: 1, token: `w${i + 1}`, startMs: ms, endMs: ms + 20 })).concat([{ wordId: 3, ayahNumber: 1, token: 'w3', startMs: 500, endMs: 1000 }]);
  const frame = (t: number, on: boolean) => renderSceneFrame(buildScene({ design: { autoWordHighlight: on }, words, translations: {}, durationMs: 2000 }), t, { width: 288, height: 512 });
  assert.equal(frame(300, true), frame(300, false));
  assert.notEqual(frame(700, true), frame(700, false));
});
