# Product spec — Meridian

This spec is the owner's product rules. Where an older design showed all five tests with locks, this spec wins.

## What it is
A private self-reflection product about the person's relationship to their own future self: the road ahead, the picture they hold of it, what is deferred, the life not lived, who they are becoming. Introspective; no instruction and no advice. Where something tender is chosen (regret, a dream never said aloud), the implication is held gently, never deepened, never treats the person as a problem.

## Architecture
Five tests, each a separate purchase:
1. **The Road Ahead** — the gateway (₹99, complete on its own)
2. The Picture You Hold
3. The Someday List
4. The Life Not Lived (carries the "never-said-aloud" question, Q1)
5. Who You Are Becoming

Every test: **20 questions, 4 options each, 80 implications**. Flat **₹99** per test, no bundle, no subscription, no free tier. Internally "fully travelled" is ₹495; this figure is never shown to customers.

## Invisible framing (the most important rule)
- **Home page sells one product only: the gateway.** Depth tests are not listed, previewed, counted or hinted at. No "five", no "1 of 5", no arc, no map.
- **Unlock is strictly sequential.** Test N+1 is revealed and purchasable only after test N is complete. The customer is never shown more than the next door.
- **After each sheet, one quiet line** (tests 1–4, text in `data/tests.json`) points to the next test. No sell, no urgency, no preview, no follow-up email. Doing nothing means nothing follows. **Test 5 points nowhere.**
- **Account shows only sheets the person owns.** No locked placeholders, no "3 of 5", no progress indicators across tests.

## Retake and comparison
Every test is retakeable **exactly once** (two attempts in total), with a **mandatory 14-day gap measured from the first attempt of that test**. The second attempt produces a **comparison sheet** classifying each answer as **Unchanged / Shifted** only (no depth ranking, no "Deeper"). The retake is included in the original ₹99.

## Flow
Home (one product) → email magic-link → buy gateway (UPI) → intro → 20 questions → choice sheet + quiet line → (door to next test, ₹99) → … ; account: owned sheets, retake, comparison, delete everything; support from anywhere.

## Screens and rules
- **No age gate** (see DECISIONS: confirm with the owner).
- **Registration:** email only, magic link. No password, name, phone or social login.
- **Question screen:** one at a time, four options, quiet progress only, **selecting does not advance; Continue is required**; no timer, no urgency.
- **Choice sheet:** the person's selected implications **woven into a single reflected reading — never listed back as separate lines.** Observes only. Reads as complete. Save privately / delete.
- **Payment:** UPI QR; the screen states the billing descriptor is discreet and does not name the product.
- **Support:** one tap from every screen, warm and plain, no forms. India: **Tele-MANAS 14416** (free, 24/7), **AASRA 9820466726**. Never gated.

## Discretion requirements
Neutral tab title and favicon ("Notebook", plain grey square in the demo) · discreet billing descriptor stated before payment · no marketing email, no re-engagement, no notifications · immediate visible delete-everything · no sharing features, referral or social buttons.

## Voice rules (for all content and any generated text)
No scores, no advice, no diagnosis, **no comparison to others, no "many people"**, no micro-affirmations. The sheet speaks to one person only. Surface-neutrality of options: equal length, title case, plain words, parallel shape.

## Explicitly excluded
Scoring, percentages, type labels, gauges; comparison to other users; bundles/packages/cross-sell; social proof, testimonials, user counts; advice or "next steps" language; timers, streaks, gamification, urgency devices; any screen showing the shape of the full set of tests.
