'use strict';
/*
 * Server-side rules. The client is never trusted: every unlock, purchase, attempt, retake and
 * comparison is decided here.
 *
 * Sequence: test 1 is always available to buy. Test N+1 becomes visible and purchasable only once
 * test N is complete. Nothing about a test beyond the next one is ever returned.
 */
const { tx } = require('./db');
const { encrypt, decrypt, randomToken } = require('./crypto');
const { weave } = require('./weave');

const DAY = 86400000;

class HttpError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }

function createService({ db, cfg, catalog, now = () => Date.now() }) {
  const q = {
    record: db.prepare('SELECT * FROM records WHERE user_id = ? AND test_num = ?'),
    records: db.prepare('SELECT * FROM records WHERE user_id = ? ORDER BY test_num'),
    ent: db.prepare('SELECT 1 FROM entitlements WHERE user_id = ? AND test_num = ?'),
    ents: db.prepare('SELECT test_num FROM entitlements WHERE user_id = ?'),
  };
  const aad = (userId, n, a) => `u${userId}:t${n}:a${a}`;
  const enc = (userId, n, a, picks) => encrypt(cfg.dataKey, JSON.stringify(picks), aad(userId, n, a));
  const dec = (userId, n, a, blob) => blob ? JSON.parse(decrypt(cfg.dataKey, blob, aad(userId, n, a))) : null;

  const record = (u, n) => q.record.get(u, n) || null;
  const complete = (u, n) => !!record(u, n);
  const paid = (u, n) => !!q.ent.get(u, n);
  // The one test a person may buy or begin next: the first incomplete test whose predecessor is complete.
  function nextAvailable(u) {
    for (let n = 1; n <= catalog.count; n++) if (!complete(u, n)) return (n === 1 || complete(u, n - 1)) ? n : null;
    return null;
  }
  // A test is visible to a person if they own it (paid or complete) or it is the single next one.
  const visible = (u, n) => catalog.has(n) && (paid(u, n) || complete(u, n) || nextAvailable(u) === n);
  function assertVisible(u, n) { if (!visible(u, n)) throw new HttpError(404, 'not_found'); }

  function retakeState(r) {
    if (!r || r.deleted || !r.picks1) return { canRetake: false, retakeAt: null };
    if (r.picks2) return { canRetake: false, retakeAt: null };
    const at = r.completed_at + cfg.retakeGapDays * DAY;
    return { canRetake: now() >= at, retakeAt: at };
  }

  // Readings nobody chose to save are cleared after a while. The test stays complete.
  function sweepUnsaved() {
    if (cfg.unsavedReadingHours <= 0) return;
    const cutoff = now() - cfg.unsavedReadingHours * 3600000;
    db.prepare(`UPDATE records SET picks1 = NULL, picks2 = NULL, deleted = 1
      WHERE saved = 0 AND deleted = 0 AND MAX(completed_at, COALESCE(retaken_at, 0)) < ?`).run(cutoff);
  }

  return {
    HttpError, nextAvailable, visible, paid, complete, sweepUnsaved,

    // Reflections hub: owned tests plus only the one next available test. Nothing else.
    reflections(u) {
      const out = [];
      for (const r of q.records.all(u)) {
        const t = catalog.get(r.test_num);
        out.push({ num: t.num, title: t.title, state: r.deleted ? 'deleted' : 'complete' });
      }
      const n = nextAvailable(u);
      if (n) {
        const t = catalog.get(n);
        out.push({ num: t.num, title: t.title, state: paid(u, n) ? 'paid' : 'available', price: cfg.priceRupees });
      }
      return out;
    },

    // Title and price only, for the payment screen of the single visible next test.
    offer(u, n) {
      assertVisible(u, n);
      const t = catalog.get(n);
      return { num: t.num, title: t.title, price: cfg.priceRupees, paid: paid(u, n), complete: complete(u, n), billingDescriptor: cfg.payments.billingDescriptor || null };
    },

    // Full questions, only for a test the person has paid for.
    content(u, n) {
      assertVisible(u, n);
      if (!paid(u, n)) throw new HttpError(402, 'payment_required');
      return catalog.forTaking(n);
    },

    submitAttempt(u, n, picks) {
      assertVisible(u, n);
      if (!paid(u, n)) throw new HttpError(402, 'payment_required');
      if (!catalog.validPicks(n, picks)) throw new HttpError(400, 'invalid_answers');
      return tx(db, () => {
        const r = record(u, n);
        if (!r) {
          db.prepare('INSERT INTO records (user_id, test_num, completed_at, picks1) VALUES (?, ?, ?, ?)').run(u, n, now(), enc(u, n, 1, picks));
          return { attempt: 1 };
        }
        const { canRetake } = retakeState(r);
        if (!canRetake) throw new HttpError(409, 'retake_not_available');
        db.prepare('UPDATE records SET picks2 = ?, retaken_at = ? WHERE user_id = ? AND test_num = ?').run(enc(u, n, 2, picks), now(), u, n);
        return { attempt: 2 };
      });
    },

    // Whether a retake may begin now (the questions come from content()).
    retakeStatus(u, n) {
      assertVisible(u, n);
      const r = record(u, n);
      if (!r) return { firstAttempt: true, canRetake: false, retakeAt: null };
      return { firstAttempt: false, ...retakeState(r) };
    },

    reading(u, n) {
      assertVisible(u, n);
      const r = record(u, n);
      if (!r || r.deleted) throw new HttpError(404, 'not_found');
      const t = catalog.get(n);
      const latest = r.picks2 ? dec(u, n, 2, r.picks2) : dec(u, n, 1, r.picks1);
      const w = weave(t, latest);
      const out = { num: t.num, title: t.title, lead: w.lead, paragraphs: w.paragraphs, saved: !!r.saved, quietLine: null, door: null };
      if (!catalog.isLast(n)) {
        out.quietLine = t.quietLine;
        // The single door to the next test, revealed only here, after this one is complete.
        const next = catalog.get(n + 1);
        if (!complete(u, n + 1)) out.door = { num: next.num, title: next.title, price: cfg.priceRupees, paid: paid(u, n + 1) };
      }
      return out;
    },

    compare(u, n) {
      assertVisible(u, n);
      const r = record(u, n);
      if (!r || r.deleted || !r.picks1 || !r.picks2) throw new HttpError(404, 'not_found');
      const t = catalog.get(n), A = dec(u, n, 1, r.picks1), B = dec(u, n, 2, r.picks2);
      const marks = A.map((a, i) => (a === B[i] ? 'unchanged' : 'shifted'));
      const text = (i, l) => t.questions[i].options.find(o => o.label === l).text;
      return {
        num: t.num, title: t.title, marks,
        unchanged: marks.filter(m => m === 'unchanged').length,
        shifted: marks.filter(m => m === 'shifted').length,
        shifts: marks.map((m, i) => m === 'shifted' ? { question: t.questions[i].text, then: text(i, A[i]), now: text(i, B[i]) } : null).filter(Boolean),
      };
    },

    save(u, n) {
      assertVisible(u, n);
      const res = db.prepare('UPDATE records SET saved = 1 WHERE user_id = ? AND test_num = ? AND deleted = 0').run(u, n);
      if (!res.changes) throw new HttpError(404, 'not_found');
      return { saved: true };
    },

    // Hard delete of the answers. The test stays complete and the next test stays unlocked;
    // no retake or comparison is possible afterwards (owner decision).
    deleteReading(u, n) {
      assertVisible(u, n);
      const res = db.prepare('UPDATE records SET picks1 = NULL, picks2 = NULL, saved = 0, deleted = 1 WHERE user_id = ? AND test_num = ?').run(u, n);
      if (!res.changes) throw new HttpError(404, 'not_found');
      return { deleted: true };
    },

    // Account: owned (complete) tests only.
    account(u) {
      return q.records.all(u).map(r => {
        const t = catalog.get(r.test_num), rs = retakeState(r);
        return {
          num: t.num, title: t.title, deleted: !!r.deleted, saved: !!r.saved,
          canRead: !r.deleted, canCompare: !r.deleted && !!r.picks2,
          canRetake: rs.canRetake, retakeAt: rs.canRetake ? null : rs.retakeAt,
        };
      });
    },

    // Delete everything: account, answers, readings, entitlements, sessions, pending login tokens.
    // Payment rows are kept for accounting with the link to the person removed (ON DELETE SET NULL).
    deleteAccount(u) {
      tx(db, () => {
        const row = db.prepare('SELECT email_hash FROM users WHERE id = ?').get(u);
        if (row) db.prepare('DELETE FROM login_tokens WHERE email_hash = ?').run(row.email_hash);
        db.prepare('DELETE FROM users WHERE id = ?').run(u);
      });
      return { deleted: true };
    },

    newId: () => randomToken(16),
  };
}

module.exports = { createService, HttpError };
