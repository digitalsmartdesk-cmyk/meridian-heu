'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const { validate, load } = require('../src/server/content');

const raw = JSON.parse(fs.readFileSync('data/tests.json', 'utf8'));

test('content file is valid: 5 tests x 20 questions x 4 options, quiet lines on all but the last', () => {
  const { errors } = validate(raw);
  assert.deepStrictEqual(errors, []);
  assert.strictEqual(raw.length, 5);
  assert.strictEqual(raw.flatMap(t => t.questions).length, 100);
  assert.strictEqual(raw.flatMap(t => t.questions.flatMap(q => q.options)).length, 400);
});

test('option length spread: only the known exception exceeds 10 characters', () => {
  const { warnings } = validate(raw);
  assert.deepStrictEqual(warnings, ['test 3 Q17: option lengths differ by 11 characters (target 10 or less)']);
});

test('validator rejects content that would break the rules', () => {
  const broken = JSON.parse(JSON.stringify(raw));
  broken[4].quietLine = 'points somewhere';
  broken[0].questions[0].options.pop();
  const { errors } = validate(broken);
  assert.ok(errors.some(e => e.includes('last test must have no quiet line')));
  assert.ok(errors.some(e => e.includes('needs 4 options')));
});

test('content served for taking a test carries no implications', () => {
  const c = load('data/tests.json');
  const s = JSON.stringify(c.forTaking(1));
  assert.ok(!s.includes('implication'));
  assert.ok(!s.includes(raw[0].questions[0].options[0].implication));
});
