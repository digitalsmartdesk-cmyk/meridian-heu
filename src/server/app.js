'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { HttpError } = require('./service');
const { emailHash, normaliseEmail } = require('./crypto');

const PUBLIC = path.join(__dirname, '..', '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };
// Client routes, all served by the same page. Anything else is a 404.
const SPA = /^\/(|signin|auth\/verify|reflections|account|support|pay\/\d+|intro\/\d+|test\/\d+|retake\/\d+|reading\/\d+|compare\/\d+)$/;
const COOKIE = 'nb_s';

const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; style-src-attr 'unsafe-inline'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

function parseCookies(h) {
  const out = {};
  for (const part of String(h || '').split(';')) { const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return out;
}

// Small fixed-window limiter held in memory. Enough for a single instance; use a shared store if scaled out.
function limiter(max, windowMs, now) {
  const hits = new Map();
  return key => {
    const t = now(), h = hits.get(key);
    if (!h || h.reset < t) { hits.set(key, { n: 1, reset: t + windowMs }); if (hits.size > 10000) for (const [k, v] of hits) if (v.reset < t) hits.delete(k); return true; }
    h.n++; return h.n <= max;
  };
}

function createApp({ cfg, catalog, service, auth, payments, now = () => Date.now(), log = console }) {
  const indexHtml = fs.readFileSync(path.join(PUBLIC, 'index.html'), 'utf8')
    .replace('<!--BOOT-->', JSON.stringify({ sample: catalog.sample(), testMode: !!payments.testMode }).replace(/</g, '\\u003c'));
  const ipLimit = limiter(10, 10 * 60000, now), emailLimit = limiter(4, 10 * 60000, now), verifyLimit = limiter(30, 10 * 60000, now);

  function send(res, status, body, headers = {}) {
    const isBuf = Buffer.isBuffer(body), isStr = typeof body === 'string';
    const payload = isBuf || isStr ? body : JSON.stringify(body);
    res.writeHead(status, { ...SECURITY_HEADERS, ...(isBuf || isStr ? {} : { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }), ...headers });
    res.end(payload);
  }
  const sessionCookie = (value, maxAge) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${cfg.secureCookies ? '; Secure' : ''}`;
  const ipOf = req => (cfg.trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';

  function readBody(req, limit = 16384) {
    return new Promise((resolve, reject) => {
      const chunks = []; let size = 0;
      req.on('data', c => { size += c.length; if (size > limit) { reject(new HttpError(413, 'too_large')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => resolve(Buffer.concat(chunks)));
      req.on('error', reject);
    });
  }
  async function json(req) {
    const raw = await readBody(req);
    if (!raw.length) return {};
    try { return JSON.parse(raw.toString('utf8')); } catch { throw new HttpError(400, 'bad_json'); }
  }

  function serveStatic(res, rel) {
    const file = path.join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep) || rel === 'index.html') return false;
    let st; try { st = fs.statSync(file); } catch { return false; }
    if (!st.isFile()) return false;
    const ext = path.extname(file);
    const cache = ext === '.woff2' || ext === '.webp' ? 'public, max-age=2592000, immutable' : 'no-cache';
    send(res, 200, fs.readFileSync(file), { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': cache });
    return true;
  }

  const num = s => { const n = parseInt(s, 10); if (!catalog.has(n)) throw new HttpError(404, 'not_found'); return n; };

  // [method, pattern, handler(ctx), options]
  const routes = [
    ['GET', /^\/api\/session$/, c => ({ signedIn: !!c.user }), { open: true }],
    ['POST', /^\/api\/auth\/request$/, async c => {
      const { email } = await json(c.req);
      if (!ipLimit(ipOf(c.req))) throw new HttpError(429, 'slow_down');
      if (typeof email === 'string' && !emailLimit(emailHash(cfg.emailPepper, normaliseEmail(email)))) throw new HttpError(429, 'slow_down');
      const r = await auth.requestLink(email);
      if (!r.ok) throw new HttpError(400, r.error);
      return cfg.devShowLink ? { ok: true, devLink: r.link } : { ok: true };
    }, { open: true }],
    ['POST', /^\/api\/auth\/verify$/, async c => {
      if (!verifyLimit(ipOf(c.req))) throw new HttpError(429, 'slow_down');
      const { token } = await json(c.req);
      const session = auth.verify(token);
      if (!session) throw new HttpError(400, 'link_expired');
      c.headers['Set-Cookie'] = sessionCookie(session, cfg.sessionDays * 86400);
      return { ok: true };
    }, { open: true }],
    ['POST', /^\/api\/auth\/signout$/, c => { auth.signOut(c.token); c.headers['Set-Cookie'] = sessionCookie('', 0); return { ok: true }; }],
    ['GET', /^\/api\/reflections$/, c => ({ items: service.reflections(c.user) })],
    ['GET', /^\/api\/tests\/(\d+)\/offer$/, (c, m) => service.offer(c.user, num(m[1]))],
    ['GET', /^\/api\/tests\/(\d+)\/content$/, (c, m) => service.content(c.user, num(m[1]))],
    ['POST', /^\/api\/tests\/(\d+)\/attempts$/, async (c, m) => { const { picks } = await json(c.req); return service.submitAttempt(c.user, num(m[1]), picks); }],
    ['GET', /^\/api\/tests\/(\d+)\/retake$/, (c, m) => service.retakeStatus(c.user, num(m[1]))],
    ['GET', /^\/api\/tests\/(\d+)\/reading$/, (c, m) => service.reading(c.user, num(m[1]))],
    ['POST', /^\/api\/tests\/(\d+)\/save$/, (c, m) => service.save(c.user, num(m[1]))],
    ['DELETE', /^\/api\/tests\/(\d+)\/reading$/, (c, m) => service.deleteReading(c.user, num(m[1]))],
    ['GET', /^\/api\/tests\/(\d+)\/compare$/, (c, m) => service.compare(c.user, num(m[1]))],
    ['POST', /^\/api\/tests\/(\d+)\/payments$/, (c, m) => payments.start(c.user, num(m[1]))],
    ['GET', /^\/api\/payments\/([\w-]{10,40})$/, (c, m) => payments.status(c.user, m[1])],
    ['GET', /^\/api\/payments\/([\w-]{10,40})\/qr$/, async (c, m) => { const img = await payments.qr(c.user, m[1]); return { raw: img.body, type: img.type }; }],
    ['POST', /^\/api\/payments\/([\w-]{10,40})\/test-confirm$/, (c, m) => payments.testConfirm(c.user, m[1])],
    ['GET', /^\/api\/account$/, c => ({ items: service.account(c.user) })],
    ['DELETE', /^\/api\/account$/, c => { service.deleteAccount(c.user); c.headers['Set-Cookie'] = sessionCookie('', 0); return { deleted: true }; }],
  ];

  return async function handle(req, res) {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;
    try {
      // Provider webhook: raw body, signature-verified, no session.
      if (req.method === 'POST' && p === '/api/webhooks/payments') {
        const raw = await readBody(req, 262144);
        return send(res, 200, payments.webhook(raw, req.headers));
      }
      if (p.startsWith('/api/')) {
        const route = routes.find(r => r[0] === req.method && r[1].test(p));
        if (!route) throw new HttpError(404, 'not_found');
        // CSRF: state-changing calls must be same-origin JSON requests from the app.
        if (req.method !== 'GET') {
          const origin = req.headers.origin;
          if (req.headers['x-requested-with'] !== 'meridian' || (origin && origin !== cfg.baseUrl)) throw new HttpError(403, 'forbidden');
        }
        const token = parseCookies(req.headers.cookie)[COOKIE];
        const user = auth.userFor(token);
        const ctx = { req, user, token, headers: {} };
        if (!user && !(route[3] && route[3].open)) throw new HttpError(401, 'signed_out');
        const out = await route[2](ctx, p.match(route[1]));
        if (out && out.raw) return send(res, 200, out.raw, { 'Content-Type': out.type, 'Cache-Control': 'no-store', ...ctx.headers });
        return send(res, 200, out, ctx.headers);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'method_not_allowed');
      if (p === '/robots.txt') return send(res, 200, 'User-agent: *\nDisallow: /\n', { 'Content-Type': 'text/plain; charset=utf-8' });
      if (SPA.test(p)) return send(res, 200, indexHtml, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      if (serveStatic(res, decodeURIComponent(p).replace(/^\/+/, ''))) return;
      return send(res, 404, 'Not found', { 'Content-Type': 'text/plain; charset=utf-8' });
    } catch (e) {
      if (e instanceof HttpError) return send(res, e.status, { error: e.code });
      log.error('[error]', req.method, p.replace(/[\w-]{20,}/g, ':id'), e && e.stack || e);
      return send(res, 500, { error: 'server_error' });
    }
  };
}

module.exports = { createApp, COOKIE };
