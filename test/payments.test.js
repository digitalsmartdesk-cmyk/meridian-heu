'use strict';
const test = require('node:test');
const assert = require('node:assert');
const crypto = require('node:crypto');
const { startApp } = require('./helpers');
const { createRazorpayProvider } = require('../src/server/payments/razorpay');

const WH = 'whsec_test';
function fakeRazorpay() {
  const qrs = new Map(); let i = 0;
  const fetchImpl = async (url, opts = {}) => {
    const ok = body => ({ ok: true, status: 200, json: async () => body, headers: new Map([['content-type', 'image/png']]), arrayBuffer: async () => new ArrayBuffer(4) });
    if (opts.method === 'POST' && url.endsWith('/payments/qr_codes')) {
      const body = JSON.parse(opts.body); const id = `qr_${++i}`;
      assert.strictEqual(body.type, 'upi_qr'); assert.strictEqual(body.usage, 'single_use'); assert.strictEqual(body.fixed_amount, true);
      assert.ok(!('description' in body) && !('name' in body), 'no product name sent to the provider');
      qrs.set(id, { id, status: 'active', payments_amount_received: 0, image_url: 'https://rzp.example/qr.png', amount: body.payment_amount });
      return ok(qrs.get(id));
    }
    const m = url.match(/qr_codes\/(qr_\d+)$/); if (m) return ok(qrs.get(m[1]));
    if (url === 'https://rzp.example/qr.png') return ok({});
    return { ok: false, status: 404, json: async () => ({}) };
  };
  const cfg = { payments: { razorpayKeyId: 'rzp_test_x', razorpayKeySecret: 's', razorpayWebhookSecret: WH } };
  return { provider: createRazorpayProvider(cfg, fetchImpl), qrs };
}
const sign = body => crypto.createHmac('sha256', WH).update(body).digest('hex');
const event = (qrId, amount) => JSON.stringify({ event: 'qr_code.credited', payload: { qr_code: { entity: { id: qrId } }, payment: { entity: { amount, status: 'captured' } } } });

async function postWebhook(base, body, sig) {
  return fetch(base + '/api/webhooks/payments', { method: 'POST', headers: { 'content-type': 'application/json', 'x-razorpay-signature': sig }, body });
}

test('webhook: unlock only on a verified signature, idempotent, amount checked', async t => {
  const { provider } = fakeRazorpay();
  const app = await startApp({}, { provider }); t.after(app.close);
  const c = await app.client().signIn();
  const p = (await c.post('/api/tests/1/payments')).json;
  assert.strictEqual(p.testMode, true);
  const ref = app.db.prepare('SELECT provider_ref FROM payments WHERE id = ?').get(p.id).provider_ref;
  assert.strictEqual((await c.post(`/api/payments/${p.id}/test-confirm`)).status, 404, 'no test confirm with a real provider');

  assert.strictEqual((await postWebhook(app.base, event(ref, 9900), 'bad')).status, 400);
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 402);
  assert.strictEqual((await postWebhook(app.base, event(ref, 100), sign(event(ref, 100)))).status, 200);
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 402, 'underpayment does not unlock');

  const body = event(ref, 9900);
  for (let i = 0; i < 3; i++) assert.strictEqual((await postWebhook(app.base, body, sign(body))).status, 200);
  assert.strictEqual((await c.get(`/api/payments/${p.id}`)).json.status, 'paid');
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 200);
  assert.strictEqual(app.db.prepare('SELECT COUNT(*) n FROM entitlements').get().n, 1);
});

test('reconciliation unlocks a payment whose webhook never arrived', async t => {
  const { provider, qrs } = fakeRazorpay();
  const app = await startApp({}, { provider }); t.after(app.close);
  const c = await app.client().signIn();
  const p = (await c.post('/api/tests/1/payments')).json;
  const ref = app.db.prepare('SELECT provider_ref FROM payments WHERE id = ?').get(p.id).provider_ref;
  assert.strictEqual((await c.get(`/api/payments/${p.id}`)).json.status, 'pending');
  qrs.get(ref).payments_amount_received = 9900;
  await app.payments.reconcileAll();
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 200);
  const qr = await c.get(`/api/payments/${p.id}/qr`);
  assert.strictEqual(qr.status, 404, 'QR no longer served once paid');
});

test('a second payment for an owned test is marked duplicate (refund), not double-granted', async t => {
  const { provider } = fakeRazorpay();
  const app = await startApp({ PAYMENT_EXPIRY_MINUTES: '30' }, { provider }); t.after(app.close);
  const c = await app.client().signIn();
  const p1 = (await c.post('/api/tests/1/payments')).json;
  app.clock.t += 31 * 60000; // first QR expired; a fresh one is issued
  const p2 = (await c.post('/api/tests/1/payments')).json;
  assert.notStrictEqual(p1.id, p2.id);
  for (const p of [p2, p1]) {
    const ref = app.db.prepare('SELECT provider_ref FROM payments WHERE id = ?').get(p.id).provider_ref;
    const b = event(ref, 9900); await postWebhook(app.base, b, sign(b));
  }
  assert.deepStrictEqual(app.db.prepare('SELECT status FROM payments ORDER BY created_at').all().map(r => r.status), ['duplicate', 'paid']);
});

test('a pending payment is reused rather than creating a second QR', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  const a = (await c.post('/api/tests/1/payments')).json, b = (await c.post('/api/tests/1/payments')).json;
  assert.strictEqual(a.id, b.id);
  assert.match((await c.get(`/api/payments/${a.id}/qr`)).headers.get('content-type'), /svg/);
});
