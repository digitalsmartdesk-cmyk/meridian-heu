'use strict';
// Sends only the sign-in link. Never marketing, never notifications. The message names no product.

function body(link, minutes) {
  const text = `Here is your sign-in link. It works once and expires in ${minutes} minutes.\n\n${link}\n\nIf you did not ask for this, you can ignore this message.`;
  return { subject: 'Your sign-in link', text };
}

function createMailer(cfg, log = console) {
  const { transport, from, smtpUrl } = cfg.mail;
  if (transport === 'console') {
    return { sent: [], async sendLoginLink(to, link, minutes) { this.sent.push({ to, link }); if (!cfg.quiet) log.log(`[mail:console] sign-in link: ${link}`); void body(link, minutes); } };
  }
  if (transport === 'memory') {
    return { sent: [], async sendLoginLink(to, link) { this.sent.push({ to, link }); } };
  }
  if (transport === 'smtp') {
    let nodemailer;
    try { nodemailer = require('nodemailer'); } catch { throw new Error('MAIL_TRANSPORT=smtp needs the nodemailer package (npm install)'); }
    if (!smtpUrl) throw new Error('MAIL_TRANSPORT=smtp needs SMTP_URL');
    const t = nodemailer.createTransport(smtpUrl);
    return { async sendLoginLink(to, link, minutes) { const b = body(link, minutes); await t.sendMail({ from, to, subject: b.subject, text: b.text }); } };
  }
  throw new Error(`Unknown MAIL_TRANSPORT: ${transport}`);
}

module.exports = { createMailer };
