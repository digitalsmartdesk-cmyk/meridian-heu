'use strict';
// Wires the parts together. Used by the server entry point and by the tests.
const db_ = require('./db');
const content = require('./content');
const { createService } = require('./service');
const { createAuth } = require('./auth');
const { createMailer } = require('./mailer');
const { createPayments, createProvider } = require('./payments');
const { createApp } = require('./app');

function build(cfg, overrides = {}) {
  const now = overrides.now || (() => Date.now());
  const log = overrides.log || console;
  const db = overrides.db || db_.open(cfg.dbPath);
  const catalog = overrides.catalog || content.load(cfg.contentPath);
  const mailer = overrides.mailer || createMailer(cfg, log);
  const provider = overrides.provider || createProvider(cfg);
  const service = createService({ db, cfg, catalog, now });
  const auth = createAuth({ db, cfg, mailer, now });
  const payments = createPayments({ db, cfg, service, provider, now, log });
  const handler = createApp({ cfg, catalog, service, auth, payments, now, log });
  async function jobs() { auth.sweep(); service.sweepUnsaved(); await payments.reconcileAll(); }
  return { handler, jobs, db, catalog, service, auth, payments, mailer, provider };
}

module.exports = { build };
