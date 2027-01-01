import assert from 'node:assert/strict';
import test from 'node:test';
import { buildScene, buildStage, clipSpans, clipStates, filterCss, FILTER_PRESETS, FX_PRESETS, gradeCube, gradeOf, gradePixel, renderSceneFrame, sceneKeyTimes, SOUND_PRESETS, stagePanes } from '../src/index.js';
import { existsSync } from 'node:fs';
import path from 'node:path';

const words = ['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَٰنِ', 'ٱلرَّحِيمِ'].map((token, i) => ({ wordId: i + 1, ayahNumber: 1, token, startMs: i * 1000, endMs: (i + 1) * 1000 }));
const base = { words, translations: { 1: 'In the name of Allah' }, durationMs: 4000 };
const size = { width: 1080, height: 1920 };
const frame = (design: Record<string, unknown>, t = 500, more: Record<string, unknown> = {}) => renderSceneFrame(buildScene({ ...base, ...more, design } as Parameters<typeof buildScene>[0]), t, size);
const plain = (html: string) => html.replace(/<[^>]+>/g, ' ');

test('the ayah number stands at the end of the ayah, not alone', () => {
  const html = frame({});
  assert.ok(!html.includes('data-layer="ayahBadge"'));
  assert.ok(html.indexOf('ٱلرَّحِيمِ') < html.indexOf('١'), 'the sign follows the last word');
  assert.ok(frame({ ayahNumberStyle: 'badge' }).includes('data-layer="ayahBadge"'));
  assert.ok(!frame({ showAyahNumber: false }).includes('١'));
});

test('no border line unless one is chosen', () => {
  assert.equal(buildScene({ ...base, design: {} }).frame?.border ?? 'none', 'none');
  assert.notEqual(frame({}), frame({ layout: { frameBorder: 'gold-thin' } }));
});

test('phrases show only their own words, and the number only with the last one', () => {
  const d = { textMode: 'phrase', phraseWords: 2, transition: 'cut' };
  const a = frame(d, 500);
  const b = frame(d, 2500);
  assert.ok(a.includes('بِسْمِ') && !a.includes('ٱلرَّحِيمِ') && !a.includes('١'));
  assert.ok(b.includes('ٱلرَّحِيمِ') && !b.includes('بِسْمِ') && b.includes('١'));
});

test('no Quran word is ever lost or changed in any way of showing it', () => {
  for (const textMode of ['ayah', 'phrase', 'page'])
    for (const textBlock of ['apart', 'card'])
      for (const w of words) assert.ok(frame({ textMode, layout: { textBlock } }, w.startMs + 500).includes(w.token), `${textMode}/${textBlock} ${w.token}`);
});

test('captions appear at their time and the word being said has its colour', () => {
  const captions = { enabled: true, cues: [{ id: 'a', text: 'one two', startMs: 0, endMs: 1000 }, { id: 'b', text: 'three', startMs: 2000, endMs: 3000 }], style: {}, activeColor: '#FFD60A' };
  assert.match(plain(frame({ captions })), /one\s+two/);
  assert.ok(frame({ captions }).includes('#FFD60A'));
  assert.ok(!plain(frame({ captions }, 1500)).match(/one|three/));
  assert.match(plain(frame({ captions }, 2500)), /three/);
  assert.ok(!frame({ captions: { ...captions, cues: [{ id: 'x', text: '<img src=x onerror=1>', startMs: 0, endMs: 4000 }] } }).includes('<img src=x'));
});

