'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { startApp, DAY } = require('./helpers');
const content = require('../data/tests.json');

const titles = content.map(t => t.title);
const later = n => titles.slice(n); // titles of tests after test n (1-based)
function revealsNothingAfter(text, n) { for (const t of later(n)) assert.ok(!text.includes(t), `revealed "${t}"`); }

test('sequence, visibility and the "nothing revealed ahead" rule', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();

  // Home sells only the gateway.
  const home = await c.get('/');
  revealsNothingAfter(home.text, 1);
  assert.ok(!/five|1 of 5/i.test(home.text.replace(/<script id="boot"[\s\S]*?<\/script>/, '')));

  let r = await c.get('/api/reflections');
  assert.deepStrictEqual(r.json.items, [{ num: 1, title: titles[0], state: 'available', price: 99 }]);
  for (let n = 2; n <= 5; n++) {
    for (const p of ['offer', 'content', 'reading', 'compare', 'retake']) assert.strictEqual((await c.get(`/api/tests/${n}/${p}`)).status, 404, `${p} ${n}`);
    assert.strictEqual((await c.post(`/api/tests/${n}/payments`)).status, 404);
  }
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 402, 'questions need payment');
  assert.strictEqual((await c.post('/api/tests/1/attempts', { picks: Array(20).fill('a') })).status, 402);

  await c.buy(1);
  r = await c.get('/api/reflections');
  assert.deepStrictEqual(r.json.items.map(i => i.state), ['paid']);
  revealsNothingAfter(r.text, 1);
  revealsNothingAfter((await c.get('/api/tests/1/content')).text, 1);

  await c.post('/api/tests/1/attempts', { picks: Array(20).fill('b') });
  r = await c.get('/api/reflections');
  assert.deepStrictEqual(r.json.items.map(i => [i.num, i.state]), [[1, 'complete'], [2, 'available']]);
  revealsNothingAfter(r.text, 2);
  revealsNothingAfter((await c.get('/api/account')).text, 1);
  const sheet = await c.get('/api/tests/1/reading');
  assert.strictEqual(sheet.json.quietLine, content[0].quietLine);
  assert.deepStrictEqual(sheet.json.door, { num: 2, title: titles[1], price: 99, paid: false });
  revealsNothingAfter(sheet.text, 2);
  assert.strictEqual((await c.get('/api/tests/3/offer')).status, 404);

  for (let n = 2; n <= 5; n++) await c.complete(n);
  const last = await c.get('/api/tests/5/reading');
  assert.strictEqual(last.json.quietLine, null, 'test 5 shows no quiet line');
  assert.strictEqual(last.json.door, null, 'test 5 points nowhere');
  r = await c.get('/api/reflections');
  assert.strictEqual(r.json.items.length, 5);
  assert.ok(r.json.items.every(i => i.state === 'complete'));
});

test('a paid-but-unfinished test stays paid, and cannot be bought twice', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  await c.buy(1);
  assert.strictEqual((await c.post('/api/tests/1/payments')).json.error, 'already_paid');
  app.clock.t += 30 * DAY;
  assert.strictEqual((await c.get('/api/tests/1/content')).status, 200);
});

test('answers are validated server-side', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  await c.buy(1);
  for (const picks of [Array(19).fill('a'), Array(20).fill('e'), 'aaaa', null]) assert.strictEqual((await c.post('/api/tests/1/attempts', { picks })).status, 400);
});

