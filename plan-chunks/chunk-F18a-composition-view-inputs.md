# Chunk F18a: composition view, inputs (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F18 (composition view) is over the size guard: inputs, owner choices and results are three jobs. Split: F18a draws the author's inputs (texts, exclusions, which pathways are picked); F18b draws the owner choices and the compose results. Not wired (F19); `index.html` unchanged.

## What exists
`src/composition.js` (F17, F17a): `COMPOSITION_TEXT_NAMES` (id, name, version, publisherName, purpose, setting, population, rationale, origin, basis, pathwayId, pathwayName, pathwayVersion, scope, intendedUse), `newComposition()` giving `{ pathways, choices, text }` with `text.exclusions` and `text.pathwayExclusions` (lists of strings), `pathwaysFrom(sources)` rows `{ key, artefact }`, refusals C-001 to C-004. Pattern: `src/pathway-form-view.js` (F15a, 86 lines): no form state, no model calls, `textContent` and `.value` only, one change and one click listener, `data-edit` and `data-name` attributes, `showErrors`, `READ_ONLY`.

## What to build (1 module, 1 test)
New `src/composition-view.js` (about 90 lines), `mountCompositionInputs({ document, root, onEdit })`, returns `{ setComposition, showNote, clear }`.
`setComposition(c, { available })`: `c` is the composition, `available` the `pathwaysFrom` rows (key only is used). Draws:
- one labelled input per text name; `scope`, `intendedUse`, `purpose`, `rationale` as textareas; group fields and pathway fields in two `details` blocks ("Group", "Pathway");
- two exclusion textareas (one line per entry, empty lines dropped), for the group and for the pathway;
- picked pathways as a list with a Remove button each (key as plain text); an Add select of available keys not yet picked, with an Add button (nothing sent when none is left).
Reports (never applies): `{ kind: 'text', name, value }`, `{ kind: 'exclusions', value }`, `{ kind: 'pathway-exclusions', value }`, `{ kind: 'pick', key }`, `{ kind: 'unpick', key }`. `showNote(sentence)` shows one fixed sentence (a model refusal) as text.
Text edits are not redrawn by the caller; the view itself never rebuilds a control on its own change.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form-view.js` (whole); `src/composition.js` lines 14 to 30; `test/pathway-form-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/composition-view.js`, `test/composition-view.test.js`. Edit: `CHANGELOG.md`, tracker rows (F18 split, F19 Needs). No dependency. No `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases, jsdom)
1 draws one control per text name and both exclusion areas, values from the composition; 2 a text edit reports `{ kind: 'text', name, value }`; 3 exclusions report lists with empty lines dropped, for group and pathway separately; 4 Add reports a key and offers only unpicked keys; nothing sent when none is left; 5 Remove reports `unpick`; 6 `showNote` shows the sentence as text; 7 hostile strings in values, keys and the note appear as text, no node created; setComposition twice keeps one listener; 8 no inline handler, no `innerHTML`, no browser storage in the module source.

## Tests to run
The new test, `pathway-form-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: use `innerHTML` for a key (case 7); keep empty lines in exclusions (case 3); offer picked keys in Add (case 4). Restore each.

## Size guard
Module about 90 lines. If it passes 130, STOP and split the picker into F18c.

## Safety notes
Ids, keys and text are untrusted (rule 9). Nothing is stored, published or sent. No FHIR (ED-20).

## Context impact
F18b draws `choices` and the results from `compose` and `composeAll`; F19 mounts both, applies each event with the F17 setters and `composeAll`, and saves the group and pathway to the workspace.
