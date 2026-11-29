# Chunk F24a: rule builder view, basics (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F24 (the whole rule builder view) is over the size guard: texts, scope, inputs, parameters, rules with a fixed expression, and tests with a coverage report would be about 250 lines (the pathway composer view was split the same way, F15). F24 becomes SPLIT: **F24a** basics (this row), **F24b** rules, **F24c** tests and coverage. F25 then needs F24c. Each part is a separate mount over the same form. Not wired (F26).

## What exists
`src/rule-form.js` (F23): `RULE_TEXT_NAMES`, `INPUT_NAMES`, `PARAMETER_NAMES`, edits `setText`, `addPathway`, `removePathway`, `addInput`, `setInput`, `removeInput`, `addParameter`, `setParameter`, `removeParameter`, errors `{ code, where, sentence }` with `where` as `text.<name>`, `scope.<i>`, `inputs.<i>`, `parameters.<i>`, `form`. Pattern to copy: `src/pathway-form-view.js` (F15a, 86 lines): `mountPathwayBasics({ document, root, onEdit })` returns `{ setForm, showErrors, clear }`; `data-edit`, `data-name`, `data-where` attributes; one `change` and one `click` listener; text only through `textContent` or `.value` (`vendor/ccis/ccis-app-dom.js`).

## What to build (1 module, 1 test)
New `src/rule-form-view.js` (about 110 lines), `mountRuleBasics({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`:
- `setForm(form, { available })`: seven text controls (`id`, `name`, `version`, `publisherName` as inputs; `sourceNote`, `origin`, `basis` as textareas); scope list (id, range, Remove) with an Add pathway select built from `available` (`[{ id, version }]`, ids already in scope left out); inputs, one row each with `id`, `concept`, `element` (inputs) and `read` (select: latest, all, count) and a Remove button, plus an Add input button; parameters, one row each with `id`, `label`, `suppliedBy`, `units` (one input, space separated), `kind` (select: interval, count) and Remove, plus an Add parameter button.
- No control exists for a parameter value, a default or an enabled state. A fixed line says: "A parameter is declared only. It is disabled by default." (rule 3). A fixed line says: "Data-quality rules only." (ED-6).
- Read-only form (`editable` false): controls disabled and "Only a draft can be edited." shown. A note "Also holds members this form does not edit." when `kept.root` has any member; a count line "Rules: n, tests: n (edited below)."
- `showErrors(errors)`: each sentence next to the control named by `where`; plain text only.
- Edits reported: `{ kind: 'text', name, value }`, `{ kind: 'add-pathway', id }`, `{ kind: 'remove-pathway', id }`, `{ kind: 'add-input' }`, `{ kind: 'input', index, name, value }`, `{ kind: 'remove-input', index }`, `{ kind: 'add-parameter' }`, `{ kind: 'parameter', index, name, value }` (units sent as a list of words), `{ kind: 'remove-parameter', index }`. The view applies nothing.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form-view.js` (all, 86 lines); `src/rule-form.js` lines 1 to 40; `test/pathway-form-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/rule-form-view.js`, `test/rule-form-view.test.js`. Edit: `CHANGELOG.md`, tracker rows (F24 SPLIT; add F24a, F24b, F24c; F25 needs F24c). `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-173: the F24 split).

## Tests (at most 8 cases, jsdom)
1 draws seven texts, scope, two inputs, one parameter and the Add pathway select without scoped ids; 2 text, input and parameter edits call `onEdit` with the right shape (units as a word list) and nothing else changes; 3 add and remove buttons report their kinds; 4 no control can set a parameter value, default or enabled state (no checkbox, no number input); 5 a non-editable form disables controls and shows the sentence; 6 hostile strings in every field are never parsed as markup (no `<img>` element; text equals the string); 7 `showErrors` marks `text.id`, `inputs.0`, `parameters.0` and `form`, and a second call clears the first; 8 `clear` empties the area; `setForm` twice leaves one set of controls.

## Tests to run
New test, `pathway-form-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a text with `innerHTML` (case 6); add a number input for parameters (case 4); skip the disabled state (case 5). Restore each.

## Size guard
Module about 110 lines. If it passes 140 lines, STOP and move parameters to F24d.

## Safety notes
Text is untrusted (rule 9). No threshold, number or enabled state can be entered (rule 3). No clinical wording beyond the two fixed lines. No FHIR (ED-20).

## Context impact
F24b draws the rules and F24c the tests and coverage over the same form; F25 tests a rule; F26 wires the three mounts.
