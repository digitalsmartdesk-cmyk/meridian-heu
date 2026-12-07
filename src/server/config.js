'use strict';
// All configuration comes from environment variables. See .env.example.
const crypto = require('node:crypto');

function bool(v, d = false) { if (v === undefined || v === '') return d; return /^(1|true|yes|on)$/i.test(v); }
function int(v, d) { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; }

function load(env = process.env) {
  const isProd = (env.MERIDIAN_ENV || env.NODE_ENV) === 'production';
  const cfg = {
    isProd,
    port: int(env.PORT, 3000),
    host: env.HOST || '127.0.0.1',
    baseUrl: (env.BASE_URL || `http://localhost:${int(env.PORT, 3000)}`).replace(/\/$/, ''),
    dbPath: env.DB_PATH || 'var/meridian.db',
    contentPath: env.CONTENT_PATH || 'data/tests.json',
    // 32-byte keys, base64. DATA_KEY encrypts answers at rest; EMAIL_PEPPER keys the email hash.
    dataKey: env.DATA_KEY ? Buffer.from(env.DATA_KEY, 'base64') : null,
    emailPepper: env.EMAIL_PEPPER ? Buffer.from(env.EMAIL_PEPPER, 'base64') : null,
    priceRupees: int(env.PRICE_RUPEES, 99),
    retakeGapDays: int(env.RETAKE_GAP_DAYS, 14),
    loginTokenMinutes: int(env.LOGIN_TOKEN_MINUTES, 15),
    sessionDays: int(env.SESSION_DAYS, 30),
    unsavedReadingHours: int(env.UNSAVED_READING_HOURS, 24),
    paymentExpiryMinutes: int(env.PAYMENT_EXPIRY_MINUTES, 30),
    mail: {
      transport: env.MAIL_TRANSPORT || (isProd ? 'smtp' : 'console'),
      from: env.MAIL_FROM || 'Notebook <no-reply@localhost>',
      smtpUrl: env.SMTP_URL || '',
    },
    payments: {
      provider: env.PAYMENT_PROVIDER || (isProd ? 'razorpay' : 'mock'),
      billingDescriptor: env.BILLING_DESCRIPTOR || '',
      razorpayKeyId: env.RAZORPAY_KEY_ID || '',
      razorpayKeySecret: env.RAZORPAY_KEY_SECRET || '',
      razorpayWebhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    },
    // Development only: return the magic link in the API response so it can be clicked without email.
    devShowLink: !isProd && bool(env.DEV_SHOW_LINK, true),
    trustProxy: bool(env.TRUST_PROXY, false),
  };

  if (isProd) {
    const missing = [];
    if (!cfg.dataKey || cfg.dataKey.length !== 32) missing.push('DATA_KEY (32 bytes, base64)');
    if (!cfg.emailPepper || cfg.emailPepper.length < 32) missing.push('EMAIL_PEPPER (32 bytes, base64)');
    if (!env.BASE_URL || !cfg.baseUrl.startsWith('https://')) missing.push('BASE_URL (https)');
    if (cfg.payments.provider === 'mock') missing.push('PAYMENT_PROVIDER (mock is not allowed in production)');
    if (cfg.mail.transport === 'console') missing.push('MAIL_TRANSPORT (console is not allowed in production)');
    if (!cfg.payments.billingDescriptor) missing.push('BILLING_DESCRIPTOR');
    if (missing.length) throw new Error('Missing production configuration: ' + missing.join(', '));
  } else {
    // Development: derive stable throwaway keys so the app runs with no setup. Never used in production.
    if (!cfg.dataKey) cfg.dataKey = crypto.createHash('sha256').update('meridian-dev-data-key').digest();
    if (!cfg.emailPepper) cfg.emailPepper = crypto.createHash('sha256').update('meridian-dev-email-pepper').digest();
  }
  cfg.secureCookies = cfg.baseUrl.startsWith('https://');
  return cfg;
}

module.exports = { load };
