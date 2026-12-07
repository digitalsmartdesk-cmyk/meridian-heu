/* Meridian client. The server decides everything: what is visible, owned, payable, retakeable.
 * This file only renders what the API returns. It holds no test content of its own. */
(() => {
'use strict';

/* ---------- symbols and icons (abstract only) ---------- */
const GLYPH = {
  1: '<circle cx="32" cy="32" r="5" fill="currentColor" stroke="none"/><circle cx="32" cy="32" r="13" stroke-opacity=".75"/><circle cx="32" cy="32" r="22" stroke-opacity=".45"/>',
  2: '<path d="M6 48 q6.5 -6 13 0 t13 0 t13 0 t13 0" stroke-opacity=".45"/><path d="M6 34 q6.5 -12 13 0 t13 0 t13 0 t13 0" stroke-opacity=".75"/><path d="M6 20 q6.5 -18 13 0 t13 0 t13 0 t13 0"/>',
  3: '<circle cx="24" cy="32" r="16"/><circle cx="40" cy="32" r="16"/>',
  4: '<circle cx="32" cy="32" r="21" stroke-dasharray="104 28" transform="rotate(-50 32 32)"/><circle cx="32" cy="32" r="3.5" fill="currentColor" stroke="none"/>',
  5: '<path d="M18 38 a14 14 0 0 1 28 0"/><line x1="6" y1="38" x2="58" y2="38"/><line x1="20" y1="46" x2="44" y2="46" stroke-opacity=".6"/><line x1="27" y1="53" x2="37" y2="53" stroke-opacity=".35"/>',
};
const glyph = (n, s = 64) => `<svg class="g" width="${s}" height="${s}" viewBox="0 0 64 64" aria-hidden="true">${GLYPH[n] || GLYPH[1]}</svg>`;
const ICON = {
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r=".8"/><circle cx="3.5" cy="12" r=".8"/><circle cx="3.5" cy="18" r=".8"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/>',
  life: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.5"/><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  save: '<path d="M7 4h10v16l-5-4-5 4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
  nokey: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/><path d="M3 4l18 17"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
  phone: '<path d="M6 4h4l2 5-2.5 1.5a11 11 0 0 0 4 4L15 12l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 4 6a2 2 0 0 1 2-2z"/>',
  minus: '<circle cx="12" cy="12" r="9"/><path d="M8 12h8"/>',
  no: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/><path d="M3 3l18 18"/>',
  redo: '<path d="M4 12a8 8 0 0 1 14-5l2-2v6h-6l2.2-2.2A5.5 5.5 0 1 0 17.5 14"/>',
  nobell: '<path d="M6 17h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v5z"/><path d="M10 20a2 2 0 0 0 4 0"/><path d="M4 4l16 16"/>',
  nobars: '<path d="M7 20V12M12 20V5M17 20v-5"/><path d="M3 3l18 18"/>',
  notag: '<path d="M4 4h8l8 8-8 8-8-8z"/><path d="M3 3l18 18"/>',
  nochat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M3 3l18 18"/>',
  nocmp: '<path d="M4 8h14l-3-3M20 16H6l3 3"/><path d="M3 3l18 18"/>',
  cmp: '<path d="M4 8h14l-3-3M20 16H6l3 3"/>',
  out: '<path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const big = (n, s) => `<svg class="i" style="width:${s}px;height:${s}px;stroke-width:1.4" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const BOOT = JSON.parse(document.getElementById('boot').textContent || '{}');
const app = document.getElementById('app');

/* ---------- API ---------- */
class ApiError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
async function api(method, url, body) {
  const res = await fetch(url, {
    method, credentials: 'same-origin',
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-Requested-With': 'meridian' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error || 'error');
  return data;
}

/* ---------- routing ---------- */
let renderToken = 0, lastKey = '', pollTimer = null;
function go(path, { replace = false } = {}) {
  if (replace) history.replaceState({}, '', path); else history.pushState({}, '', path);
  route();
}
window.addEventListener('popstate', route);

const ROUTES = [
  [/^\/$/, () => home()],
  [/^\/signin$/, () => signin()],
  [/^\/auth\/verify$/, () => verify()],
  [/^\/reflections$/, () => reflections()],
  [/^\/account$/, () => account()],
  [/^\/support$/, () => support()],
  [/^\/pay\/(\d+)$/, n => pay(+n)],
  [/^\/intro\/(\d+)$/, n => intro(+n)],
  [/^\/test\/(\d+)$/, n => test(+n)],
  [/^\/reading\/(\d+)$/, n => reading(+n)],
  [/^\/compare\/(\d+)$/, n => compare(+n)],
];

async function route() {
  clearTimeout(pollTimer);
  const my = ++renderToken;
  const p = location.pathname;
  const r = ROUTES.find(([re]) => re.test(p));
  try {
    const html = r ? await r[1](...p.match(r[0]).slice(1)) : await home();
    if (my !== renderToken || html == null) return;
    paint(html, p);
  } catch (e) {
    if (my !== renderToken) return;
    if (e instanceof ApiError && e.status === 401) return go('/signin', { replace: true });
    if (e instanceof ApiError && e.status === 402) return go(`/pay/${p.split('/')[2]}`, { replace: true });
    if (e instanceof ApiError && e.status === 404) return go('/reflections', { replace: true });
    paint(problem(), p);
  }
}
function paint(html, key) {
  app.innerHTML = html;
  if (key !== lastKey) {
    const first = app.firstElementChild; if (first) first.classList.add('enter');
    lastKey = key; window.scrollTo(0, 0);
    const h = app.querySelector('h1, h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  }
}
const rerender = () => route();

/* ---------- shared pieces ---------- */
const wm = '<div class="wm"><img class="lm" src="/img/mark.webp" alt="">Meridian</div>';
const appnav = on => `<div class="apphdr">${wm}<nav class="nav" aria-label="Main">
<button data-go="/reflections" class="${on === 'list' ? 'on' : ''}" aria-label="Reflections">${ic('list')}<span>Reflections</span></button>
<button data-go="/account" class="${on === 'account' ? 'on' : ''}" aria-label="Account">${ic('shield')}<span>Account</span></button>
<button data-go="/support" aria-label="Support">${ic('life')}<span>Support</span></button></nav></div>`;
// Reading screens: only the mark and the support icon.
const ptop = `<div class="ptop">${wm}<button class="ico-btn" data-go="/support" aria-label="Support">${ic('life')}</button></div>`;
const backrow = to => `<div class="backrow"><button class="ico-btn" data-go="${to}" aria-label="Back">${ic('back')}</button></div>`;
const seg = (n, cur) => `<div class="seg" role="img" aria-label="Question ${cur + 1} of ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < cur ? 'f' : i === cur ? 'n' : ''}"></i>`).join('')}</div>`;
const problem = () => `<div class="screen">${backrow('/reflections')}<div class="center"><p class="serif" style="font-size:22px">Something did not load.</p><button class="btn" data-a="retry">Try again</button></div></div>`;
const fmtDate = ms => new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });

/* ---------- home: sells the gateway only ---------- */
function home() {
  const s = BOOT.sample || { question: { text: '', options: [] }, preview: '' };
  const opts = s.question.options.map(o => `<div class="o ${o.label === s.question.selected ? 's' : ''}"><b>${o.label.toUpperCase()}</b>${esc(o.text)}</div>`).join('');
  const bar = Array.from({ length: 20 }, (_, i) => `<i class="${i < 1 ? 'f' : i === 1 ? 'n' : ''}"></i>`).join('');
  const testbar = BOOT.testMode ? '<div class="demobar">Test mode · no real payments</div>' : '';
  return `<div class="screen">${testbar}
<header class="top"><div class="in">${wm}<nav class="tnav" aria-label="Page"><button class="lk" data-scroll="how">How it works</button><button class="lk" data-scroll="looks">What it looks at</button><button class="lk" data-scroll="privacy">Privacy</button><button class="btn sm" data-a="begin">Begin</button></nav></div></header>
<main>
<section class="hero"><div class="in"><div>
<img class="herologo" src="/img/full.webp" alt="Meridian. The self still ahead of you.">
<div class="eyebrow">Private · Plain questions · No scores</div>
<h1>Look, privately, at <span class="hl">the self still ahead of you</span>.</h1>
<p class="lead">Meridian is a short written reflection on your future self. You answer twenty simple multiple-choice questions, one at a time. It gives you back a single reading, in your own terms. No scores, no labels, no advice, and no one else involved.</p>
<div class="ctas"><button class="btn" data-a="begin">Begin · ₹99 ${ic('arrow')}</button><button class="btn line" data-scroll="how">See how it works</button></div>
<div class="trust"><span class="chip">${ic('shield')}Private</span><span class="chip">${ic('mail')}Email only</span><span class="chip">${ic('nobars')}No scores</span></div>
<div class="priceline">₹99 · one complete reflection</div></div>
<div class="pv" aria-label="Sample of the product"><div class="sheet"><div class="lab">${glyph(1, 18)}Your reflection</div><p>${esc(s.preview)}</p><div class="sv"><span class="chip">${ic('save')}Save privately</span><span class="chip">${ic('trash')}Delete</span></div></div>
<div class="qcard"><div class="seg">${bar}</div><div class="q">${esc(s.question.text)}</div>${opts}</div><span class="tag">Sample</span></div>
</div></section>

<section class="how" id="how"><div class="in"><div class="eyebrow">How it works</div><h2 class="sh">Three simple steps, all in private.</h2>
<div class="steps3">
<div class="st"><div class="n"><span>1</span>Answer</div><div class="mini"><div class="opt2"><i></i><div class="bar" style="width:70%"></div></div><div class="opt2 s"><i></i><div class="bar s" style="width:85%"></div></div><div class="opt2"><i></i><div class="bar" style="width:55%"></div></div></div><h3>Twenty short questions</h3><p>One at a time, four options each. Pick what sits closest to true, even when none is exact.</p></div>
<div class="st"><div class="n"><span>2</span>Read</div><div class="mini p"><div class="bar" style="width:100%"></div><div class="bar" style="width:92%"></div><div class="bar" style="width:98%"></div><div class="bar" style="width:60%"></div></div><h3>One woven reading</h3><p>Your choices, reflected back to you as flowing prose. Not a result, a mirror.</p></div>
<div class="st"><div class="n"><span>3</span>Keep or delete</div><div class="mini act"><span class="ico-btn">${ic('save')}</span><span class="ico-btn">${ic('trash')}</span><span class="ico-btn">${ic('redo')}</span></div><h3>You decide what stays</h3><p>Save it privately or delete it. Retake once after 14 days and see what has shifted.</p></div></div>
<div class="nots"><div class="not">${ic('nobars')}No scores</div><div class="not">${ic('notag')}No types or labels</div><div class="not">${ic('nochat')}No advice</div><div class="not">${ic('nocmp')}No comparison with others</div></div></div></section>

<section id="looks"><div class="in"><div class="eyebrow">What it looks at</div><h2 class="sh">The whole of your relationship with your future.</h2><p class="lead">It stands complete on its own. It looks at where you are heading, and never tells you where to go.</p>
<div class="looks"><div class="lk4"><div class="gl">${ic('arrow')}</div><h3>What you are moving toward</h3></div><div class="lk4"><div class="gl">${ic('eye')}</div><h3>How clearly you see it</h3></div><div class="lk4"><div class="gl">${ic('clock')}</div><h3>What you keep putting off</h3></div><div class="lk4"><div class="gl">${glyph(4, 30)}</div><h3>Who you are becoming</h3></div></div></div></section>

<section class="priv" id="privacy"><div class="in"><div class="eyebrow">Privacy</div><h2 class="sh">Discreet by design, not by policy.</h2><p class="lead">The less we hold, the less there is to expose.</p>
<div class="pg"><div class="pi">${ic('mail')}<h4>Only your email</h4><p>No name, no phone number, no password, no social login.</p></div>
<div class="pi">${ic('receipt')}<h4>Neutral billing</h4><p>Your bank statement never names this product.</p></div>
<div class="pi">${ic('trash')}<h4>Delete everything</h4><p>One tap removes your account and every reading, immediately.</p></div>
<div class="pi">${ic('nobell')}<h4>Nothing sent to you</h4><p>No marketing email, no nudges, no notifications, no sharing buttons.</p></div></div></div></section>

<section class="price"><div class="in"><div><div class="eyebrow">Pricing</div><div class="big">₹99</div><h2 class="sh" style="margin-top:14px">One reflection, complete on its own.</h2><p class="lead">Pay once, take it, keep what you choose. No bundle, no subscription.</p></div>
<div><div class="onetoken"><div class="tok f">₹99</div><span class="chip">${ic('receipt')}Pay by UPI</span><span class="chip">${ic('eyeoff')}Discreet billing</span></div><button class="btn" data-a="begin">Begin ${ic('arrow')}</button></div></div></section>
</main>
<footer class="ft"><div class="in"><div class="ftmain"><div class="ftbrand"><span class="ftmark"><img src="/img/mark.webp" alt=""></span><div><div class="ftname">Meridian</div><div class="fttag">The self still ahead of you</div></div></div>
<nav class="ftnav" aria-label="Footer"><button data-scroll="how">How it works</button><button data-scroll="looks">What it looks at</button><button data-scroll="privacy">Privacy</button></nav>
<button class="btn gold" data-a="begin">Begin · ₹99 ${ic('arrow')}</button></div>
<div class="ftrule"></div>
<div class="ftbase"><span>Private · Email only · No scores</span>${BOOT.testMode ? '<span>Test mode · no real payments</span>' : ''}</div></div></footer></div>`;
}

/* ---------- sign in (magic link) ---------- */
const signinState = { email: '', error: '', sent: false, devLink: '' };
async function signin() {
  const { signedIn } = await api('GET', '/api/session');
  if (signedIn) { go('/reflections', { replace: true }); return null; }
  const expired = new URLSearchParams(location.search).has('expired');
  const s = signinState;
  if (s.sent) {
    return `<div class="screen">${backrow('/')}<div class="center"><div class="card"><div style="color:var(--accent)">${big('mail', 52)}</div><h2>Check your email</h2>
<p class="notice">If the address is right, a sign-in link is on its way. It works once and expires soon.</p>
${s.devLink ? `<a class="btn line" href="${esc(s.devLink)}">Open sign-in link (development)</a>` : ''}
<button class="linkbtn" data-a="signin-again">Use a different email</button></div></div></div>`;
  }
  return `<div class="screen">${backrow('/')}<div class="center"><form class="card" data-form="signin" novalidate><div style="color:var(--accent)">${big('mail', 52)}</div><h2>Your email</h2>
<div class="chips center-c"><span class="chip">${ic('mail')}Email only</span><span class="chip">${ic('nokey')}No password</span><span class="chip">${ic('no')}Nothing else</span></div>
${expired ? '<p class="notice">That link has expired or was already used. Send a new one.</p>' : ''}
<input class="email" type="email" name="email" autocomplete="email" placeholder="you@example.com" aria-label="Email" value="${esc(s.email)}" required>
<div class="err" role="alert">${esc(s.error)}</div><button class="btn" type="submit">Continue ${ic('arrow')}</button></form></div></div>`;
}
async function submitSignin(form) {
  const email = form.email.value.trim();
  signinState.email = email;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { signinState.error = 'Please enter a valid email.'; return rerender(); }
  const btn = form.querySelector('button[type=submit]'); btn.disabled = true;
  try {
    const r = await api('POST', '/api/auth/request', { email });
    Object.assign(signinState, { sent: true, error: '', devLink: r.devLink || '' });
  } catch (e) {
    signinState.error = e.code === 'slow_down' ? 'Too many attempts. Please wait a few minutes.' : e.code === 'invalid_email' ? 'Please enter a valid email.' : 'That did not go through. Please try again.';
  }
  rerender();
}

// The link opens a page with one button, so mail scanners that prefetch links cannot use up the token.
function verify() {
  return `<div class="screen"><div class="center"><div class="card"><div style="color:var(--accent)">${big('shield', 52)}</div><h2>Sign in</h2>
<p class="notice">Continue to open your notebook on this device.</p><div class="err" role="alert"></div>
<button class="btn" data-a="verify">Continue ${ic('arrow')}</button></div></div></div>`;
}
async function doVerify(btn) {
  const token = new URLSearchParams(location.search).get('t') || '';
  btn.disabled = true;
  try {
    await api('POST', '/api/auth/verify', { token });
    Object.assign(signinState, { sent: false, email: '', devLink: '' });
    go('/reflections', { replace: true });
  } catch (e) {
    go('/signin?expired=1', { replace: true });
  }
}

/* ---------- reflections hub: owned + the single next ---------- */
async function reflections() {
  const { items } = await api('GET', '/api/reflections');
  const cards = items.map(t => {
    if (t.state === 'complete' || t.state === 'deleted') {
      return `<div class="rc done"><div class="gl">${ic('check')}</div><div class="bd"><h3>${esc(t.title)}</h3></div><div class="rt">${t.state === 'deleted' ? `<span class="chip">${ic('eyeoff')}Deleted</span>` : `<button class="rd" data-go="/reading/${t.num}">${ic('eye')}Read</button>`}</div></div>`;
    }
    const action = t.state === 'paid' ? `<button class="pay" data-go="/intro/${t.num}">Begin</button>` : `<button class="pay" data-go="/pay/${t.num}">₹${t.price}</button>`;
    return `<div class="rc open"><div class="gl">${glyph(t.num, 36)}</div><div class="bd"><h3>${esc(t.title)}</h3></div><div class="rt">${action}</div></div>`;
  }).join('');
  return `<div class="screen">${appnav('list')}<main class="wrap"><h1 class="lh">Your reflections</h1>${cards}</main></div>`;
}

/* ---------- payment ---------- */
async function pay(n) {
  const offer = await api('GET', `/api/tests/${n}/offer`);
  if (offer.complete) { go(`/reading/${n}`, { replace: true }); return null; }
  if (offer.paid) { go(`/intro/${n}`, { replace: true }); return null; }
  const p = await api('POST', `/api/tests/${n}/payments`);
  if (p.status === 'paid') { go(`/intro/${n}`, { replace: true }); return null; }
  schedulePoll(p.id, n);
  const descr = offer.billingDescriptor ? `<p class="descr">The charge appears on your statement as “${esc(offer.billingDescriptor)}”. It does not name this product.</p>` : '<p class="descr">The charge on your statement does not name this product.</p>';
  return `<div class="screen">${appnav('')}${backrow('/reflections')}<main class="center" style="padding-top:8px"><div style="color:var(--accent)">${glyph(offer.num, 56)}</div><h1 class="serif" style="font-size:22px;font-weight:500">${esc(offer.title)}</h1><div class="price1">₹${offer.price}</div>
<div class="qr">${p.testMode ? '<span class="tag2">TEST</span>' : ''}<img src="/api/payments/${esc(p.id)}/qr" alt="UPI QR code for ₹${offer.price}"></div>
<p class="paywait" role="status">${ic('clock')}Scan with any UPI app. This page moves on once the payment arrives.</p>
<div class="chips center-c"><span class="chip">${ic('minus')}This reflection only</span><span class="chip">${ic('receipt')}Discreet on statements</span></div>${descr}
${p.testMode ? `<button class="btn" data-a="test-paid" data-id="${esc(p.id)}" data-n="${n}">Mark as paid (test mode) ${ic('check')}</button>` : ''}</main></div>`;
}
function schedulePoll(id, n) {
  clearTimeout(pollTimer);
  pollTimer = setTimeout(async () => {
    if (location.pathname !== `/pay/${n}`) return;
    try {
      const s = await api('GET', `/api/payments/${id}`);
      if (s.status === 'paid' || s.status === 'duplicate') return go(`/intro/${n}`, { replace: true });
      if (s.status === 'expired' || s.status === 'failed') return rerender(); // a fresh QR is issued
    } catch (e) { /* keep waiting */ }
    schedulePoll(id, n);
  }, 3000);
}

/* ---------- intro ---------- */
async function intro(n) {
  const t = await api('GET', `/api/tests/${n}/content`);
  return `<div class="screen">${ptop}<main class="pwrap"><div class="bigglyph">${glyph(t.num, 96)}</div><h1 class="ptitle">${esc(t.title)}</h1>
<div class="chips center-c"><span class="chip">${ic('list')}${t.questions.length} questions</span><span class="chip">${ic('nobars')}No score</span></div>
<details class="about"><summary>${ic('info')}About this reflection</summary>${t.intro.map(p => `<p>${esc(p)}</p>`).join('')}</details><div class="go"><button class="btn" data-go="/test/${t.num}">Begin ${ic('arrow')}</button></div></main></div>`;
}

/* ---------- questions ---------- */
// In-progress answers stay in this tab only (sessionStorage) and are sent once, at the end.
const progressKey = n => `nb_progress_${n}`;
const loadProgress = n => { try { return JSON.parse(sessionStorage.getItem(progressKey(n))) || null; } catch { return null; } };
const saveProgress = (n, p) => sessionStorage.setItem(progressKey(n), JSON.stringify(p));
const clearProgress = n => sessionStorage.removeItem(progressKey(n));
let current = null; // { n, t, picks, selected }

async function test(n) {
  // A completed test can be re-entered only as the one retake.
  const r = await api('GET', `/api/tests/${n}/retake`);
  if (!r.firstAttempt && !r.canRetake) { go(`/reading/${n}`, { replace: true }); return null; }
  const t = (current && current.n === n) ? current.t : await api('GET', `/api/tests/${n}/content`);
  if (!current || current.n !== n) {
    const saved = loadProgress(n);
    current = { n, t, picks: saved && Array.isArray(saved.picks) ? saved.picks.slice(0, t.questions.length - 1) : [], selected: null };
  }
  return questionHtml();
}
function questionHtml() {
  const { t, picks, selected } = current, i = picks.length, q = t.questions[i], last = i + 1 >= t.questions.length;
  const opts = q.options.map(o => `<button class="opt ${selected === o.label ? 'sel' : ''}" data-a="opt" data-l="${o.label}" aria-pressed="${selected === o.label}"><span class="l">${o.label}</span>${esc(o.text)}</button>`).join('');
  return `<div class="screen">${ptop}<main class="pwrap">${seg(t.questions.length, i)}<h1 class="qtext" style="font-weight:400">${esc(q.text)}</h1><div class="opts" role="group" aria-label="Options">${opts}</div>
<div class="err" role="alert"></div><div class="go"><button class="btn" data-a="next" ${selected ? '' : 'disabled'}>${last ? 'See reflection' : 'Continue'} ${ic('arrow')}</button></div></main></div>`;
}
function select(label) {
  if (!current) return; current.selected = label; paint(questionHtml(), `q${current.n}-${current.picks.length}`);
  const b = app.querySelector(`[data-l="${label}"]`); if (b) b.focus({ preventScroll: true });
}
async function next(btn) {
  if (!current || !current.selected) return;
  const c = current;
  if (c.picks.length + 1 < c.t.questions.length) {
    c.picks.push(c.selected); c.selected = null; saveProgress(c.n, { picks: c.picks });
    return paint(questionHtml(), `q${c.n}-${c.picks.length}`);
  }
  btn.disabled = true;
  try {
    const r = await api('POST', `/api/tests/${c.n}/attempts`, { picks: c.picks.concat([c.selected]) });
    clearProgress(c.n); current = null;
    go(r.attempt === 2 ? `/compare/${c.n}` : `/reading/${c.n}`, { replace: true });
  } catch (e) {
    btn.disabled = false;
    const el = app.querySelector('.err'); if (el) el.textContent = 'That did not go through. Please try again.';
  }
}

/* ---------- choice sheet ---------- */
async function reading(n) {
  const r = await api('GET', `/api/tests/${n}/reading`);
  const door = r.door ? `<div class="door"><button class="btn" data-go="${r.door.paid ? `/intro/${r.door.num}` : `/pay/${r.door.num}`}">${esc(r.door.title)} · ₹${r.door.price} ${ic('arrow')}</button></div>` : '';
  return `<div class="screen">${ptop}<main class="pwrap"><div class="bigglyph">${glyph(r.num, 72)}</div><h1 class="ptitle">${esc(r.title)}</h1><div class="ripple">${glyph(1, 28)}</div>
<p class="lead2">${esc(r.lead)}</p>${r.paragraphs.map(p => `<p class="sheetp">${esc(p)}</p>`).join('')}
${r.quietLine ? `<p class="quiet">${esc(r.quietLine)}</p>${door}` : ''}
<div class="acts"><button class="btn line" data-a="save" data-n="${r.num}" ${r.saved ? 'disabled' : ''}>${ic(r.saved ? 'check' : 'save')}${r.saved ? 'Saved' : 'Save privately'}</button><button class="btn line" data-a="del-reading" data-n="${r.num}">${ic('trash')}Delete</button><button class="btn" data-go="/reflections">${ic('list')}Reflections</button></div>
${r.saved ? '' : '<p class="unsaved">Unsaved readings are cleared within a day.</p>'}</main></div>`;
}

/* ---------- comparison sheet ---------- */
async function compare(n) {
  const c = await api('GET', `/api/tests/${n}/compare`);
  const rows = c.shifts.map(s => `<div class="shift"><div class="qq">${esc(s.question)}</div><div class="tt"><em>Then</em><b>${esc(s.then)}</b></div><div class="tt"><em>Now</em><b>${esc(s.now)}</b></div></div>`).join('');
  return `<div class="screen">${ptop}<main class="pwrap"><div class="bigglyph">${glyph(c.num, 72)}</div><h1 class="ptitle">${esc(c.title)}</h1><p class="lead2">Two attempts, side by side.</p>
<div class="cmpwrap"><div class="cmpdots" role="img" aria-label="${c.unchanged} unchanged, ${c.shifted} shifted">${c.marks.map(m => `<i class="${m === 'shifted' ? 's' : ''}"></i>`).join('')}</div>
<div class="legend"><span><i></i><b>${c.unchanged}</b> Unchanged</span><span><i class="s"></i><b>${c.shifted}</b> Shifted</span></div></div>
${c.shifted ? `<details class="about"><summary>${ic('list')}What shifted</summary>${rows}</details>` : '<p class="quiet">Every answer stayed where it was.</p>'}
<div class="acts"><button class="btn line" data-go="/reading/${c.num}">${ic('eye')}Read the new reading</button><button class="btn" data-go="/reflections">${ic('list')}Reflections</button></div></main></div>`;
}

/* ---------- account: owned tests only ---------- */
let confirmDelete = false;
async function account() {
  const { items } = await api('GET', '/api/account');
  const tiles = items.map(t => {
    let st;
    if (t.deleted) st = `<span class="st2">${ic('eyeoff')}Deleted</span>`;
    else {
      const btns = [`<button class="rd" data-go="/reading/${t.num}">${ic('eye')}Read</button>`];
      if (t.canCompare) btns.push(`<button class="rd" data-go="/compare/${t.num}">${ic('cmp')}Compare</button>`);
      if (t.canRetake) btns.push(`<button class="rd" data-go="/test/${t.num}">${ic('redo')}Retake</button>`);
      st = `<div class="acts2">${btns.join('')}</div>`;
      if (t.retakeAt) st += `<span class="st2">${ic('clock')}Retake from ${esc(fmtDate(t.retakeAt))}</span>`;
    }
    return `<div class="tile done">${glyph(t.num, 52)}<h4>${esc(t.title)}</h4>${st}</div>`;
  }).join('');
  const body = tiles ? `<div class="grid">${tiles}</div>` : `<div class="empty">${glyph(1, 56)}<p>Nothing here yet.</p></div>`;
  const del = confirmDelete
    ? `<p class="notice" style="flex-basis:100%">This removes your account, every answer and every reading, now and permanently.</p><button class="btn warnfill" data-a="del-all-yes">${ic('trash')}Delete forever</button><button class="btn line" data-a="del-all-no">Cancel</button>`
    : `<button class="btn warn" data-a="del-all">${ic('trash')}Delete all data</button>`;
  return `<div class="screen">${appnav('account')}<main class="wrap"><h1 class="lh">Account</h1>${body}<div class="danger">${del}</div>
<div class="center" style="padding:0"><button class="linkbtn signout" data-a="signout">Sign out on this device</button></div></main></div>`;
}

/* ---------- support: reachable from every screen, never gated ---------- */
function support() {
  return `<div class="screen"><div class="backrow"><button class="ico-btn" data-a="back" aria-label="Back">${ic('back')}</button></div><main class="center" style="padding-top:8px"><div style="color:var(--accent)">${big('life', 60)}</div><h1 class="serif" style="font-size:26px;font-weight:400">You don't have to carry it alone.</h1>
<a class="sup" href="tel:14416">${ic('phone')}<div><b>Tele-MANAS</b><span class="n">14416</span><small>Free · 24/7</small></div></a><a class="sup" href="tel:9820466726">${ic('phone')}<div><b>AASRA</b><span class="n">9820466726</span></div></a></main></div>`;
}

/* ---------- events ---------- */
const ACTIONS = {
  begin: async () => { const { signedIn } = await api('GET', '/api/session').catch(() => ({})); go(signedIn ? '/reflections' : '/signin'); },
  retry: () => rerender(),
  back: () => (history.length > 1 ? history.back() : go('/')),
  'signin-again': () => { Object.assign(signinState, { sent: false, devLink: '' }); rerender(); },
  verify: el => doVerify(el),
  'test-paid': async el => { el.disabled = true; try { await api('POST', `/api/payments/${el.dataset.id}/test-confirm`); go(`/intro/${el.dataset.n}`, { replace: true }); } catch { el.disabled = false; } },
  opt: el => select(el.dataset.l),
  next: el => next(el),
  save: async el => { el.disabled = true; await api('POST', `/api/tests/${el.dataset.n}/save`).catch(() => {}); rerender(); },
  'del-reading': async el => { el.disabled = true; await api('DELETE', `/api/tests/${el.dataset.n}/reading`).catch(() => {}); go('/reflections', { replace: true }); },
  'del-all': () => { confirmDelete = true; rerender(); },
  'del-all-no': () => { confirmDelete = false; rerender(); },
  'del-all-yes': async el => {
    el.disabled = true;
    try { await api('DELETE', '/api/account'); } catch { el.disabled = false; return; }
    confirmDelete = false; current = null; sessionStorage.clear(); go('/', { replace: true });
  },
  signout: async () => { await api('POST', '/api/auth/signout').catch(() => {}); sessionStorage.clear(); current = null; go('/', { replace: true }); },
};
document.addEventListener('click', e => {
  const nav = e.target.closest('[data-go]');
  if (nav) { e.preventDefault(); if (nav.dataset.go !== '/account') confirmDelete = false; return go(nav.dataset.go); }
  const sc = e.target.closest('[data-scroll]');
  if (sc) { const t = document.getElementById(sc.dataset.scroll); if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); return; }
  const a = e.target.closest('[data-a]');
  if (a && ACTIONS[a.dataset.a]) { e.preventDefault(); ACTIONS[a.dataset.a](a); }
});
document.addEventListener('submit', e => { if (e.target.dataset.form === 'signin') { e.preventDefault(); submitSignin(e.target); } });
// Keys a-d select an option; Enter continues. Selecting never advances on its own.
document.addEventListener('keydown', e => {
  if (!/^\/test\/\d+$/.test(location.pathname) || !current || e.target.closest('input, textarea')) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k.length === 1 && 'abcd'.includes(k)) { e.preventDefault(); select(k); }
  else if (e.key === 'Enter' && current.selected && e.target.tagName !== 'BUTTON') { e.preventDefault(); const b = app.querySelector('[data-a=next]'); if (b) next(b); }
});

route();
})();
