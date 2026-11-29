# Chunk F9: element editor view, jsdom test, not wired (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F8 gave the pure form model. F9 is the screen part: draw a form, report changes, show build results. It holds no form state and calls no F8 function: F10 owns the form, applies each reported edit with the F8 functions, then calls `setForm` again. Loaded text is untrusted: it reaches the page only as `textContent` or a control's `.value`.

## What to build (1 module, 1 test)
`src/element-form-view.js`, no clock, network, randomness or storage, DOM only through the vendored `makeDom` (`ccis-app-dom.js`, already vendored).
- `mountElementEditor({ document, root, onEdit })` returns `{ setForm(form), showResult(result), clear() }`. `clear()` empties the view.
- `setForm(form)` renders: one text input per `TEXT_NAMES` entry (a textarea for purpose, setting, population, rationale, basis); exclusions as a textarea; a field list, each field a `details` with inputs for key, label, a `select` for type (from `FIELD_TYPES`), min and max inputs, checkbox sets for `EPISTEMIC_STATES` and `SOURCE_CLASSES`, textareas for units and constraints (one per line, empty means absent), decimals, a `select` for time semantics (`TIME_SEMANTICS` plus none), buttons Move up, Move down, Remove. One Add field button and one Check and build button. Every control has a visible `label`; a field with kept members shows "Also holds members this form does not edit." (concepts are F11).
- Editing: ONE `change` and ONE `click` listener on `root`, added with `addEventListener`, no inline handlers, no `input` event (a re-render on every key would lose focus). Controls carry fixed attributes `data-edit`, `data-name` (only from the model's name lists) and `data-index` (a number the view wrote); the listener ignores any other target. It calls `onEdit` with `{ kind: 'text', name, value }`, `{ kind: 'field', index, name, value }` (value is the whole array for checkbox sets, textarea lines for list members with empty meaning `null` for units and constraints), `{ kind: 'exclusions', value: [lines] }`, `{ kind: 'add' }`, `{ kind: 'remove', index }`, `{ kind: 'move', index, delta }` or `{ kind: 'build' }`.
- `form.editable === false`: every control is `disabled` and one fixed sentence says "Only a draft can be edited."
- `showResult(result)`: success shows "Built a contextual element (id@version). It has not been checked against the CCIS layers yet." (the id and version as text); failure shows a `role="alert"` list of each error as its code, its sentence and its `where`, and marks the control it names with `aria-invalid="true"` (matched by a fixed attribute, never by a selector built from the value).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/element-form.js` lines 14 to 24 and 108 to 138 (names, error shape, edit functions); `src/catalogue-view.js` (the mount pattern); `vendor/ccis/ccis-sdk-element.js` lines 8 to 14 (the four lists).

## Files to change
New: `src/element-form-view.js`, `test/element-form-view.test.js`. Edit: `CHANGELOG.md`, tracker row. No CSS or `index.html` change (F10 adds styles and rebuilds). At most 1 `DECISIONS.md` row.

## Tests (at most 8 cases, jsdom)
1 mount and `setForm(newForm())` give the expected controls (counts per type, a label for each, one field `details`); 2 a text `change` calls `onEdit` with kind, name and value; 3 field edits: select, a checkbox toggle gives the whole new array, a units textarea gives lines, an empty one gives `null`; 4 Add, Remove, Move and Check and build report the right events and a stray element's event reports nothing; 5 `showResult` with two errors shows both and sets `aria-invalid` on the named controls; success shows the fixed sentence; 6 a non-editable form disables every control and shows the sentence; 7 hostile strings (markup, `__proto__`, bidi) in every form value and in an error appear as values or text only: no new element, attribute or class; 8 the source has no inline handler, `innerHTML`, `insertAdjacentHTML`, `document.write`, storage, clock, network or randomness.

## Tests to run
The new test, `test/element-form.test.js`, `test/catalogue-view.test.js`, then `node --test`. At most 3 breakage checks: write a label with `innerHTML` (case 7 or 8 fails); drop `disabled` for a non-editable form (case 6 fails); let a stray event report (case 4 fails). Restore each.

## Size guard
About 140 lines. If it passes about 150, STOP and split the field-list drawing into F9a (`src/element-form-view-fields.js`).

## Safety notes
CSP unchanged: no inline script or handler. No value is used in a selector or attribute name. Typed clinical wording is synthetic demo content (ED-2). No FHIR (ED-20).

## Context impact
F10 mounts this view, keeps the form in memory, opens an artefact from `currentCatalogue()`, saves a built element with `putArtefact` (drafts only) and rebuilds `index.html`. F30 and F31 sweep it again.
