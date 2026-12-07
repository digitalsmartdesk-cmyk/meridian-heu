'use strict';
const http = require('node:http');
const { load } = require('../src/server/config');
const { build } = require('../src/server/build');
const db = require('../src/server/db');

const DAY = 86400000;

// A full app on an in-memory database with a controllable clock and an in-memory mailer.
async function startApp(env = {}, overrides = {}) {
  const clock = { t: Date.UTC(2026, 0, 1) };
  const cfg = load({ MERIDIAN_ENV: 'test', DB_PATH: ':memory:', MAIL_TRANSPORT: 'memory', PAYMENT_PROVIDER: 'mock', ...env });
  const log = { log() {}, warn() {}, error() {} };
  const parts = build(cfg, { db: db.open(':memory:'), now: () => clock.t, log, ...overrides });
  const server = http.createServer(parts.handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  cfg.baseUrl = base;

  function client() {
    let cookie = '';
    async function req(method, path, body, headers = {}) {
      const h = { ...(cookie ? { cookie } : {}), ...headers };
      if (method !== 'GET') Object.assign(h, { 'content-type': 'application/json', 'x-requested-with': 'meridian' }, headers);
      const res = await fetch(base + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
      const sc = res.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
      const text = await res.text();
      let json = null; try { json = JSON.parse(text); } catch {}
      return { status: res.status, json, text, headers: res.headers };
    }
    return {
      req,
      get: p => req('GET', p),
      post: (p, b) => req('POST', p, b),
      del: p => req('DELETE', p),
      async signIn(email = `p${Math.random().toString(36).slice(2)}@example.com`) {
        const r = await req('POST', '/api/auth/request', { email });
        const token = new URL(r.json.devLink).searchParams.get('t');
        const v = await req('POST', '/api/auth/verify', { token });
        if (v.status !== 200) throw new Error('sign in failed');
        return this;
      },
      async buy(n) {
        const p = await req('POST', `/api/tests/${n}/payments`);
        if (p.status !== 200) return p;
        return req('POST', `/api/payments/${p.json.id}/test-confirm`);
      },
      async complete(n, picks = Array(20).fill('a')) { await this.buy(n); return req('POST', `/api/tests/${n}/attempts`, { picks }); },
    };
  }
  return { ...parts, cfg, clock, base, client, close: () => new Promise(r => server.close(r)) };
}

module.exports = { startApp, DAY };
