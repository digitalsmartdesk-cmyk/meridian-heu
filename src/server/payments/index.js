'use strict';
/*
 * Per-test payments. A payment unlocks a test only after the provider confirms it (webhook or
 * reconciliation). Marking paid is idempotent. A paid-but-unfinished test stays paid.
 */
const { tx } = require('../db');
const { randomToken } = require('../crypto');
const { createMockProvider } = require('./mock');
const { createRazorpayProvider } = require('./razorpay');

function createProvider(cfg) {
  if (cfg.payments.provider === 'mock') return createMockProvider();
  if (cfg.payments.provider === 'razorpay') return createRazorpayProvider(cfg);
  throw new Error(`Unknown PAYMENT_PROVIDER: ${cfg.payments.provider}`);
}

function createPayments({ db, cfg, service, provider, now = () => Date.now(), log = console }) {
  const { HttpError } = service;
  const get = id => db.prepare('SELECT * FROM payments WHERE id = ?').get(id) || null;
  const view = p => ({ id: p.id, num: p.test_num, status: p.status, price: p.amount_paise / 100, testMode: !!provider.testMode });

  // Mark a payment paid and grant the test. Safe to call any number of times.
  function confirm(payment, amountPaise) {
    return tx(db, () => {
      const p = get(payment.id);
      if (!p || p.status === 'paid' || p.status === 'duplicate') return p;
      if (amountPaise != null && amountPaise < p.amount_paise) { log.warn(`[payments] underpaid ${p.id}`); return p; }
      if (p.user_id == null) {
        // The person deleted their account before the payment landed. Nothing to unlock; refund manually.
        db.prepare("UPDATE payments SET status = 'duplicate', paid_at = ? WHERE id = ?").run(now(), p.id);
        log.warn(`[payments] payment ${p.id} arrived for a deleted account: refund`);
        return get(p.id);
      }
      const owned = db.prepare('SELECT 1 FROM entitlements WHERE user_id = ? AND test_num = ?').get(p.user_id, p.test_num);
      if (owned) {
        db.prepare("UPDATE payments SET status = 'duplicate', paid_at = ? WHERE id = ?").run(now(), p.id);
        log.warn(`[payments] duplicate payment ${p.id}: refund`);
      } else {
        db.prepare("UPDATE payments SET status = 'paid', paid_at = ? WHERE id = ?").run(now(), p.id);
        db.prepare('INSERT INTO entitlements (user_id, test_num, payment_id, granted_at) VALUES (?, ?, ?, ?)').run(p.user_id, p.test_num, p.id, now());
      }
      return get(p.id);
    });
  }

  async function reconcile(p) {
    if (p.status !== 'pending' && p.status !== 'expired') return p;
    try {
      const s = await provider.fetchStatus(p);
      if (s && s.status === 'paid') return confirm(p, s.amountPaise);
      if (s && s.status === 'expired' && p.status === 'pending') db.prepare("UPDATE payments SET status = 'expired' WHERE id = ? AND status = 'pending'").run(p.id);
    } catch (e) { log.warn(`[payments] reconcile ${p.id} failed: ${e.message}`); }
    const fresh = get(p.id);
    if (fresh.status === 'pending' && fresh.expires_at < now() && provider.name === 'mock') db.prepare("UPDATE payments SET status = 'expired' WHERE id = ?").run(p.id);
    return get(p.id);
  }

  return {
    testMode: !!provider.testMode,
    async start(u, n) {
      const offer = service.offer(u, n);
      if (offer.paid) throw new HttpError(409, 'already_paid');
      if (offer.complete) throw new HttpError(409, 'already_complete');
      // Reuse a live pending payment for the same test rather than creating a second QR.
      const live = db.prepare("SELECT * FROM payments WHERE user_id = ? AND test_num = ? AND status = 'pending' AND expires_at > ? ORDER BY created_at DESC LIMIT 1").get(u, n, now() + 60000);
      if (live) return view(live);
      const id = randomToken(16), amountPaise = cfg.priceRupees * 100, expiresAt = now() + cfg.paymentExpiryMinutes * 60000;
      const intent = await provider.createIntent({ paymentId: id, amountPaise, expiresAt });
      db.prepare("INSERT INTO payments (id, user_id, test_num, provider, provider_ref, amount_paise, status, qr_image, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?)")
        .run(id, u, n, provider.name, intent.providerRef, amountPaise, intent.qrImage || null, now(), expiresAt);
      return view(get(id));
    },

    async status(u, id) {
      const p = get(id);
      if (!p || p.user_id !== u) throw new HttpError(404, 'not_found');
      return view(await reconcile(p));
    },

    async qr(u, id) {
      const p = get(id);
      if (!p || p.user_id !== u || p.status !== 'pending') throw new HttpError(404, 'not_found');
      const img = await provider.qr(p);
      if (!img) throw new HttpError(404, 'not_found');
      return img;
    },

    // Test mode only: stands in for the provider's webhook.
    testConfirm(u, id) {
      if (provider.name !== 'mock') throw new HttpError(404, 'not_found');
      const p = get(id);
      if (!p || p.user_id !== u) throw new HttpError(404, 'not_found');
      return view(confirm(p));
    },

    webhook(rawBody, headers) {
      const ev = provider.verifyWebhook(rawBody, headers);
      if (!ev) throw new HttpError(400, 'bad_signature');
      if (ev.type !== 'paid') return { ok: true };
      const p = db.prepare('SELECT * FROM payments WHERE provider = ? AND provider_ref = ?').get(provider.name, ev.providerRef);
      if (!p) { log.warn('[payments] webhook for unknown reference'); return { ok: true }; }
      confirm(p, ev.amountPaise);
      return { ok: true };
    },

    // Periodic job: ask the provider about recent unconfirmed payments.
    async reconcileAll() {
      const rows = db.prepare("SELECT * FROM payments WHERE status IN ('pending','expired') AND created_at > ?").all(now() - 2 * 86400000);
      for (const p of rows) await reconcile(p);
    },
  };
}

module.exports = { createPayments, createProvider };
