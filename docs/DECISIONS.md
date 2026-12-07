# Decisions

## Resolved
| Decision | Outcome |
|---|---|
| Scope of demo | All five tests with the real 20 questions each (100 questions); home sells only the first test; sequential reveal. |
| Reading shown after a test | Rule-based templating: deterministic joins of the person's approved implication lines, no model-written text. The demo's four-paragraph join (tagged "Demo weave") is a first cut; production templates still need designing and owner review. |
| Retake comparison | Two classes only: same option = **Unchanged**, different option = **Shifted**. |
| Home support band | Removed from the home page (owner). The support icon and the support screen (Tele-MANAS, AASRA) stay inside the app. |
| In-test progress bar | Quiet 20-segment bar (position within one test only). |
| Deleted readings | The test stays complete and the next test stays unlocked; no retake or comparison for a deleted reading. |
| Hosting (interim) | `meridian-heu.quizykoo.online`, temporary; the owner will migrate later. Keep it out of search indexing and keep sender name, billing descriptor and analytics free of any link to the owner's other brands. |
| Logo and palette | Owner-supplied logo adopted (navy, gold, soft blue-grey on cream). The demo palette follows it. The logo's walker figure is the one figurative image; the interface itself uses abstract symbols only. Tab title and favicon stay neutral. |

## Proposed in this build, awaiting owner confirmation
These are wording changes made so the content speaks to one person only. They are applied in `data/tests.json` and the demo; revert any the owner rejects.
| Where | Was | Now |
|---|---|---|
| Test 1 intro | "Most people carry a picture of where they are going, even when they never say it aloud." | "You may carry a picture of where you are going, even if you have never said it aloud." |
| Test 2 intro | "There is usually one image of the future a person returns to. This test stays with yours …" | "There may be one image of the future that you return to. This test stays with it …" |
| Test 3 intro | "Everyone keeps a list of things they will get to eventually. This test looks at yours …" | "You may keep a list of things you will get to eventually. This test looks at that list …" |
| Test 1 Q5 option (c) implication | "You hold the gap as ordinary. A perfect fit was never coming." | "You hold the gap calmly. A perfect fit was never coming." |

## Still open
1. **Option label that compares:** Test 1 Q5 (c) is labelled "About What Anyone Has". The label is shown to the person, so it still compares even with the implication changed. Owner to decide: keep, or reword (for example "About What Fits a Life").
2. **Age gate:** none in this build, because the product is not adult-only. Confirm with the owner.
3. **Test 4 safeguard:** this is the most tender test (the unlived life, regret, a dream never said aloud). The persistent support link applies everywhere, but no mandatory interstitial is built. Owner to confirm that is enough.
4. **Option-length spread:** one question (Test 3, Q17) has options differing by 11 characters; all others are 10 or less. Accepted unless the owner objects; an automated length check is suggested for future content changes.
5. Payment provider and exact billing descriptor wording.
6. Final production domain and the migration from the interim host.
7. **Intros mention the set** ("the widest view of the five", "the most inward of the five", "This first test", "This last test"). Shown after purchase. Owner to decide whether to reword. (Found during the build; content unchanged.)
8. **Unsaved readings** are cleared after 24 hours in this build, which also ends the retake for that test. Confirm, or choose another rule. See `docs/IMPLEMENTATION.md`.
9. **Payment records after delete-everything** are kept without any link to the person. Confirm with advisers.

