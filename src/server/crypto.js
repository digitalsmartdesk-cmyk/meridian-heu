'use strict';
const crypto = require('node:crypto');

const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
const normaliseEmail = e => String(e || '').trim().toLowerCase();
const EMAIL_RE = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const validEmail = e => typeof e === 'string' && e.length <= 320 && EMAIL_RE.test(normaliseEmail(e));

// The email address is never stored. Accounts are keyed by a keyed hash of it.
const emailHash = (pepper, email) => crypto.createHmac('sha256', pepper).update(normaliseEmail(email)).digest('hex');

// AES-256-GCM for answers at rest. Output: base64url(iv | tag | ciphertext). `aad` binds a value to its row.
function encrypt(key, plaintext, aad) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  if (aad) c.setAAD(Buffer.from(aad));
  const ct = Buffer.concat([c.update(Buffer.from(plaintext, 'utf8')), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}
function decrypt(key, blob, aad) {
  const b = Buffer.from(blob, 'base64url');
  const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
  if (aad) d.setAAD(Buffer.from(aad));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
function safeEqual(a, b) {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = { randomToken, sha256, normaliseEmail, validEmail, emailHash, encrypt, decrypt, safeEqual };
