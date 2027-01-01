import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitMeasuredWords, heardInRange, parseMeasuredTimings, quietCut, timingsForWords } from '../src/integrations/recitations/measured-timings.js';
import { validateTimingSequence } from '../src/modules/alignment/alignment.router.js';

const w = (wordId: number, ayah: number, startMs: number, endMs: number) => ({ wordId, ayah, startMs, endMs });
const valid = (words: Array<[number, number, number, number]>, ids: number[], ms: number) =>
  validateTimingSequence(words.map(([wordId, startMs, endMs]) => ({ wordId, startMs, endMs })), ids, ms);

test('heardInRange cuts exactly the chosen ayahs and knows their neighbours', () => {
  const all = [w(1, 1, 0, 500), w(2, 1, 500, 900), w(3, 2, 1000, 1500), w(4, 3, 1600, 2000), w(5, 4, 2100, 2600)];
  const r = heardInRange(all, 2, 3)!;
  assert.deepEqual(r.words.map((x) => x.wordId), [3, 4]);
  assert.equal(r.before?.wordId, 2);
  assert.equal(r.after?.wordId, 5);
  assert.equal(heardInRange(all, 5, 6), null);
});

test('heardInRange leaves out a return to the ayah before', () => {
  const all = [w(1, 1, 0, 500), w(3, 2, 1000, 1500), w(1, 1, 1500, 1900), w(3, 2, 1900, 2300), w(4, 3, 2400, 2600)];
  assert.deepEqual(heardInRange(all, 2, 2)!.words.map((x) => x.startMs), [1000, 1900]);
});

test('a repeated phrase is kept as repeats; every word stands once and in order', () => {
  const m = fitMeasuredWords([1, 2, 3, 4], [w(1, 1, 1000, 1400), w(2, 1, 1400, 2000), w(1, 1, 2200, 2600), w(2, 1, 2600, 3000), w(3, 1, 3000, 3500), w(4, 1, 3500, 4000)], 900, 3200)!;
  assert.deepEqual(m.words.map((x) => x.slice(0, 3)), [[1, 100, 500], [2, 500, 1100], [3, 2100, 2600], [4, 2600, 3100]]);
  assert.deepEqual(m.repeats, [[1, 1300, 1700], [2, 1700, 2100]]);
  assert.ok(valid(m.words, [1, 2, 3, 4], 3200).valid);
});

test('words without a time, zero-length words and overlaps still give a valid sequence', () => {
  const m = fitMeasuredWords([1, 2, 3, 4, 5], [w(1, 1, 0, 500), w(3, 1, 900, 900), w(4, 1, 890, 1300), w(5, 1, 1290, 1400)], 0, 1400)!;
  const check = valid(m.words, [1, 2, 3, 4, 5], 1400);
  assert.ok(check.valid, check.reason);
  assert.equal(m.words[1][3], 0.5);
  // Nothing heard, or hardly anything: no made-up sync.
  assert.equal(fitMeasuredWords([1, 2, 3, 4, 5], [w(1, 1, 0, 500)], 0, 1000), null);
});

test('very short words at the very end never run past the recording', () => {
  const m = fitMeasuredWords([1, 2, 3], [w(1, 1, 0, 995), w(2, 1, 995, 1000), w(3, 1, 1000, 1000)], 0, 1000)!;
  const check = valid(m.words, [1, 2, 3], 1000);
  assert.ok(check.valid, check.reason);
});

test('quietCut picks the quiet frame nearest to the wanted time', () => {
  const levels = [-10, -10, -60, -60, -60, -60, -10, -10];
  assert.equal(quietCut(levels, 0, 140, 90), 80);
  assert.equal(quietCut([-10, -12, -11, -30, -12, -10], 0, 100, 0) > 0, true);
});

test('timingsForWords serves a part of the clip and refuses other words', () => {
  const m = parseMeasuredTimings(JSON.stringify({ words: [[1, 0, 10, 1], [2, 10, 20, 1], [3, 20, 30, 1]], repeats: [[1, 12, 14], [3, 30, 35]] }))!;
  assert.deepEqual(timingsForWords(m, [2, 3])!.repeats, [[3, 30, 35]]);
  assert.equal(timingsForWords(m, [2, 4]), null);
  assert.equal(timingsForWords(m, [3, 2]), null);
  assert.equal(parseMeasuredTimings('{"words":[[1,2]]}'), null);
});

test('a Bismillah the reciter leaves out takes no time and does not move the cut', () => {
  const all = [1, 2, 3, 4].map((id) => w(id, 1, 0, 0)).concat([w(5, 1, 1560, 1743), w(6, 1, 1743, 2023), w(7, 2, 2500, 3000)]);
  const r = heardInRange(all, 1, 1)!;
  assert.equal(r.words[0].startMs, 1560);
  const m = fitMeasuredWords([1, 2, 3, 4, 5, 6], r.words, 1400, 700)!;
  assert.deepEqual(m.words.map((x) => x.slice(1, 3)), [[0, 20], [20, 40], [40, 60], [60, 80], [160, 343], [343, 623]]);
  assert.ok(valid(m.words, [1, 2, 3, 4, 5, 6], 700).valid);
});
