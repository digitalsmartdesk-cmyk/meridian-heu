# Design — demo (`demo/index.html`)

Feeling: a well-made private notebook. Calm and restrained. Palette and logo follow the owner-supplied Meridian logo (`assets/meridian-logo.jpg`). The interface uses abstract symbols only; the one figurative image is the logo.

## Tokens (in `demo/src/style.css`), taken from the logo
`--bg` cream #FEF9F4 · `--bg2` band #F6EEE3 · `--card` #FFFCF9 · `--ink` blue-black #10202C · `--dim` #52616B · `--line` #E6DDD2 · **`--accent` deep navy #0B3350** (buttons, selected states; hover `--accent-hover` #072437; tint `--accent-soft` #DDE8EE) · `--hl` sun gold #F6D28F (highlighter) · `--night` #082234 for the privacy band and demo bar (`--on-night` #EAF1F5, `--dim-night` #B4C6D2) · **`--warn` terracotta #BB4D3B** for destructive actions and the DEMO tag. Wordmark colour #06283E. The privacy band's small headings and icons use gold #F0C46A.
Type: **Source Serif 4** (headings, questions, sheets) + **Work Sans** (interface). Radius 18–28px cards, pill buttons and chips. 1.8px line icons.

## Home (one long page, one product)
Demo bar → sticky top bar → **hero** (headline with highlighter, plain explanation, "Begin · ₹99", trust chips, a tilted real *Sample* of a question card over a lined reading) → **How it works** (Answer / Read / Keep, delete or retake; four dashed "No scores / types / advice / comparison" tiles) → **What it looks at** (four cards from the gateway's own intro: what you are moving toward, how clearly you see it, what you keep putting off, who you are becoming) → **Privacy** (dark band, four commitments) → **Pricing** (₹99, one reflection, complete on its own) → **Footer** (dark band with a gold top rule: the circular mark on a cream disc, wordmark and tagline, three anchor links, a gold "Begin · ₹99" button, and a small base line "Private · Email only · No scores" / "Demo version · no real payments"). There is no support band on the home page, by owner decision; the support icon and screen remain inside the app. **Nothing on this page mentions or implies further tests.**

## Logo
Owner-supplied artwork (`assets/meridian-logo.jpg`): a circular mark (walker on a hill, winding path, sun, guiding star), the serif wordmark "Meridian" and the tagline "The self still ahead of you". In the demo it is embedded with a transparent background: the full lock-up at the top of the home hero, and the circular mark with a text wordmark in the top bar and app header (`demo/src/logo.js`). The browser tab and favicon stay neutral ("Notebook", plain grey square); the logo is never used there.

## App screens
Register · **Reflections** (cards: tests the person owns, plus only the single next available one; no locks) · Payment · Intro (single symbol, chips, "About this reflection" disclosure with the full intro copy) · Question (quiet 20-segment bar, serif question, 2×2 option cards, Continue) · **Choice sheet** (symbol, title, italic lead line, four paragraphs, "Demo weave" tag, quiet line, a single door "Next title · ₹99", Save / Delete / Reflections) · **Comparison sheet** (20 marks: filled = Unchanged, open ring = Shifted; counts; "What shifted" disclosure with Then/Now) · **Account** (tiles for owned tests only: Read, "Retake after 14 days", demo-only "skip 14 days" link, Retake, Compare; delete-all with confirm) · Support (two large call cards).

## The five symbols (SVG, 64×64, stroke = currentColor)
1 concentric ripples · 2 three rising waves · 3 two overlapping circles · 4 open ring with a dot · 5 sun on a horizon. **A symbol appears only for a test the person owns or is about to buy.** Never show the set together, since that would reveal the arc. Keep them abstract; never add figures. (These were drawn for another product; the owner may want a Meridian-specific set, for example a horizon, a path, a star.)

## Motion and accessibility
Short fade-up on screen change; smooth anchor scroll on home; all disabled under `prefers-reduced-motion`. Visible focus rings; icon buttons carry `aria-label`; the progress bar has an `aria-label`; keys a–d select an option and Enter continues. Re-check contrast of `--dim` on `--bg2` and the dashed outlines before launch.
