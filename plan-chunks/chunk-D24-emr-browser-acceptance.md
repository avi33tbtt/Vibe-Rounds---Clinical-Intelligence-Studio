# Chunk D24: real-browser acceptance of the import, pathway and rule flow (tracker D24)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D16, D22 (both DONE). Next: D25 (docs). Rules: ED-6, ED-20 (native path, no FHIR), ED-103; Studio rules 6, 8, 12, 13; EMR `01-core.md`. Tests only: no product code changes.

## What to build
One test file `test/pathway-rules-browser.test.js` (at most 8 cases, expected 3 to 5 long ones), modelled on `test/longitudinal-browser.test.js` (129 lines: Chrome through `playwright-core`, `CHROME_PATH`, skipped without a browser unless `CI=true` or `SAFETY_REQUIRE_BROWSER=1`, page errors and console errors collected and asserted empty).

Fixtures are small synthetic stand-ins shaped like DM and CKD (two pathways whose elements share one concept, ED-12, plus a data-quality rule pack scoped to one of them). The real Phase C content lives in the CCIS repo and is not read here (the EMR has no copy; a cross-repo acceptance is E14 and G1). Copy the helpers `art`, `man`, `loc`, `el`, `pw`, `PACK` and the pathway and rule-pack fixture code from `test/rule-prompts-page.test.js` and `test/rule-pack-review.test.js`; do not import between test files.

Set-up goes through the real routes, each by the role that owns it (as `scripts/seed-packages.js`): stage the bundle, accept sets, submit, two informatician approvals, admin publish, accept and publish the pathways, accept the rule pack, pin it, approve the pin with a second informatician. Then the browser steps:
1. Sign in as a doctor; register a patient and open a case (UI or the page functions the other browser tests use); apply the DM and the CKD pathway.
2. Composed form (`GET /api/cases/:id/composed-form`, `modules/92-pathway-form.js`): both pathways' sections show, the shared concept appears once, with its owner shown.
3. Enter two values for the shared concept on two different days; open the Longitudinal tab; the trend selector offers the concept series (D16) and plots both points; an unknown value is not plotted as zero.
4. Rules panel (D22): Run data-quality rules; a prompt appears with rule id, pack version and the records read; dismiss it with a reason; run again; a new undismissed prompt appears.
5. Hostile strings: a patient name and a reason with markup render as text; no `pageerror` or console error at any step.
6. Native path check (ED-20): every `fetch` the page made during the run is recorded; assert no path contains `fhir`, `Questionnaire` or `Bundle`.

## Files to read at build (5 max)
`test/longitudinal-browser.test.js` (whole); `test/rule-prompts-page.test.js` lines 1 to 60; `modules/92-pathway-form.js` (grep for the ids and entry points the page uses); `emr-enhancer.html` (grep tab and form ids); `test/composed-form-route.test.js` lines 1 to 40 (a two-pathway fixture). Grep for the rest.

## Files to change
New: `test/pathway-rules-browser.test.js`. Edit: `EMR_TASK_TRACKER.md` mirror row `ECO-D24`; and the Notes cell of the EMR row `R8a` (still `LOCKED`) gains: "Include test/pathway-rules-browser.test.js (D24)". No status change. Studio tracker row D24.

## Verify
Run only this file with Chrome (`/usr/bin/google-chrome` is present here; set `CHROME_PATH` if needed) plus the safety files; name the 2 baseline failures. At most 3 breakage checks, for example: unescape the reason in `83-rule-prompts.js`, make the trend plot an unknown as zero, drop the concept owner from the composed form; restore each. If the browser cannot launch here, the row stays `IN PROGRESS` (never claim a pass not seen). A real product bug found is not fixed here: add a new row.

## Size guard
1 test file. STOP and split if it passes about 200 lines or needs a new helper module (then add a shared `test/browser-helpers.js` row first). The full suite is not run in this row (free-tier budget); say so in the notes.

## Safety notes
Synthetic content (ED-2). Nothing here enables a parameter (D23 is LOCKED), and no FHIR resource is read or written (ED-20).

## Decisions to add on build (at most 3, prefix ED-)
ED-129: D24 uses synthetic DM-like and CKD-like fixtures inside the EMR repo; acceptance with the real CCIS-authored content is E14 and G1.
