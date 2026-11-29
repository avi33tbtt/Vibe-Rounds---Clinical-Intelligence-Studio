# Chunk F11: concept picker (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
A field can carry a `concept` (a binding in the `local` code system, ED-9) that says what it measures. F8 keeps `concept` untouched in `field.kept`, so the editor cannot set it. F11 adds a picker over the concepts of the `local` terminology package (CCIS `ecosystem.local-terms`, row C4). Concept keys are chosen from the list, never typed (rule 5, ED-12). Only the `concept` binding is set; `ownedBy` is F11a.

## Where the list comes from
A market cannot carry a `terminology-package` yet (C15a is LOCKED, `PUBLISHABLE_TYPES`), so the catalogue cannot supply it. F11 reads the package from its own file input (one JSON file, from `ccis/examples/ecosystem/` in CCIS), checks it with the vendored `validateArtefact`, and keeps it in memory. No storage, no network.

## What to build (1 module, 1 test; wiring is a new row)
`src/concept-picker.js`, model and view together (about 110 lines):
- `loadConceptPackage(text)`: size limit 1,000,000 characters; canonical parse; requires `manifest.type` `terminology-package`, code system `local`, `validateArtefact` with no error row. Returns `{ ok, pkg: { id, version, system: { id, version }, concepts: [{ key, display, category, deprecated }] } }` sorted by key, or `{ ok: false, sentence }` (fixed sentences only; file text is never echoed).
- `bindingFor(pkg, key)`: `{ codeSystem: { id: 'local', version }, code: key, mapping: { status: 'mapped' } }` (same shape as `element-form.test.js` line 36), or `null` for an unknown or deprecated key.
- `setConcept(form, index, key, pkg)` and `conceptOf(form, index)`: write or clear `kept.concept` on a frozen copy; refuse a non-draft form, a bad index, an unknown or deprecated key (fixed sentences). `key` of `''` clears it.
- `mountConceptPicker({ document, root, onState })`: a package file input, a `select` of `key: display` (text only, deprecated shown as "(deprecated)" and disabled), a status line; `setPackage`, `setSelected(key)` and an `onPick(key)` callback. Built with the vendored `makeDom`; `textContent` only.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/element-form.js` lines 40 to 70 (kept) and 108 to 125 (setters); `src/catalogue-view.js` lines 60 to 100 (file input pattern, `onState`); `vendor/ccis/ccis-sdk-element.js` lines 20 to 29.

## Files to change
New: `src/concept-picker.js`, `test/concept-picker.test.js`. Edit: `CHANGELOG.md`, tracker (F11 row, new row F11b). No dependency. At most 1 `DECISIONS.md` row (ED-158: package from its own file, not the market). `index.html` unchanged.

## Tests (at most 8 cases; jsdom for the view, a small synthetic package built in the test)
1 a good package loads and lists concepts sorted; 2 not a package, wrong code system, a validator error and oversize are refused with fixed sentences and no file text; 3 `bindingFor` shape, unknown and deprecated give `null`; 4 `setConcept` sets `kept.concept`, the form is a new frozen copy, the original unchanged; 5 clearing, bad index, non-draft form, unknown key all refused; 6 the result passes `elementFromForm` and the concept is in the built field; 7 the view lists concepts, disables deprecated, `onPick` fires, hostile display text stays text; 8 a form from `formFromElement` of an element with a concept shows it selected and a round trip keeps it.

## Tests to run
The new test, `element-form`, `element-form-view`, `catalogue-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: echo file text in a refusal (case 2); mutate the form in place (case 4); allow a deprecated key (case 3). Restore each.

## Size guard
One module at most about 120 lines, one test. If the view passes about 60 lines, STOP and split it into its own module.

## Safety notes
Package text is untrusted (rule 9): plain text, escaped, nothing followed. Display text carries no number, band or threshold by C4's own test; the picker adds none. All content synthetic until a clinician owner reviews it (ED-2). No FHIR (ED-20).

## Context impact
New row F11b wires the picker into the element editor (one picker per field, package input, rebuild). F11a then reads concepts across the workspace and catalogue for ownership; F12 validates `built`.
