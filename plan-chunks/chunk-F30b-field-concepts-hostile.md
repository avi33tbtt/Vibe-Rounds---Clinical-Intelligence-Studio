# Chunk F30b: hostile cases for the modules the F30a audit leaves uncovered (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
The F30a sweep (`test/source-sweep.test.js`) ended with `UNCOVERED = ['field-concepts']`: no test that exercises `src/field-concepts.js` names a hostile string. Its text sinks are the field option labels (`Field n: <key>`, form field key) and the `say()` sentences that carry a concept key. The picker below it is already covered (`concept-picker` case 7). ED-185 records the audit. F30b closes the list; F31 then sweeps the file-fed views.

## What to build (1 test file, no module)
New `test/field-concepts.test.js`, at most 8 cases, jsdom, `mountFieldConcepts` called directly (not the built page). `wire-concepts.test.js` already has 8 cases, so it is not edited.
1. A form whose field key is `<img src=x onerror=alert(1)>`: the option label holds the text, and the document has no `img` and no element with `onerror` or `onclick`.
2. A hostile package concept key and display (give the picker a package object with `setPackage` through the file input path, as `concept-picker` case 7 does): pick it; `say` receives a sentence with the text only, and `onChange` is called only if `setConcept` accepts the key (read `setConcept` for the rule; assert what it really does).
3. A hostile file text in the package input: the note says the loaded package was not changed; no `img`.
4. `getForm` returns null: a pick says `NO_FORM` and calls neither `onChange` nor adds elements.
5. Field select follows the form: after `refresh`, an index past the last field falls back to 0.
6. Source check, scoped to this module: no `innerHTML`, no `createElement`, `makeDom` imported (the F30a sweep already covers every module; this one pins the file).
Fewer cases are fine if the module needs fewer.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/field-concepts.js` (40 lines); `src/concept-picker.js` lines 22 to 80; `test/concept-picker.test.js` lines 84 to 110 (the hostile case to copy). One `ls test`.

## Files to change
New: `test/field-concepts.test.js`. Edit `test/source-sweep.test.js`: in `TABLE`, map `field-concepts` to `['wire-concepts', 'field-concepts']` and set `UNCOVERED = []`. Edit `CHANGELOG.md`, tracker rows. If a real defect is found in `field-concepts.js` (markup reaches the DOM), STOP and add a row; do not fix it here. No dependency, no page change, `index.html` unchanged.

## Tests to run
New test, `source-sweep`, `wire-concepts`, `concept-picker`, then `node --test` and `npm run build:check`. At most 3 breakage checks: make an option label use `innerHTML` (case 1); drop the `NO_FORM` guard (case 4); revert the sweep table edit (sweep case 5 must fail).

## Size guard
One test file, about 90 lines; one small edit to the sweep test.

## Safety notes
Synthetic strings only. A hostile string is shown as text, never as markup, and never changes a form unless `setConcept` accepts it. No FHIR (ED-20).

## Context impact
After F30b the audit list is empty. F31 covers the file-fed views (catalogue, workspace load).
