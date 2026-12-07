'use strict';
const http = require('node:http');
const { load } = require('./config');
const { build } = require('./build');

const cfg = load();
const { handler, jobs } = build(cfg);
const server = http.createServer(handler);
server.listen(cfg.port, cfg.host, () => {
  console.log(`Meridian on ${cfg.baseUrl} (listening ${cfg.host}:${cfg.port}; payments: ${cfg.payments.provider}; mail: ${cfg.mail.transport})`);
});
// Housekeeping: expire tokens/sessions, clear unsaved readings, reconcile pending payments.
const timer = setInterval(() => jobs().catch(e => console.error('[jobs]', e.message)), 2 * 60000);
jobs().catch(e => console.error('[jobs]', e.message));
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { clearInterval(timer); server.close(() => process.exit(0)); });
