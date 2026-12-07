# Meridian

A private, pay-per-reflection web product about a person's relationship to their own future self. Five reflections at ₹99 each, bought one at a time and strictly in order; only the next one is ever shown. The product rules are in [`docs/PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md); the original handoff note is [`docs/HANDOFF_README.md`](docs/HANDOFF_README.md).

## The demo on GitHub Pages

`index.html` and `CNAME` at the top of the repo are the handoff demo (a copy of `reference/demo/index.html`), published as a static page by GitHub Pages. It runs entirely in the browser: any email is accepted, "Mark as paid" just advances, and a refresh resets everything. Rebuild it with `python3 reference/demo/build.py` and copy the result here. The real product below needs a Node server.

## Run it

Needs Node.js 22.13 or later. There are no runtime dependencies in development (`nodemailer` is only loaded when SMTP is configured).

```bash
npm start
```

Open http://localhost:3000. In development the app runs in **test mode**: the sign-in link is shown on screen (and printed to the console) instead of being emailed, and payments use a placeholder QR with a "Mark as paid (test mode)" button.

```bash
npm test
```

```bash
npm run validate:content
```

```bash
npm run weave:samples
```

Browser walk-through of the whole flow (with the server running in test mode; uses the preinstalled Playwright):

```bash
BASE=http://localhost:3000 node scripts/e2e.js
```

## Layout

| Path | What it is |
|---|---|
| `src/server/` | HTTP server, no framework: `app.js` (routes, headers, CSRF), `service.js` (all product rules), `auth.js` (magic link), `payments/` (provider interface, mock, Razorpay UPI QR), `weave.js` (reading engine), `content.js`, `db.js` (SQLite schema), `config.js` |
| `public/` | The client: `index.html`, `js/app.js`, `css/style.css`, self-hosted fonts, logo images |
| `data/tests.json` | The test content. Read verbatim; never edited by code |
| `test/` | Automated tests (`node --test`) |
| `scripts/` | Content validator, weave samples, key generator, browser walk-through |
| `reference/demo/` | The handoff prototype, kept as the visual and UX target |
| `docs/` | Spec, decisions, design, site map, backlog, and [`IMPLEMENTATION.md`](docs/IMPLEMENTATION.md) (architecture, deployment, what is open) |
