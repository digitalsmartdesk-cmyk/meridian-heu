'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { load } = require('../src/server/content');
const { weave, implications, JOINERS, OPENERS } = require('../src/server/weave');

const c = load('data/tests.json');
const randomPicks = seed => { let s = seed; return Array.from({ length: 20 }, () => 'abcd'[(s = (s * 1103515245 + 12345) & 0x7fffffff) % 4]); };
const strip = s => s.charAt(0).toLowerCase() + s.slice(1);

test('every chosen implication appears verbatim, in order, with only approved words added', () => {
  for (let n = 1; n <= 5; n++) for (let k = 0; k < 200; k++) {
    const picks = randomPicks(n * 1000 + k), t = c.get(n);
    const text = weave(t, picks).paragraphs.join(' ');
    let rest = text;
    for (const imp of implications(t, picks)) {
      const i = rest.indexOf(imp) >= 0 ? rest.indexOf(imp) : rest.indexOf(strip(imp));
      assert.ok(i >= 0, `missing implication: ${imp}`);
      const gap = rest.slice(0, i).trim();
      if (gap) assert.ok([...JOINERS, ...Object.values(OPENERS).flat()].includes(gap), `unapproved words: "${gap}"`);
      rest = rest.slice(i + imp.length);
    }
    assert.strictEqual(rest.trim(), '');
  }
});

test('reading is four paragraphs, deterministic, and never a list', () => {
  const t = c.get(1), picks = randomPicks(7);
  const a = weave(t, picks), b = weave(t, picks);
  assert.deepStrictEqual(a, b);
  assert.strictEqual(a.paragraphs.length, 4);
  for (const p of a.paragraphs) assert.ok(!/^\s*[-*•\d]/.test(p) && !p.includes('\n'));
});

test('no joining word repeats within one reading', () => {
  for (let k = 0; k < 300; k++) {
    const text = weave(c.get(2), randomPicks(k)).paragraphs.join(' ');
    for (const j of JOINERS) assert.ok(text.split(j + ' ').length - 1 <= 1, `${j} repeated`);
  }
});

test('voice rules: no scores, advice or comparison words introduced by the engine', () => {
  const added = [...JOINERS, ...Object.values(OPENERS).flat()].join(' ').toLowerCase();
  for (const w of ['should', 'score', 'many people', 'most people', 'others', 'percent', 'try ']) assert.ok(!added.includes(w), w);
});
