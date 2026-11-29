# Chunk F18b: composition view, choices and results (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F18a drew the author's inputs. F18b draws what comes back from `composeAll` (F17a): the shared-concept report, one owner choice per second-owner concept, blockers, revisions, notes, and the group and pathway outcomes. Not wired (F19); `index.html` unchanged. Layout and reporting only: no clinical text is generated.

## What exists
`composeAll(c, sources)` (F17a, `src/composition.js`) returns `{ group, pathway, pathwayNote? }`. `group` is `{ ok:false, blockers, report }` or `{ ok:true, ready, group, bytes, revisions, notes }`, or a `C-001` refusal `{ ok:false, code, sentence }`. `pathway` is `null`, `{ ok:false, blockers }` or `{ ok:true, pathway, bytes, notes }`. A blocker is `{ status, concept, message }` (CCIS text, untrusted). `report.concepts` rows: `{ concept, owner: {element,key}|null, users: [{element,key}], unit, status }`; status `second-owner` has `owner: null` and every owning field in `users`. A revision is `{ element, key, action: 'make-user-of', owner }`. Choices live in `c.choices`: `{ [concept]: { element, key } }`. Pattern: `src/composition-view.js` (F18a): no state, no model calls, `textContent` and `.value` only, one change and one click listener, `data-edit` attributes.

## What to build (1 module, 1 test)
New `src/composition-results-view.js` (about 100 lines), `mountCompositionResults({ document, root, onEdit })`, returns `{ setResult, clear }`. `setResult({ result, choices })`:
- a table of `report.concepts` (taken from `group.report`, or when `group.ok` is true from `group.group.sharedConcepts`: concept, meaning, fields): concept, status, owner, users, unit as plain text; `possible-duplicate` rows carry the class `hint` and the sentence "A hint only: not shared until the authors agree."
- for each `second-owner` row, a select of its fields (`element.key`, from `users`) with the current choice selected, a Choose button and a Clear choice button; reports `{ kind: 'choose', concept, element, key }` and `{ kind: 'clear-choice', concept }`;
- blockers as a list `status: message` (class `error`), revisions as "element.key becomes a user of owner" lines, notes as plain lines;
- two outcome lines: Group ("Ready", "Not ready: owner revisions are open", "Blocked") and Pathway ("Built", "Blocked", or the `pathwayNote` sentence when null); the canonical bytes are not shown here.
Empty result: a short line, no error. Nothing is applied by the view.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition-view.js` (whole); `src/composition.js` lines 100 to 113; `test/composition-view.test.js` lines 1 to 25.

## Files to change
New: `src/composition-results-view.js`, `test/composition-results-view.test.js`. Edit: `CHANGELOG.md`, tracker rows. No dependency; no `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases, jsdom; fixtures hand-written in the test, not through CCIS)
1 an ok group draws its shared concepts and the "Ready" outcome; 2 a second-owner row draws a select of its fields and reports `choose` with element and key; the current choice is preselected; 3 Clear choice reports `clear-choice`; 4 blockers, revisions and notes appear as text lines, "Not ready" when `ready` is false; 5 a null pathway shows the `pathwayNote` sentence, a blocked one "Blocked", a built one "Built"; 6 a `possible-duplicate` row has the `hint` class and the sentence, and no select; 7 hostile strings in ids, messages and concept codes appear as text, no node created; setResult twice keeps one listener; 8 no inline handler, no `innerHTML`, no browser storage in the module source.

## Tests to run
The new test, `composition-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: `innerHTML` for a message (case 7); send the first field instead of the selected one (case 2); omit the `hint` class (case 6). Restore each.

## Size guard
Module about 100 lines. Past 130, STOP and split the blockers list into F18c.

## Safety notes
CCIS blocker messages and ids are untrusted (rule 9). Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F19 mounts F18a and F18b, applies events with the F17 setters (`chooseOwner`, `clearChoice`, `pickPathway`, `removePathway`, text setters), runs `composeAll`, and saves the group and pathway to the workspace.
