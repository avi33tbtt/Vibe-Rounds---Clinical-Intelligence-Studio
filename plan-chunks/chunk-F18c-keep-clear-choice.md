# Chunk F18c: keep Clear choice visible (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Found in F19a case 6. In `src/composition-results-view.js` (F18b), when the group result is `ok` the rows come from `group.group.sharedConcepts`, which have no status. So a concept whose owner choice made the group ok shows no select and no Clear choice button, and the author cannot undo the choice. This row fixes that. Small edit; not on the page; `index.html` unchanged.

## What exists
`rowsOf(group)` and `setResult({ result, choices })` in `src/composition-results-view.js` (72 lines). `choices` is `{ [concept]: { element, key } }`. In the ok case rows are `{ concept, status: 'ok', owner, users, unit, shown }`. The click handler already reports `clear-choice` for any button with `data-edit="clear-choice"` and `data-concept`.

## What to build (1 module edit, 1 test)
Edit `src/composition-results-view.js` (about 8 lines more, up to 82):
- In the action cell, when `choices[r.concept]` exists and the row is not `second-owner` (the group is ok, so the choice was used or is stale), show the plain line `Chosen owner: element.key` and a Clear choice button (`mark(button('Clear choice', 'clear-choice', r.concept))`).
- A `second-owner` row behaves as before (select, Choose, Clear choice). A row without a choice is unchanged.
- A choice for a concept that is no longer a row (a stale choice) is listed under the table as `Choice for <concept> is not used.` with a Clear choice button, so no choice stays hidden. Concept codes are plain text.
No new event kind, no model change.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition-results-view.js` (whole); `test/composition-results-view.test.js` lines 1 to 20 (setup helper).

## Files to change
Edit: `src/composition-results-view.js`, `test/composition-results-view.test.js` (add cases 9 and 10 only, so the file has 10; the 8-case limit applies to new files), `CHANGELOG.md`, tracker. Add nothing to `DECISIONS.md`. Existing F18b cases stay as they are.

## Tests
9 an ok group with `choices` for a shared concept shows `Chosen owner: e.one.a` and a Clear choice button that reports `clear-choice`; the same group with no choice shows neither. 10 a choice for a concept that is not a row shows `Choice for <concept> is not used.` with a Clear choice button; a hostile concept code appears as text and creates no node.

## Tests to run
`composition-results-view`, `composition-mount`, then `node --test` and `npm run build:check`. At most 2 breakage checks: do not show the button for ok rows (case 9); skip the stale-choice line (case 10). Restore each.

## Size guard
Module up to 82 lines. Past 100, STOP and split the stale-choice list.

## Safety notes
Concept codes and ids are untrusted (rule 9): `textContent` only. Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F19b reuses the view unchanged; the mount (F19a) already recomposes after `clear-choice`.
