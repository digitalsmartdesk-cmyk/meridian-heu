'use strict';
// Test content is read verbatim from data/tests.json. Nothing here edits or paraphrases it.
const fs = require('node:fs');

const LABELS = ['a', 'b', 'c', 'd'];

function validate(tests) {
  const errors = [], warnings = [];
  if (!Array.isArray(tests) || tests.length < 1) errors.push('content must be a non-empty array of tests');
  (tests || []).forEach((t, ti) => {
    const where = `test ${t && t.num}`;
    if (t.num !== ti + 1) errors.push(`${where}: num must be ${ti + 1} (tests are strictly ordered)`);
    if (!t.title) errors.push(`${where}: missing title`);
    if (!Array.isArray(t.intro) || t.intro.length < 1) errors.push(`${where}: missing intro`);
    const last = ti === tests.length - 1;
    if (!last && !t.quietLine) errors.push(`${where}: every test but the last needs a quiet line`);
    if (last && t.quietLine) errors.push(`${where}: the last test must have no quiet line (it points nowhere)`);
    if (!Array.isArray(t.questions) || t.questions.length !== 20) errors.push(`${where}: needs 20 questions`);
    (t.questions || []).forEach((q, qi) => {
      const qw = `${where} Q${qi + 1}`;
      if (q.num !== qi + 1) errors.push(`${qw}: num must be ${qi + 1}`);
      if (!q.text) errors.push(`${qw}: missing text`);
      if (!Array.isArray(q.options) || q.options.length !== 4) { errors.push(`${qw}: needs 4 options`); return; }
      q.options.forEach((o, oi) => {
        if (o.label !== LABELS[oi]) errors.push(`${qw}: option ${oi + 1} label must be "${LABELS[oi]}"`);
        if (!o.text) errors.push(`${qw}${o.label}: missing text`);
        if (!o.implication) errors.push(`${qw}${o.label}: missing implication`);
      });
      const lens = q.options.map(o => (o.text || '').length);
      const spread = Math.max(...lens) - Math.min(...lens);
      if (spread > 10) warnings.push(`${qw}: option lengths differ by ${spread} characters (target 10 or less)`);
    });
  });
  return { errors, warnings };
}

function load(file) {
  const tests = JSON.parse(fs.readFileSync(file, 'utf8'));
  const { errors } = validate(tests);
  if (errors.length) throw new Error('Invalid content:\n  ' + errors.join('\n  '));
  return makeCatalog(tests);
}

function makeCatalog(tests) {
  const byNum = new Map(tests.map(t => [t.num, t]));
  return {
    count: tests.length,
    get: n => byNum.get(n) || null,
    has: n => byNum.has(n),
    isLast: n => n === tests.length,
    validPicks(n, picks) {
      const t = byNum.get(n);
      return !!t && Array.isArray(picks) && picks.length === t.questions.length && picks.every(p => LABELS.includes(p));
    },
    // What a person who owns test n may see while taking it. Implications never leave the server raw.
    forTaking(n) {
      const t = byNum.get(n);
      return {
        num: t.num, title: t.title, intro: t.intro,
        questions: t.questions.map(q => ({ num: q.num, text: q.text, options: q.options.map(o => ({ label: o.label, text: o.text })) })),
      };
    },
    // Home-page sample: from the gateway test only.
    sample() {
      const t = byNum.get(1), q = t.questions[1];
      const { weave } = require('./weave');
      const preview = weave(t, t.questions.map(() => 'b'));
      return { question: { text: q.text, options: q.options.map(o => ({ label: o.label, text: o.text })), selected: 'b' }, preview: `${preview.lead} ${preview.paragraphs[0]}` };
    },
  };
}

module.exports = { load, validate, makeCatalog, LABELS };