test('clips fill the whole video without a gap, in every window', () => {
  const items = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}`, pane: i % 2, kind: 'video', url: '/templates/x.mp4', durationMs: 900 + i * 333 }));
  for (const even of [true, false]) {
    const st = buildStage({ layout: 'two', transition: 'fade', transitionMs: 500, even, items }, 20_000)!;
    for (const pane of [0, 1]) {
      const spans = clipSpans(st, pane, 20_000);
      assert.equal(spans[0].startMs, 0);
      assert.equal(spans.at(-1)!.endMs, 20_000);
      for (let i = 1; i < spans.length; i += 1) assert.ok(spans[i].startMs <= spans[i - 1].endMs);
      for (let t = 0; t < 20_000; t += 130) assert.ok(clipStates(st, pane, t, 20_000).length > 0, `something at ${t}`);
    }
  }
  assert.equal(stagePanes('two-top', false).reduce((a, r) => a + r.w * r.h, 0).toFixed(3), stagePanes('full', false).reduce((a, r) => a + r.w * r.h, 0).toFixed(3));
});

test('the colour table of the export starts and ends where it should', () => {
  const none = FILTER_PRESETS.find((f) => f.id === 'none')!;
  assert.deepEqual(gradePixel(gradeOf(none, {}), [0.25, 0.5, 0.75]).map((n) => Number(n.toFixed(4))), [0.25, 0.5, 0.75]);
  const rows = gradeCube(FILTER_PRESETS[1], 5).trim().split('\n').filter((l) => /^[\d.]/.test(l));
  assert.equal(rows.length, 125);
  for (const f of FILTER_PRESETS) for (const l of gradeCube(f, 5).split('\n').filter((x) => /^[-\d]/.test(x))) for (const n of l.split(' ')) assert.ok(Number(n) >= 0 && Number(n) <= 1);
  assert.match(filterCss(gradeOf(none, { brightness: 50 })), /brightness/);
});

test('overlay, drawing and link are drawn; foreign addresses are not', () => {
  const el = (x: object) => ({ id: 'e', label: 'x', enabled: true, xPct: 50, yPct: 50, scale: 1, opacity: 1, color: '#FFFFFF', ...x });
  const pic = frame({ elements: [el({ type: 'media', mediaId: 'm1', mediaKind: 'image', aspect: 1, baseWidth: 50 })] }, 500, { mediaUrls: { m1: 'https://x.test/a.png' } });
  assert.ok(pic.includes('https://x.test/a.png'));
  assert.ok(!frame({ elements: [el({ type: 'media', url: 'https://evil.test/a.png', mediaKind: 'image', aspect: 1, baseWidth: 50 })] }).includes('evil.test'));
  assert.ok(frame({ elements: [el({ type: 'doodle', aspect: 1, baseWidth: 50, strokes: [{ d: 'M0 0L10 10', c: '#FF0000', w: 2, k: 'pen' }] })] }).includes('M0 0L10 10'));
  assert.ok(plain(frame({ elements: [el({ type: 'link', text: 'quranstudio.org' })] })).includes('quranstudio.org'));
});

test('every changing moment is a key time', () => {
  const s = buildScene({ ...base, design: { textMode: 'phrase', phraseWords: 1, captions: { enabled: true, cues: [{ id: 'a', text: 'hi', startMs: 1234, endMs: 1801 }], style: {} } } });
  const k = sceneKeyTimes(s, 30);
  assert.ok(k.some((t) => Math.abs(t - 1234) <= 34));
  assert.ok(k.some((t) => Math.abs(t - 1801) <= 34));
});

test('every offered effect and sound has its file', () => {
  const pub = path.resolve('apps/web/public');
  for (const x of [...FX_PRESETS, ...SOUND_PRESETS]) assert.ok(existsSync(path.join(pub, x.url)), x.url);
  for (const x of FX_PRESETS) assert.ok(existsSync(path.join(pub, x.url.replace('.mp4', '.webp'))));
});

test('the Basmala before a Surah is a phrase of its own, in every script', () => {
  for (const b of [['بِسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَٰنِ', 'ٱلرَّحِيمِ'], ['بِّسْمِ', 'ٱللَّهِ', 'ٱلرَّحْمَـٰنِ', 'ٱلرَّحِيمِ'], ['بِسْمِ', 'اللَّهِ', 'الرَّحْمَٰنِ', 'الرَّحِيمِ']]) {
    const w = [...b, 'قُلْ', 'هُوَ', 'ٱللَّهُ', 'أَحَدٌ'].map((token, i) => ({ wordId: i + 1, ayahNumber: 1, token, startMs: i * 500, endMs: (i + 1) * 500 }));
    const at = (t: number) => renderSceneFrame(buildScene({ words: w, translations: {}, durationMs: 4000, design: { textMode: 'phrase', phraseWords: 5, transition: 'cut' } }), t, size);
    assert.ok(at(300).includes(b[3]) && !at(300).includes('قُلْ'), b.join(' '));
    assert.ok(at(2300).includes('قُلْ') && !at(2300).includes(b[3]));
  }
});
