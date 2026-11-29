# Chunk F23a: rule pack form model, rules (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## What this row does
F23 built the pack text, scope, inputs and parameters. `rules`, `tests` and `governance` are copied through. F23a lets the author add, edit and remove `missing` and `conflicting` rules over the declared inputs. The form fixes the expression, so no free-form condition and no number can be typed (rule 3). A rule only describes what to check and the message to show (rule 4). `stale`, `inconsistent` and `interval-documentation` stay out (F23c, B14b). Model only: no view, no storage, no clock, no network.

## What exists
`src/rule-form.js` (F23, 151 lines): form members, `RULE_FORM_REFUSALS` R-001 to R-007, `reads()` helper, input and parameter edits. The SDK `rulePack` accepts a rule `{ id, kind, severity (info|attention), when, message: { template } }`; template is 1 to 200 characters. The evaluator does not branch on `kind`: it is a label (`ccis-rules.js` line 88). The validator (V6-003, `ccis-validator-rulepack-shape.js`) allows a comparison only field to field, time difference against a parameter, or state against a text literal.

## What to build (1 new module, 1 test, 2 small edits)
New `src/rule-form-rules.js`, pure, frozen values (about 80 lines):
- `ruleShape(rule)` returns `'missing'`, `'conflicting'` or `null`. `missing` is exactly `not(is-present(input A))`. `conflicting` is exactly `ne(input A, input B)` with A different from B (field to field, an allowed shape). Anything else is `null` and is copied through untouched.
- `addRule(form, kind, inputIds)`: kind `missing` takes one declared input id, `conflicting` takes two different ones. Appends `{ id: '', kind, severity: 'info', when, message: { template: '' } }`. At most 20 rules.
- `setRule(form, i, name, value)`: names `id`, `severity`, `template` only. A rename is refused while a test names the rule.
- `setRuleInputs(form, i, inputIds)`: rebuilds the fixed expression for a rule whose shape is known.
- `removeRule(form, i)`: refused while a test names the rule. A rule of unknown shape may be removed but never edited.
- Refusals appended to `RULE_FORM_REFUSALS` in `rule-form.js`: `R-008` That rule is not one the form can edit. `R-009` A test names that rule, so it cannot be removed or renamed. `R-010` That input is not declared. `R-011` A pack holds at most 20 rules.

Small edits to `src/rule-form.js` (4 to 8 lines): append R-008 to R-011; `setInput` refuses a change of `id` and `setParameter` a change of `id` while a rule reads it or a test enables it (gap in F23: a rename would leave the rule pointing at nothing). Reuse the existing R-005 and R-006 codes and widen their sentences to "removed or renamed" (ED-171 if the wording change needs a row).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/rule-form.js`; `vendor/ccis/ccis-validator-rulepack-shape.js` lines 12 to 19 (shape rules); `test/rule-form.test.js` lines 1 to 40 (fixtures).

## Files to change
New: `src/rule-form-rules.js`, `test/rule-form-rules.test.js`. Edit: `src/rule-form.js`, `test/rule-form.test.js` only if the widened sentences break a case, tracker, `CHANGELOG.md`. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-171: the fixed expressions, the kinds, the rename guard).

## Tests (at most 8 cases; packs built with the SDK and checked with `validatePanel`)
1 `addRule` missing builds the hand-written rule and passes the executable-safety layer. 2 `addRule` conflicting builds `ne` over two inputs and passes it. 3 refusals: undeclared input R-010, same input twice, a 21st rule R-011. 4 `setRule` edits id, severity, template; any other name refused R-003 with no value quoted. 5 `setRuleInputs` rebuilds the expression; a rule of unknown shape (hand-written `stale`) is refused R-008 but survives a round trip. 6 `removeRule` and rename refused while a test names the rule (R-009), allowed when none does. 7 `setInput` and `setParameter` rename refused while read (guard in `rule-form.js`). 8 frozen results, input form unchanged, hostile strings stay data and are never quoted.

## Tests to run
New test, `rule-form`, then `node --test` and `npm run build:check`. At most 3 breakage checks: build `conflicting` as `eq` (case 2 or the validator layer must fail); drop the test guard in `removeRule` (case 6); drop the rename guard in `setInput` (case 7). Restore each.

## Size guard
New module about 80 lines, `rule-form.js` grows by at most 10. If either passes 160 lines, STOP and split `setRuleInputs` or the rename guards into a new row.

## Safety notes
Data-quality only (ED-6). No threshold, number or literal can be entered. Message text is untrusted (rule 9). Concepts stay local keys (ED-7). No FHIR (ED-20). The pack never orders or changes data.

## Context impact
F23b adds synthetic tests to the same form; F24 draws all three; F25 runs a rule on a synthetic context; F26 wires it.
