# Chunk F24c: rule builder view, tests and coverage (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Third and last part of the F24 split (F24a basics, F24b rules, both DONE). F24c draws the synthetic tests of the rule pack and the coverage report, as a separate mount beside the other two over the same form. Not wired (F26).

## What exists
`src/rule-form-tests.js` (F23b): `TEST_EXPECTS` (`fires`, `does-not-fire`, `not-evaluated`), `TEST_EDIT_NAMES` (`id`, `rule`, `fixture`, `expect`), `MAX_TESTS` 60, `addTest(form, ruleId)`, `setTest(form, i, name, value)`, `setTestEnables(form, i, parameterIds)` (each enabled parameter is test-only), `removeTest(form, i)`, `testCoverage(form)` returning `[{ rule, missing: [..] }]` (missing cases in the order fires, does-not-fire, not-evaluated, `not-evaluated-parameter-disabled`). Errors `{ code, where, sentence }` with `where` as `tests.<i>`. Pattern to copy: `src/rule-form-rules-view.js` (F24b, 105 lines): `mountRuleList({ document, root, onEdit })` returns `{ setForm, showErrors, clear }`; `data-edit`, `data-index`, `data-where`; one `change` and one `click` listener; text only through `textContent` or `.value`; `READ_ONLY` from `rule-form-view.js`.

## What to build (1 module, 1 test)
New `src/rule-form-tests-view.js` (about 100 lines), `mountRuleTests({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`:
- `setForm(form, { coverage = [] } = {})`: one row per test with `id` (input), `rule` (select of the pack's rule ids, the current value kept even if no longer listed), `fixture` (input, a name only), `expect` (select of `TEST_EXPECTS`), one checkbox per declared parameter labelled with its id ("Enabled for this test only"), a Remove button. An Add test button with a rule select; hidden at 60 tests; disabled with "Add a rule first." when the pack has no rules.
- Coverage block from `coverage` (the caller passes `testCoverage(form)`): per rule one line, "Covered." or "Missing: " plus the words. Fixed line: "Coverage is a report. It never adds a test." Fixed line: "A fixture is a name only. It holds no patient data." (rule 1).
- Parameter checkboxes are the only checkboxes; they enable a parameter for that test only, never in the pack (rule 3). No number or value input anywhere.
- Read-only form (`editable` false): controls disabled, `READ_ONLY` shown.
- `showErrors(errors)`: sentence next to the row named by `where`; plain text.
- Edits reported: `{ kind: 'add-test', rule }`, `{ kind: 'test', index, name, value }`, `{ kind: 'test-enables', index, parameters }` (list of checked ids), `{ kind: 'remove-test', index }`. The view applies nothing and computes no coverage.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/rule-form-rules-view.js` (all, 105 lines); `src/rule-form-tests.js` lines 1 to 20; `test/rule-form-rules-view.test.js` lines 1 to 35 (jsdom setup and SPEC).

## Files to change
New: `src/rule-form-tests-view.js`, `test/rule-form-tests-view.test.js`. Edit: `CHANGELOG.md`, tracker row F24c. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-175).

## Tests (at most 8 cases, jsdom)
1 draws two tests with rule and expect selects, parameter checkboxes (one per declared parameter) and the coverage lines; 2 id, rule, fixture and expect edits report the right shape; 3 ticking a parameter reports `test-enables` with the full checked list; 4 add and remove report their kinds; Add test is hidden at 60 and disabled with no rules; 5 coverage shows "Covered." and "Missing:" words exactly as given, and no control changes coverage; 6 hostile strings in id, fixture and rule never become markup; 7 a non-editable form disables controls and shows the sentence; 8 `showErrors` marks `tests.0` and `form`, a second call clears the first, `clear` empties, `setForm` twice leaves one set.

## Tests to run
New test, `rule-form-tests-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a fixture with `innerHTML` (case 6); skip the disabled state (case 7); allow Add test at 60 (case 4). Restore each.

## Size guard
About 100 lines. If it passes 140, STOP and move the coverage block to F24c1.

## Safety notes
Text is untrusted (rule 9). Fixture is a name only (rule 1). No parameter value or default can be set (rule 3). No clinical wording beyond the fixed lines. No FHIR (ED-20).

## Context impact
F25 runs a rule on a synthetic sample and shows the trace; F26 wires the three mounts and passes `testCoverage(form)`.
