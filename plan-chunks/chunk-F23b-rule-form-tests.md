# Chunk F23b: rule pack form model, synthetic tests (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## What this row does
F23 and F23a built the pack text, scope, inputs, parameters and `missing` and `conflicting` rules. `tests` is still copied through. F23b lets the author add, edit and remove the synthetic tests of those rules, and shows which required cases are still missing. Model only: no view, no storage, no clock, no network. Running a rule on a sample context is F25.

## What exists
`src/rule-form.js` (157 lines) and `src/rule-form-rules.js` (89 lines): `RULE_FORM_REFUSALS` R-001 to R-011, `ruleShape`, the rename guards (R-009: a test names the rule). The SDK test is `{ id, rule, fixture, synthetic: true, enables: [{ parameter, testOnly: true }], expect }`; `expect` is `fires`, `does-not-fire` or `not-evaluated`; `fixture` matches `^[a-z0-9][a-z0-9-]*$`; a pack needs at least one test. Layer 7 (`ccis-validator-rulepack-cases.js`): every rule needs a `fires`, a `does-not-fire` and a `not-evaluated` test (V7-006); a rule that reads a parameter also needs a `not-evaluated` test that enables all its parameters, and one that leaves one disabled (V7-006, V7-007). Fixture names are checked only when a fixture list is supplied; otherwise a warning (V7-004).

## What to build (1 new module, 1 test, no edit to existing modules)
New `src/rule-form-tests.js`, pure, frozen values (about 90 lines), with its own `RULE_TEST_REFUSALS` (so `rule-form.js` stays at 157 lines): `R-012` That rule is not in the pack. `R-013` That parameter is not declared. R-003 (name or position) and R-007 (draft only) come from `RULE_FORM_REFUSALS`.
- `addTest(form, ruleId)`: appends `{ id: '', rule, fixture: '', synthetic: true, enables: [], expect: 'fires' }`. The rule must be in `form.rules` (R-012). At most 60 tests.
- `setTest(form, i, name, value)`: names `id`, `rule`, `fixture`, `expect` only. `expect` must be one of the three values; `rule` must be in the pack (R-012). `synthetic` has no setter: it is always `true` (rule 1).
- `setTestEnables(form, i, parameterIds)`: each id declared in `form.parameters` (R-013), no repeats; written as `{ parameter, testOnly: true }`. This never changes the pack's parameters, which stay disabled by default (rule 3).
- `removeTest(form, i)`.
- `testCoverage(form)`: for each rule, the cases from `fires`, `does-not-fire`, `not-evaluated` that no test of that rule has, in a fixed order; a plain frozen list `[{ rule, missing: [...] }]`. For a rule that reads a parameter it also reports the two parameter cases as `missing`. Report only; it never adds a test.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/rule-form-rules.js`; `vendor/ccis/ccis-validator-rulepack-cases.js` lines 1 to 45 (already read in planning); `test/rule-form-rules.test.js` lines 1 to 40 (fixtures).

## Files to change
New: `src/rule-form-tests.js`, `test/rule-form-tests.test.js`. Edit: tracker, `CHANGELOG.md`. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-172: the coverage report, no setter for `synthetic`, tests never enable parameters in the pack).

## Tests (at most 8 cases; packs built with the SDK and checked with `validatePanel`)
1 `addTest` and `setTest` build the three tests for one rule and the pack passes all layers up to test-verification (only the V7-004 warning remains). 2 `testCoverage` lists the missing cases and shrinks as tests are added. 3 `setTest` refusals: other names (`synthetic`, `enables`) R-003 with no value quoted, bad `expect` R-003, unknown rule R-012. 4 `setTestEnables` writes `testOnly: true`, refuses an undeclared parameter R-013 and repeats, and leaves `parameters` unchanged. 5 `removeTest` and an opened pack's hand-written tests survive a round trip with identical bytes. 6 a rule that reads a parameter reports the two parameter cases (hand-written rule, copied through). 7 not a draft R-007 and out-of-range index R-003 on every function. 8 frozen results, input form unchanged, hostile strings stay data and are never quoted in sentences.

## Tests to run
New test, `rule-form`, `rule-form-rules`, then `node --test` and `npm run build:check`. At most 3 breakage checks: coverage ignores `expect` (case 2); `setTestEnables` skips the declared check (case 4); allow `synthetic` as a name in `setTest` (case 3). Restore each.

## Size guard
Module about 90 lines, one test. If the module passes 130 lines, STOP and move `testCoverage` to its own row (F23d).

## Safety notes
Tests are synthetic only; fixtures are names, never patient data (rule 1). No threshold or number anywhere (rule 3). Text is untrusted (rule 9). No FHIR (ED-20).

## Context impact
F24 draws the form including coverage; F25 runs a test's fixture on a synthetic sample context (B14 evaluator) and supplies the fixture list; F26 wires it.
