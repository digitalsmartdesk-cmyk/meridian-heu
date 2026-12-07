'use strict';
// Email magic link only: single-use, short-lived token. No password, name, phone or social login.
const { randomToken, sha256, emailHash, validEmail, normaliseEmail } = require('./crypto');
const { tx } = require('./db');

function createAuth({ db, cfg, mailer, now = () => Date.now() }) {
  const MIN = 60000, DAY = 86400000;

  async function requestLink(email) {
    if (!validEmail(email)) return { ok: false, error: 'invalid_email' };
    const token = randomToken(32);
    const eh = emailHash(cfg.emailPepper, email);
    db.prepare('INSERT INTO login_tokens (token_hash, email_hash, expires_at) VALUES (?, ?, ?)').run(sha256(token), eh, now() + cfg.loginTokenMinutes * MIN);
    const link = `${cfg.baseUrl}/auth/verify?t=${encodeURIComponent(token)}`;
    await mailer.sendLoginLink(normaliseEmail(email), link, cfg.loginTokenMinutes);
    return { ok: true, link };
  }

  // Consumes the token (single use) and creates a session. Returns the raw session token or null.
  function verify(token) {
    if (typeof token !== 'string' || token.length < 20 || token.length > 200) return null;
    return tx(db, () => {
      const th = sha256(token);
      const row = db.prepare('SELECT * FROM login_tokens WHERE token_hash = ?').get(th);
      if (!row || row.used_at || row.expires_at < now()) return null;
      db.prepare('UPDATE login_tokens SET used_at = ? WHERE token_hash = ?').run(now(), th);
      let user = db.prepare('SELECT id FROM users WHERE email_hash = ?').get(row.email_hash);
      if (!user) {
        const r = db.prepare('INSERT INTO users (email_hash, created_at) VALUES (?, ?)').run(row.email_hash, now());
        user = { id: Number(r.lastInsertRowid) };
      }
      const session = randomToken(32);
      db.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(sha256(session), user.id, now(), now() + cfg.sessionDays * DAY);
      return session;
    });
  }

  function userFor(sessionToken) {
    if (!sessionToken) return null;
    const row = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(sha256(sessionToken));
    if (!row || row.expires_at < now()) return null;
    return row.user_id;
  }

  function signOut(sessionToken) { if (sessionToken) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(sessionToken)); }

  function sweep() {
    db.prepare('DELETE FROM login_tokens WHERE expires_at < ? OR used_at IS NOT NULL').run(now() - DAY);
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now());
  }

  return { requestLink, verify, userFor, signOut, sweep };
}

module.exports = { createAuth };
