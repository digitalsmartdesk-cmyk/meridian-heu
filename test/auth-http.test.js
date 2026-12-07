'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { startApp } = require('./helpers');

test('magic link is single-use and short-lived; the email itself is not stored', async t => {
  const app = await startApp(); t.after(app.close);
  const c = app.client();
  const r = await c.post('/api/auth/request', { email: 'Someone@Example.com' });
  const token = new URL(r.json.devLink).searchParams.get('t');
  assert.strictEqual(app.mailer.sent[0].to, 'someone@example.com');
  assert.strictEqual((await c.post('/api/auth/verify', { token })).status, 200);
  assert.strictEqual((await c.get('/api/session')).json.signedIn, true);
  assert.strictEqual((await app.client().post('/api/auth/verify', { token })).status, 400, 'single use');

  const r2 = await c.post('/api/auth/request', { email: 'late@example.com' });
  app.clock.t += 16 * 60000;
  assert.strictEqual((await app.client().post('/api/auth/verify', { token: new URL(r2.json.devLink).searchParams.get('t') })).status, 400, 'expired');

  const dump = JSON.stringify(app.db.prepare('SELECT * FROM users').all()) + JSON.stringify(app.db.prepare('SELECT * FROM login_tokens').all());
  assert.ok(!/example\.com/i.test(dump), 'no plaintext email stored');
  assert.ok(!dump.includes(token), 'no raw token stored');
});

test('bad emails rejected; requests are rate limited', async t => {
  const app = await startApp(); t.after(app.close);
  const c = app.client();
  assert.strictEqual((await c.post('/api/auth/request', { email: 'nope' })).status, 400);
  const codes = [];
  for (let i = 0; i < 6; i++) codes.push((await c.post('/api/auth/request', { email: 'same@example.com' })).status);
  assert.ok(codes.includes(429));
});

test('the dev link is never returned in production config', async () => {
  const { load } = require('../src/server/config');
  assert.throws(() => load({ MERIDIAN_ENV: 'production' }), /Missing production configuration/);
  const k = Buffer.alloc(32, 1).toString('base64');
  const cfg = load({ MERIDIAN_ENV: 'production', DATA_KEY: k, EMAIL_PEPPER: k, BASE_URL: 'https://x.test', PAYMENT_PROVIDER: 'razorpay', MAIL_TRANSPORT: 'smtp', BILLING_DESCRIPTOR: 'NB SERVICES', DEV_SHOW_LINK: '1' });
  assert.strictEqual(cfg.devShowLink, false);
  assert.strictEqual(cfg.secureCookies, true);
});

test('state-changing calls need the app header (CSRF) and a same-origin Origin', async t => {
  const app = await startApp(); t.after(app.close);
  const res = await fetch(app.base + '/api/auth/request', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"email":"a@b.co"}' });
  assert.strictEqual(res.status, 403);
  const c = app.client();
  assert.strictEqual((await c.req('POST', '/api/auth/request', { email: 'a@b.co' }, { origin: 'https://evil.test' })).status, 403);
});

test('discretion: neutral title, noindex, strict headers, no third-party resources', async t => {
  const app = await startApp(); t.after(app.close);
  const c = app.client();
  const home = await c.get('/');
  assert.match(home.text, /<title>Notebook<\/title>/);
  assert.match(home.text, /noindex/);
  assert.ok(!/https?:\/\/(?!127\.0\.0\.1)/.test(home.text.replace(/<script id="boot"[\s\S]*?<\/script>/, '')), 'no external URLs');
  assert.strictEqual(home.headers.get('x-robots-tag'), 'noindex, nofollow, noarchive');
  assert.strictEqual(home.headers.get('referrer-policy'), 'no-referrer');
  assert.match(home.headers.get('content-security-policy'), /default-src 'none'/);
  assert.match((await c.get('/robots.txt')).text, /Disallow: \//);
  assert.strictEqual((await c.get('/../data/tests.json')).status, 404);
  assert.strictEqual((await c.get('/data/tests.json')).status, 404);
  const css = (await c.get('/css/style.css')).text;
  assert.ok(!css.includes('googleapis'));
});
