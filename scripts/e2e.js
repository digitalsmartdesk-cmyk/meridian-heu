'use strict';
/*
 * Browser walk-through of the whole flow against a running server in test mode (mock payments,
 * DEV_SHOW_LINK on). Checks the "nothing revealed ahead" rule on every screen it visits.
 *   BASE=http://localhost:3000 SHOTS=/tmp/shots node scripts/e2e.js
 */
const { chromium } = require('playwright');
const content = require('../data/tests.json');
const BASE = process.env.BASE || 'http://localhost:3000';
const SHOTS = process.env.SHOTS || '';

const titles = content.map(t => t.title);
// Strings that must not appear before the matching test is unlocked.
function assertHidden(html, unlockedUpTo, where) {
  for (let i = unlockedUpTo; i < titles.length; i++) {
    if (html.includes(titles[i])) throw new Error(`${where}: reveals "${titles[i]}" before it is unlocked`);
  }
  for (const bad of [/\b\d\s*of\s*5\b/i, /\bfive tests\b/i]) if (bad.test(html)) throw new Error(`${where}: reveals the arc (${bad})`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const shot = async name => { if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
  const body = () => page.content();

  await page.goto(BASE + '/');
  await page.waitForSelector('.hero');
  assertHidden(await body(), 1, 'home'); await shot('01-home');

  await page.click('.hero [data-a=begin]');
  await page.waitForSelector('input.email');
  await page.fill('input.email', `e2e-${Date.now()}@example.com`);
  await page.click('button[type=submit]');
  await page.waitForSelector('text=Check your email'); await shot('02-signin-sent');
  const link = await page.getAttribute('a.btn.line', 'href');
  await page.goto(link);
  await page.click('[data-a=verify]');
  await page.waitForSelector('text=Your reflections');
  assertHidden(await body(), 1, 'reflections'); await shot('03-reflections');

  for (let n = 1; n <= titles.length; n++) {
    if (n === 1) await page.click('.rc.open .pay'); // later tests are entered through the door
    await page.waitForSelector('.qr img'); assertHidden(await body(), n, `payment ${n}`); if (n === 1) await shot('04-payment');
    await page.click('[data-a=test-paid]');
    await page.waitForSelector('details.about'); assertHidden(await body(), n, `intro ${n}`); if (n === 1) await shot('05-intro');
    await page.click('.go .btn');
    for (let q = 0; q < 20; q++) {
      await page.waitForSelector(`.seg[aria-label="Question ${q + 1} of 20"]`);
      if (await page.isEnabled('[data-a=next]')) throw new Error('Continue enabled before selecting');
      await page.keyboard.press('abcd'[(q + n) % 4]);
      if (!(await page.isVisible(`.seg[aria-label="Question ${q + 1} of 20"]`))) throw new Error('selection auto-advanced');
      if (n === 1 && q === 1) await shot('06-question');
      await page.click('[data-a=next]');
    }
    await page.waitForSelector('.sheetp');
    assertHidden(await body(), Math.min(n + 1, titles.length), `sheet ${n}`);
    const quiet = await page.$('.quiet'), door = await page.$('.door');
    if (n < titles.length && (!quiet || !door)) throw new Error(`sheet ${n}: missing quiet line or door`);
    if (n === titles.length && (quiet || door)) throw new Error('last sheet must point nowhere');
    if (n === 1) { await page.click('[data-a=save]'); await page.waitForSelector('text=Saved'); await shot('07-sheet'); }
    if (n < titles.length) await page.click('.door .btn');
  }
  await page.click('[data-go="/account"]').catch(() => {});
  await page.goto(BASE + '/account');
  await page.waitForSelector('.tile'); await shot('08-account');
  await page.goto(BASE + '/support'); await page.waitForSelector('.sup'); await shot('09-support');

  await page.goto(BASE + '/account');
  await page.click('[data-a=del-all]'); await page.click('[data-a=del-all-yes]');
  await page.waitForSelector('.hero');
  const r = await page.evaluate(() => fetch('/api/session').then(r => r.json()).then(j => (j.signedIn ? 200 : 401)));
  if (r !== 401) throw new Error('still signed in after delete-all');

  for (const w of [{ width: 390, height: 844 }]) {
    await page.setViewportSize(w); await page.goto(BASE + '/'); await page.waitForSelector('.hero'); await shot('10-home-mobile');
  }
  await browser.close();
  if (errors.length) throw new Error('browser errors:\n' + errors.join('\n'));
  console.log('e2e: ok');
})().catch(e => { console.error(e); process.exit(1); });
