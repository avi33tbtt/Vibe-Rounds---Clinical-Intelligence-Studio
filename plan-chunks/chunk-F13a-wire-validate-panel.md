# Chunk F13a: wire the validate panel (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F12 (model) and F13 (view) exist but are not on the page. F13a adds a Check button after Build, shows the eight-layer result, and shows the F11a concept ownership report for the same check. Nothing is stored, no clock, no network.

## What exists
`validatePanel(built, { known })` (F12); `mountValidatePanel({ document, root })` with `show(result)` and `clear()` (F13); `elementsFrom({ catalogue, workspace })`, `ownershipReport`, `secondOwnerWarnings`, `renderOwnershipReport`, `renderWarnings` (F11a); `src/studio-app.js` keeps `form`, `built`, `workspace`, `current` (catalogue) and the `say` line; `field-concepts.js` is the pattern for a small mount module.

## What to build (1 module, small edits, 1 test)
`src/check-panel.js` (about 65 lines), `mountCheckPanel({ document, root, getBuilt, getKnown, say })` returning `{ clear }`:
- A "Check" button, then a result `div` (F13 view), then a `details` "Concept ownership" holding the warnings list and the ownership report.
- On click: no built element gives `say('Build the element first.')` and nothing else. Otherwise `known = getKnown()` without any element with the same `id` as the built one; run `validatePanel(built, { known })`; show it; show `secondOwnerWarnings(known, built)` and `ownershipReport([...known, built])`; then `say` one line: outcome, error and warning counts, and "Software checks only."
- `unresolvedOwners(built, known)` (exported, pure): for each field with `ownedBy` whose element id is not in `known`, one sentence: "Owner element <id> is not loaded, so its owner check was skipped." (ED-161). Listed above the report.
- A fixed muted line: "The concept package is not part of this check." (F11 keeps only a reduced package, so the CCIS "concept is in the package" check does not run here.)
- `clear()` empties the result, warnings and report to the F13 empty text.
Edits to `src/studio-app.js` (at most 12 lines): mount the module under the editor, `getBuilt: () => built`, `getKnown: () => elementsFrom({ catalogue: current, workspace })`; call `check.clear()` wherever `built` is set to `null` (edit, concept change, `show`). The build message "It has not been checked against the CCIS layers yet." stays. Save to workspace is not gated by Check. CSS only if needed (`.muted`, `.table-wrap` exist). Rebuild `index.html` with `npm run build`.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/studio-app.js`; `src/concept-report.js` lines 27 to 49; `test/wire-concepts.test.js` lines 1 to 60 (built-page jsdom pattern).

## Files to change
New: `src/check-panel.js`, `test/wire-check.test.js`. Edit: `src/studio-app.js`, `index.html` (generated), `CHANGELOG.md`, tracker rows. No dependency. At most 1 `DECISIONS.md` row.

## Tests (at most 8 cases; the built page in jsdom, no network or storage)
1 Check before Build says "Build the element first." and draws nothing; 2 build then Check: passed, eight layer rows, checksum shown; 3 a loaded catalogue element is `known`: an opened element whose kept `ownedBy` names a catalogue owner with another concept fails at layer 5, and passes with the right owner (adapt the setup to what the form keeps); 4 a second owner shows the warning and a flagged report row, and still compiles; 5 an owner not loaded shows the skipped sentence; 6 editing the form clears the panel; 7 hostile catalogue ids and labels appear only as text; 8 the page still makes no network or storage call and `index.html` is current (`build:check`).

## Tests to run
The new test, `wire-concepts`, `wire-editor`, `validate-panel`, `validate-panel-view`, `concept-report`, then `node --test` and `npm run build:check`. At most 3 breakage checks: leave the built element's own id in `known` (case 4 or 3); skip `clear()` on edit (case 6); skip the unresolved-owner list (case 5). Restore each.

## Size guard
Module about 65 lines; `studio-app.js` plus at most 12 lines. If either is exceeded, STOP and say what to split off (for example the ownership report into F13b).

## Safety notes
All result text goes through `textContent` (F13). Software checks are not clinical validation (rule 4, ED-2). Nothing is published or saved by Check. Synthetic only. No FHIR (ED-20).

## Context impact
F14 (pathway composer) will reuse `getKnown` and the same panel for pathways; F27 reuses the checksum.
