# Chunk F8: element editor model, form state to SDK `element()` and back (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F9 will draw an element form, F10 will wire it. This row is the pure part: what the form holds, how it becomes a contextual element through the vendored SDK, and how an element becomes a form again. Nothing is drawn or stored. The SDK is the only builder; the validator layers stay with F12.

## What to build (1 module, 1 test)
`src/element-form.js`, no clock, network, randomness or storage. All functions return new frozen values.
- Form shape (strings only, as inputs give them): `{ editable, text: { id, name, version, publisherName, purpose, setting, population, rationale, origin, basis }, exclusions: [string], fields: [{ key, label, type, min, max, epistemic: [..], sourceClasses: [..], units: [string], decimals, timeSemantics, constraints: [string], kept }], kept }`. `max` may be `'unbounded'`; `decimals` and `timeSemantics` are `''` when absent.
- `kept` holds every member the form does not edit, copied untouched so a round trip loses nothing: on the element `manifest` extras (`requires`, `references`, `validation`, `mandatoryExtensions`, standard, status, type), `modules`, `relationships`, `tests`, `x-` members; on a field `binding`, `concept`, `ownedBy`, `contexts`, `x-` members. Concept picking and owner choice are F11 and F11a, not here.
- `newForm()`: a blank draft (status `draft`, standard `0.2.0` as the vendored contract says, one empty field).
- `formFromElement(artefact)`: `{ ok: true, form }`, or `{ ok: false, code: 'E-001' }` when it is not a plain contextual element. `editable` is true only for status `draft` (the workspace replaces drafts only, ED-153).
- `elementFromForm(form)`: builds a spec (numbers parsed from strings, empty optional members left out, nothing invented) and calls the vendored `element()`. Returns `{ ok: true, artefact }` or `{ ok: false, errors: [{ code, where, sentence }] }`. `where` is `text.<name>` or `fields.<index>.<name>` mapped from the SDK error path; the sentence is the SDK's fixed sentence; a value is never quoted. A form with `editable: false` returns `E-002` and builds nothing.
- Pure edits: `setText(form, name, value)`, `setField(form, index, name, value)`, `addField(form)`, `removeField(form, index)` (never below one field), `moveField(form, index, delta)`. Unknown names or indexes return the form unchanged with `{ ok: false, code: 'E-003' }`.
- Error codes and sentences are a frozen list `ELEMENT_FORM_REFUSALS` (E-001 to E-003).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `vendor/ccis/ccis-sdk-element.js` (whole, 5 KB); `vendor/ccis/ccis-sdk.js` lines 158 to 170 (`manifest`); `src/workspace.js` lines 38 to 66 (`putArtefact`, drafts only).

## Files to change
New: `src/element-form.js`, `test/element-form.test.js`. Edit: `CHANGELOG.md`, tracker row. At most 1 `DECISIONS.md` row (the `kept` approach). No change to `index.html`: not wired.

## Tests (at most 8 cases)
1 `newForm()` with typed values builds an element equal to one made by calling `element()` directly; 2 a published fixture element (built with the SDK, with `binding`, `concept`, `ownedBy`, `contexts`, `modules`, `relationships` and an `x-` member) goes `formFromElement` then `elementFromForm` and comes back byte-identical in canonical JSON; 3 each field type's rules reach the user as an error with `where` (quantity without units, date without time semantics, code without binding, min above max stays the validator's and is not an error here); 4 numbers: `'3'` becomes 3, `'unbounded'` stays, `'x'` and `'1.5'` are errors at `fields.0.cardinality.min`; 5 a non-draft element is `editable: false` and `elementFromForm` returns `E-002`; 6 add, remove (never below one), move; unknown name or index gives `E-003` and the same form; 7 hostile strings (`__proto__`, `<img onerror>`, bidi controls) stay data: the artefact holds them as text and no error quotes them; 8 the source has no clock, network, randomness, storage or `innerHTML`.

## Tests to run
The new test, `test/workspace.test.js`, then `node --test`. At most 3 breakage checks: drop `kept` on the way back (case 2 fails); parse `max` with `Number()` for `'unbounded'` (case 4 fails); let a non-draft build (case 5 fails). Restore each.

## Size guard
About 140 lines. If it passes about 150, STOP and split the field-list edits into F8a (`src/element-form-fields.js`).

## Safety notes
Errors never quote a value (untrusted). The form is data only; F9 puts it on the page through `textContent` and `.value`. Clinical wording typed here is synthetic demo content until a named clinician owner reviews it (ED-2). No FHIR (ED-20).

## Context impact
F9 draws this form; F10 reads `currentCatalogue()` (F7), copies an artefact into the workspace and opens it here; F11 adds the concept picker over `kept.concept`.
