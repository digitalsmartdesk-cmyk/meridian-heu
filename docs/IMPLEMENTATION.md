# Implementation

How the handoff (`docs/HANDOFF_README.md`, `docs/BACKLOG.md`) was built, how to deploy it, and what still needs the owner.

## Architecture

- **Server:** Node.js 22, no web framework, `node:sqlite` for storage (one file). `src/server/build.js` wires the parts; `index.js` starts the server and runs housekeeping every two minutes.
- **Client:** one page (`public/index.html` + `public/js/app.js`) recreating the demo's screens. It renders only what the API returns: **no test content ships in the client.** Questions are fetched only for a test the person has paid for, and option implications never leave the server except woven into a reading.
- **Content:** `data/tests.json` is loaded and validated at start-up (`src/server/content.js`). The server refuses to start if the structure breaks the rules (5 × 20 × 4, quiet line on all but the last test).

## Backlog items, as built

| # | Item | Where |
|---|---|---|
| 1 | Content pipeline | `content.js`; `npm run validate:content` (includes the option-length check) |
| 2 | Weaving engine | `weave.js`: four paragraphs of five, implications verbatim and in order, a small owner-reviewable vocabulary of joining words and openers chosen deterministically from the answers; no word repeats in a reading and none is used before a sentence that already contains it. Samples for review: `docs/WEAVE_SAMPLES.md`. The "Demo weave" tag is gone. |
| 3 | Auth | `auth.js`: email magic link, 15-minute single-use token (only its hash is stored). The link opens a page with a **Continue** button that spends the token, so mail scanners that prefetch links cannot use it up. Session cookie: HttpOnly, SameSite=Lax, Secure on https. **The email address is never stored**: accounts are keyed by an HMAC of it. |
| 4 | Age gate | None (open item). |
| 5 | Entitlements and sequence | `service.js`. Every rule is server-side; tests beyond the next one answer 404 on every endpoint. A paid-but-unfinished test stays paid. |
| 6 | Payments | `payments/`. Provider interface with a test-mode mock and a Razorpay UPI QR adapter: single-use fixed-amount QR, unlock only on a signature-verified `qr_code.credited` webhook or on reconciliation that asks the API (on status polls and every two minutes). Idempotent; underpayments do not unlock; a second payment for an owned test is marked `duplicate` for refund; a live pending QR is reused. The QR image is proxied so the browser makes no third-party request. The payment screen states the billing descriptor before payment. |
| 7 | Retake | Exactly one, from 14 days after the first attempt; enforced in `service.submitAttempt`. Included in the original payment. |
| 8 | Comparison | Unchanged / Shifted only. |
| 9 | Reading storage | Only the answers are stored, encrypted with AES-256-GCM bound to the person and test; the reading text is regenerated. Delete is a hard delete (`secure_delete` on). **Unsaved readings are cleared after 24 hours** (see open items). |
| 10 | Delete everything | Removes the account, answers, readings, entitlements, sessions and pending sign-in tokens at once. Payment rows are kept for accounting with the link to the person removed. |
| 10b | Deleted readings | The test stays complete and the next stays unlocked; no retake or comparison. |
| 11 | Support | Icon on every app screen; static page; never gated. |
| 12 | Discretion | Title "Notebook" and grey favicon everywhere; `noindex` meta, `X-Robots-Tag`, `robots.txt` disallow-all; fonts self-hosted (no Google requests); no analytics or trackers; strict CSP (`default-src 'none'`), `Referrer-Policy: no-referrer`; error logs strip tokens; the sign-in email names no product; no other email is ever sent. |
| 13 | Compliance | Not done here: needs the owner's advisers. |
| 14 | Quality | `npm test` covers the unlock sequence, "nothing revealed ahead" on every API response and the home page, retake window, comparison, delete reading, delete everything, unsaved clearing, encryption at rest, auth expiry and single use, rate limits, CSRF, headers, and the payment webhook (signature, idempotency, amount, duplicate, reconciliation). `scripts/e2e.js` walks all five tests in a browser and checks every screen. |

Also: CSRF protection (state-changing calls need an app header and a same-origin `Origin`), per-IP and per-email rate limits on sign-in, in-progress answers kept only in the tab (`sessionStorage`) and sent once at the end, keyboard a–d / Enter, focus moved to each screen's heading, `prefers-reduced-motion` respected, account shows the date a retake opens, and a "Sign out on this device" link.

## Deploying

1. Node.js 22.13+ on the host, behind a TLS-terminating reverse proxy (set `TRUST_PROXY=1`). One instance: rate limits are in memory and the database is a local file.
2. `npm ci --omit=dev` (installs `nodemailer`), then set the variables in `.env.example`. `npm run keys` prints `DATA_KEY` and `EMAIL_PEPPER`. **Back up `DATA_KEY`**: without it saved readings cannot be read. Changing `EMAIL_PEPPER` signs everyone out of their accounts permanently.
3. In production the server refuses to start without the keys, an https `BASE_URL`, a real mail transport, a real payment provider and `BILLING_DESCRIPTOR`.
4. Razorpay: create a webhook to `https://<host>/api/webhooks/payments` for `qr_code.credited` with `RAZORPAY_WEBHOOK_SECRET`; enable UPI QR codes on the account; set a neutral statement descriptor on the merchant account and use the same text in `BILLING_DESCRIPTOR`.
5. `npm start`. Back up the database file (it holds only hashes, encrypted answers and payment records).
6. Keep server access logs off or minimal at the proxy: sign-in links carry a token in the query string (it is single-use and expires in 15 minutes).

## Needs the owner

Carried over from `docs/DECISIONS.md` (still open): Q5(c) label, age gate, Test 4 safeguard, payment provider and descriptor wording, final domain. New from this build:

1. **The intros reveal the arc.** Test 1 intro: "This first test …" and "It is the widest view of the five"; Test 4: "This is the most inward of the five."; Test 5: "This last test …". Intros are shown after purchase on the intro screen. Content was not edited; the owner should decide on wording.
2. **Unsaved readings.** Backlog 9 says keep only what the person chose to save. Built: an unsaved reading is cleared 24 hours after it is made (`UNSAVED_READING_HOURS`, 0 disables). Once cleared it behaves like a deleted reading: no retake, no comparison. The sheet says "Unsaved readings are cleared within a day."
3. **Payment records after delete-everything** are kept without any link to the person (amount, date, provider reference) for accounting and refunds. Confirm with advisers.
4. **Razorpay** is implemented as the reference provider; another gateway needs an adapter with the same four functions (`payments/razorpay.js`).
5. **Weave vocabulary** (`weave.js`, samples in `docs/WEAVE_SAMPLES.md`) needs owner review.
6. **Sign-in email wording** ("Your sign-in link") and sender name.