test('retake: exactly once, 14 days after the first attempt, then comparison', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  const first = Array(20).fill('a'), second = first.map((x, i) => (i < 5 ? 'c' : 'a'));
  await c.complete(1, first);
  let s = (await c.get('/api/tests/1/retake')).json;
  assert.strictEqual(s.canRetake, false);
  assert.strictEqual(s.retakeAt, app.clock.t + 14 * DAY);
  assert.strictEqual((await c.post('/api/tests/1/attempts', { picks: second })).json.error, 'retake_not_available');

  app.clock.t += 14 * DAY - 1000;
  assert.strictEqual((await c.get('/api/tests/1/retake')).json.canRetake, false);
  assert.strictEqual((await c.get('/api/tests/1/compare')).status, 404);
  app.clock.t += 1000;
  assert.strictEqual((await c.get('/api/tests/1/retake')).json.canRetake, true);
  assert.strictEqual((await c.post('/api/tests/1/attempts', { picks: second })).json.attempt, 2);

  const cmp = (await c.get('/api/tests/1/compare')).json;
  assert.strictEqual(cmp.unchanged, 15); assert.strictEqual(cmp.shifted, 5);
  assert.deepStrictEqual(new Set(cmp.marks), new Set(['unchanged', 'shifted']), 'two classes only');
  assert.strictEqual(cmp.shifts.length, 5);
  assert.strictEqual(cmp.shifts[0].then, content[0].questions[0].options[0].text);

  app.clock.t += 10 * DAY;
  assert.strictEqual((await c.post('/api/tests/1/attempts', { picks: first })).status, 409, 'no third attempt');
  const acc = (await c.get('/api/account')).json.items[0];
  assert.strictEqual(acc.canCompare, true); assert.strictEqual(acc.canRetake, false);
});

test('deleting a reading keeps the test complete and the next test unlocked; no retake or compare', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  await c.complete(1);
  assert.strictEqual((await c.del('/api/tests/1/reading')).status, 200);
  assert.strictEqual((await c.get('/api/tests/1/reading')).status, 404);
  const items = (await c.get('/api/reflections')).json.items;
  assert.deepStrictEqual(items.map(i => [i.num, i.state]), [[1, 'deleted'], [2, 'available']]);
  app.clock.t += 20 * DAY;
  assert.strictEqual((await c.get('/api/tests/1/retake')).json.canRetake, false);
  const row = app.db.prepare('SELECT picks1, picks2 FROM records').get();
  assert.deepStrictEqual({ ...row }, { picks1: null, picks2: null }, 'answers hard-deleted');
});

test('unsaved readings are cleared after the retention window; saved ones stay', async t => {
  const app = await startApp({ UNSAVED_READING_HOURS: '24' }); t.after(app.close);
  const a = await app.client().signIn(), b = await app.client().signIn();
  await a.complete(1); await b.complete(1);
  await b.post('/api/tests/1/save');
  app.clock.t += 25 * 3600000;
  app.service.sweepUnsaved();
  assert.strictEqual((await a.get('/api/tests/1/reading')).status, 404);
  assert.strictEqual((await a.get('/api/reflections')).json.items[1].num, 2, 'sequence intact');
  assert.strictEqual((await b.get('/api/tests/1/reading')).status, 200);
});

test('answers are encrypted at rest', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn();
  await c.complete(1, Array(20).fill('d'));
  const row = app.db.prepare('SELECT picks1 FROM records').get();
  assert.ok(!row.picks1.includes('"d"'));
  assert.ok(row.picks1.length > 60);
});

test('delete everything removes account, answers, readings, sessions; payments lose their link', async t => {
  const app = await startApp(); t.after(app.close);
  const c = await app.client().signIn('gone@example.com');
  await c.complete(1); await c.buy(2);
  assert.strictEqual((await c.del('/api/account')).status, 200);
  for (const table of ['users', 'sessions', 'records', 'entitlements']) assert.strictEqual(app.db.prepare(`SELECT COUNT(*) n FROM ${table}`).get().n, 0, table);
  assert.strictEqual(app.db.prepare('SELECT COUNT(*) n FROM payments WHERE user_id IS NOT NULL').get().n, 0);
  assert.strictEqual((await c.get('/api/reflections')).status, 401);
  // Signing in again with the same email starts from nothing.
  const again = await app.client().signIn('gone@example.com');
  assert.deepStrictEqual((await again.get('/api/reflections')).json.items.map(i => i.state), ['available']);
});

test('one person cannot see or act on another person\'s data', async t => {
  const app = await startApp(); t.after(app.close);
  const a = await app.client().signIn(), b = await app.client().signIn();
  await a.complete(1);
  const p = await a.post('/api/tests/2/payments');
  assert.strictEqual((await b.get(`/api/payments/${p.json.id}`)).status, 404);
  assert.strictEqual((await b.post(`/api/payments/${p.json.id}/test-confirm`)).status, 404);
  assert.strictEqual((await b.get('/api/tests/1/reading')).status, 404);
  assert.strictEqual((await b.get('/api/tests/2/offer')).status, 404);
});
