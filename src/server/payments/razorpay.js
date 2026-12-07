'use strict';
/*
 * Razorpay UPI QR adapter (reference implementation; the payment provider is still an open owner decision).
 * - One single-use, fixed-amount UPI QR per payment attempt, closed at the payment's expiry.
 * - Unlock happens only on a verified `qr_code.credited` webhook, or on reconciliation that asks the API.
 * - No product name is sent in the QR's name or description. The statement descriptor is set on the
 *   merchant account and must be neutral (see BILLING_DESCRIPTOR and docs/OPERATIONS.md).
 */
const crypto = require('node:crypto');
const { safeEqual } = require('../crypto');

const API = 'https://api.razorpay.com/v1';

function createRazorpayProvider(cfg, fetchImpl = globalThis.fetch) {
  const { razorpayKeyId: id, razorpayKeySecret: secret, razorpayWebhookSecret: whsec } = cfg.payments;
  if (!id || !secret || !whsec) throw new Error('Razorpay needs RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET');
  const auth = 'Basic ' + Buffer.from(`${id}:${secret}`).toString('base64');
  async function call(method, path, body) {
    const res = await fetchImpl(API + path, { method, headers: { Authorization: auth, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`razorpay ${method} ${path}: ${res.status} ${json.error && json.error.code || ''}`);
    return json;
  }
  return {
    name: 'razorpay',
    testMode: id.startsWith('rzp_test_'),
    async createIntent({ paymentId, amountPaise, expiresAt }) {
      const qr = await call('POST', '/payments/qr_codes', {
        type: 'upi_qr', usage: 'single_use', fixed_amount: true, payment_amount: amountPaise,
        close_by: Math.floor(expiresAt / 1000), notes: { ref: paymentId },
      });
      return { providerRef: qr.id, qrImage: qr.image_url };
    },
    // Reconciliation: ask the provider directly.
    async fetchStatus(payment) {
      const qr = await call('GET', `/payments/qr_codes/${encodeURIComponent(payment.provider_ref)}`);
      if ((qr.payments_amount_received || 0) >= payment.amount_paise) return { status: 'paid', amountPaise: qr.payments_amount_received };
      if (qr.status === 'closed') return { status: 'expired' };
      return { status: 'pending' };
    },
    // The QR image is proxied so the browser makes no third-party request.
    async qr(payment) {
      if (!payment.qr_image) return null;
      const res = await fetchImpl(payment.qr_image);
      if (!res.ok) return null;
      return { type: res.headers.get('content-type') || 'image/png', body: Buffer.from(await res.arrayBuffer()) };
    },
    // Returns a normalised event or null when the signature does not verify.
    verifyWebhook(rawBody, headers) {
      const sig = headers['x-razorpay-signature'];
      if (!sig) return null;
      const expected = crypto.createHmac('sha256', whsec).update(rawBody).digest('hex');
      if (!safeEqual(sig, expected)) return null;
      const ev = JSON.parse(rawBody.toString('utf8'));
      if (ev.event !== 'qr_code.credited') return { type: 'ignored' };
      const qr = ev.payload && ev.payload.qr_code && ev.payload.qr_code.entity;
      const pay = ev.payload && ev.payload.payment && ev.payload.payment.entity;
      if (!qr || !pay || pay.status !== 'captured') return { type: 'ignored' };
      return { type: 'paid', providerRef: qr.id, amountPaise: pay.amount };
    },
  };
}

module.exports = { createRazorpayProvider };
