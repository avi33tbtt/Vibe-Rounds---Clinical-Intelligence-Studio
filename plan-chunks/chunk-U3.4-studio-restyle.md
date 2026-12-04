# Chunk U3.4: Studio restyle (split into 13 small rows, a1 to e2)

Prototype. Synthetic data only. Not for clinical use. Docs only: this file changes no code. Repo for every sub-row: **Studio only** (clone nothing else).

## Why the row was split
The old U3.4 was five "M" rows, each a whole screen (view, model, tests, rebuild). Each screen is now 2 or 3 rows of one job. Pattern per screen: **a pure model row first (no screen, no build), then one view row (one rebuild)**. Sizes read at the Studio head of 2026-12-05 (lines): catalogue-view 115, element-form-view 134, pathway-sections-view 102, pathway-contexts-view 108, concept-report 80, rule-form-rules-view 106, rule-tester-view 76, publish-view 88, publish-mount 50.

## Rows (one per session; do them in order within a screen; screens are independent)

**Catalogue**
- **a1 (S)** New `src/catalogue-badges.js` (at most 40 lines, pure): status (`draft`, `published`, `deprecated`, unknown) to `{ word, icon, cls }` (icon + word, never colour alone); item type to a plain label (from `glossary.json` plain names). Test: every status has an icon and a word; unknown is shown as stored (cut at 40 chars); hostile text stays text. No screen, no build.
- **a2 (S)** `src/catalogue-view.js`: Status column shows the badge; the type heading shows the plain label with the id small after it. Update only tests that quote the old cells. `npm run build`. (The catalogue has no raw dropdowns, so the row text about dropdowns does not apply.)

**Element editor**
- **b1 (S)** New `src/field-help.js` (pure): form field name to a glossary term and one help sentence, using `lookup` from `src/glossary.js`. Test: every listed field resolves; unknown field gives nothing. No screen.
- **b2 (S)** `src/element-form-view.js`: group the fields under `fieldset` + `legend` headings (what it is called / what it records / clinical item). Ids, `data-edit` values and tab order unchanged. Update tests that count nodes. `npm run build`.
- **b3 (S)** Same view: a closed "What is this?" `details` under each heading, from b1 (no popover; that is U4.8). Hostile test. `npm run build`.

**Pathway composer and ownership**
- **c1 (S)** `src/pathway-sections-view.js`: ordered, numbered section list; Move up / Move down stay buttons (no drag). Class and markup only; `data-edit` unchanged. `npm run build`.
- **c2 (S)** `src/pathway-contexts-view.js`: same treatment (numbered list, button group). `npm run build`.
- **c3 (S)** `src/concept-report.js` view side and `src/composition-results-view.js`: the "Who defines this question" table with badges (defines / uses) and label first. Model and tests for owners unchanged. `npm run build`.

**Rule builder and tester**
- **d1 (S)** New `src/rule-sentence.js` (pure, at most 60 lines): a rule object to one plain sentence ("If creatinine is missing, show 'Needs data'."). Only the rule kinds the form offers (missing, conflicting); no thresholds, no advice; an unknown kind gives a general sentence. Test: one case per kind, hostile text stays text, no number the rule does not hold. No screen.
- **d2 (S)** `src/rule-form-rules-view.js`: show the sentence above each rule's form. `npm run build`.
- **d3 (S)** `src/rule-tester-view.js`: tester results as a readable list with status badge (reuse a1), not raw rows. `npm run build`.

**Publish**
- **e1 (S)** New `src/publish-steps.js` (pure): from the publish state (checked? built? has files?) to three steps (Check, Build, Download) with state and one next-step sentence. Test: every state; hostile text. No screen.
- **e2 (S)** `src/publish-view.js` and `src/publish-mount.js`: show the 3-step strip and the next-step sentence from e1; buttons and download names unchanged. `npm run build`. Tick U3.4.

## Per-session rules (keep it cheap)
Clone **only** Studio. Read only the files the row names. Run only the new test, the tests the row names, `npm run build` (view rows) and `npm run build:check`. Do **not** run the full suite or any Chrome test. Screenshots are U3.10, not here. One zip (`studio-changes.zip`) with `CHANGES.txt`. Tick the row in `INTEGRATION_UX_PLAN.md` and add one Progress log line. Tick U3.4 only when e2 is done.

## Size guard
New files at most 90 lines. If a row would pass that, stop and split again. No new dependency. No browser storage. Banner untouched. Ids, `data-edit` values and file bytes never change. Wording stays `draft-unreviewed` (U2.2, U2.6).
