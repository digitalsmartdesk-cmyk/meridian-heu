'use strict';
/*
 * Weaving engine (owner decision: rule-based templating, no model-written text).
 *
 * The 20 implications a person chose are joined into one reflected reading. Every implication appears
 * verbatim and in question order; only the first letter may be lower-cased where a joining word
 * precedes it. The only words added are the small, neutral vocabulary below, which the owner reviews.
 *
 * Shape: four paragraphs of five (questions 1-5, 6-10, 11-15, 16-20). Paragraphs 2-4 may open with a
 * short opener. Inside a paragraph, a few joins use a joining word and the rest are plain sentence
 * breaks. Which pattern, opener and joining words are used is chosen deterministically from the
 * test and the answers, so the same answers always produce the same reading and different answer
 * patterns read differently. No joining word repeats within one reading, and none is used before a
 * sentence that already contains its own words ("Beneath that, ... beneath").
 */

const LEAD = 'Taken together, here is what your answers reflect back.';

// Owner-reviewable vocabulary. Keep each entry neutral: it must not add meaning, judgment or advice.
const JOINERS = ['And', 'Alongside that,', 'Beneath that,', 'At the same time,', 'With that,', 'Close to this,', 'Next to it,'];
const OPENERS = {
  1: [''],
  2: ['Looking closer,', 'Further in,', ''],
  3: ['Further in,', 'Looking closer,', ''],
  4: ['Last,', 'Finally,', 'In the end,'],
};
// Join patterns within a paragraph of five: 1 = joining word before that sentence, 0 = plain break.
const PATTERNS = [[1, 0, 1, 0], [0, 1, 0, 1], [1, 0, 0, 1], [0, 1, 0, 0], [0, 0, 1, 0]];
const PARA = 5;

function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Lower-case the first letter after a joining word, except for "I" / "I'm" and similar.
function lead(s) { return /^I(\b|['’])/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1); }

function implications(test, picks) {
  return picks.map((label, i) => {
    const o = test.questions[i].options.find(x => x.label === label);
    if (!o) throw new Error(`no option ${label} for question ${i + 1}`);
    return o.implication;
  });
}

function weave(test, picks) {
  const imps = implications(test, picks);
  const r = rng(fnv1a(`${test.num}:${picks.join('')}`));
  const pick = arr => arr[Math.floor(r() * arr.length)];
  const pool = JOINERS.slice();
  // Never use a joining word whose own words (4+ letters) already appear in the sentence it introduces.
  const clashes = (j, sentence) => j.replace(/[^A-Za-z ]/g, '').split(' ').filter(w => w.length >= 4)
    .some(w => new RegExp(`\\b${w}\\b`, 'i').test(sentence));
  const takeJoiner = sentence => {
    const choices = pool.filter(j => !clashes(j, sentence));
    if (!choices.length) return null; // fall back to a plain sentence break rather than repeat a word
    const j = choices[Math.floor(r() * choices.length)];
    pool.splice(pool.indexOf(j), 1);
    return j;
  };

  const paragraphs = [];
  for (let start = 0, p = 1; start < imps.length; start += PARA, p++) {
    const chunk = imps.slice(start, start + PARA);
    const pattern = pick(PATTERNS);
    const opener = pick(OPENERS[p] || ['']);
    const parts = chunk.map((s, k) => {
      if (k === 0) return opener ? `${opener} ${lead(s)}` : s;
      if (!pattern[k - 1]) return s;
      const j = takeJoiner(s);
      return j ? `${j} ${lead(s)}` : s;
    });
    paragraphs.push(parts.join(' '));
  }
  return { lead: LEAD, paragraphs };
}

module.exports = { weave, implications, LEAD, JOINERS, OPENERS, PATTERNS };
