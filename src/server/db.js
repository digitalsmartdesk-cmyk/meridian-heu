'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const SCHEMA = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  email_hash TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS login_tokens (
  token_hash TEXT PRIMARY KEY,
  email_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  used_at INTEGER
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
-- One row per payment attempt. user_id is set to NULL (not deleted) on delete-everything so that
-- the provider reference and amount remain for accounting without any link to a person.
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  test_num INTEGER NOT NULL,
  provider TEXT NOT NULL,
  provider_ref TEXT,
  amount_paise INTEGER NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','paid','expired','failed','duplicate')),
  qr_image TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  paid_at INTEGER
);
CREATE INDEX IF NOT EXISTS payments_user ON payments(user_id, test_num);
CREATE UNIQUE INDEX IF NOT EXISTS payments_ref ON payments(provider, provider_ref);
-- Entitlement: a test is paid for. Survives an unfinished test.
CREATE TABLE IF NOT EXISTS entitlements (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_num INTEGER NOT NULL,
  payment_id TEXT NOT NULL,
  granted_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, test_num)
);
-- Completion and readings. picks are encrypted; the reading text is regenerated from them.
-- deleted = 1 keeps the test complete (sequence stays unlocked) with all answers removed.
CREATE TABLE IF NOT EXISTS records (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_num INTEGER NOT NULL,
  completed_at INTEGER NOT NULL,
  picks1 TEXT,
  retaken_at INTEGER,
  picks2 TEXT,
  saved INTEGER NOT NULL DEFAULT 0,
  deleted INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, test_num)
);
`;

function open(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA secure_delete = ON;'); // deleted content is overwritten, not left in free pages
  db.exec(SCHEMA);
  return db;
}

function tx(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; }
  catch (e) { db.exec('ROLLBACK'); throw e; }
}

module.exports = { open, tx };
