# Chunk F23: rule pack form model, basics (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row is split
The original F23 (inputs, missing, stale, conflicting, interval checks, parameters, tests) is over the size guard and part of it cannot be built truthfully yet: a `stale` rule needs `asOf`, which is not a rule input (row B14b, LOCKED). So F23 becomes three rows: **F23** (this chunk: pack text, scope, inputs, parameters), **F23a** (rules: `missing` and `conflicting`), **F23b** (synthetic tests). `stale` becomes F23c, LOCKED until B14b. F24 then needs F23b. No clinical prompts: the form fixes `class` to `data-quality` (ED-6, rule 4). Model only: no view, nothing stored, no clock, no network.

## What exists
`vendor/ccis/ccis-sdk-rules.js` (B17): `rulePack(spec)`; members `class`, `scope { pathways: [ref] }` (ref type `pathway`, exactly one of `version` or `range`), `inputs [{ id, concept, element?, read }]` (`read`: latest, all, count), `parameters [{ id, label, kind (interval, count), units?, enabledByDefault: false, suppliedBy }]`, `rules` (1 to 20), `tests` (min 1), `provenance { origin, basis }`, `sourceNote`, optional `governance`. `src/pathway-form.js` (F14) is the pattern: `kept`, fixed-sentence errors with a `where`, frozen results, `refuse`, `done`. A rule pack needs at least one rule and one test, so an empty form builds with errors; that is expected.

## What to build (1 new module, 1 test)
New `src/rule-form.js`, pure, frozen values (about 130 lines):
- `newRuleForm()`, `formFromRulePack(a)`, `rulePackFromForm(form)` (SDK `rulePack`; errors `{ code, where, sentence }`, never a value). Form members: `editable`, `text` (id, name, version, publisherName, sourceNote, origin, basis), `scope` (list of `{ id, range }`), `inputs`, `parameters`, and `rules`, `tests`, `governance` copied through untouched for F23a and F23b; `kept` as in F14. `class` is written as `data-quality` and an opened pack of another class is refused (R-002).
- Edits: `setText`, `addPathway(form, doc)` (range is the bare version, once per id), `removePathway`, `addInput`, `setInput(form, i, name, value)`, `removeInput` (refused, R-005, while any rule `when` reads it; scans the expression for `{ ref: 'input', id }`), `addParameter`, `setParameter`, `removeParameter` (same guard, R-006). A parameter is declared only: no value, default or number is ever set, and `enabledByDefault` is always false (rule 3).
- Refusals `R-001` to `R-006`, fixed sentences, no value quoted.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-form.js`; `vendor/ccis/ccis-sdk-rules.js` (already read in planning); `vendor/ccis/ccis-validator-rulepack.js` lines 22 to 70 (V4-012 to V4-018). Check at build time whether `validatePanel` (`src/validate-panel.js`) accepts a rule pack; if not, the test uses the vendored rule pack validator directly and the gap goes into the notes.

## Files to change
New: `src/rule-form.js`, `test/rule-form.test.js`. Edit: tracker (split F23, add F23a, F23b, F23c LOCKED, F24 Needs F23b), `CHANGELOG.md`. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-170: the F23 split, `class` fixed, stale waits for B14b).

## Tests (at most 8 cases; pack built with the SDK `rulePack()`)
1 `newRuleForm` and the text edits; 2 `addPathway` once per id, range is the version; 3 `addInput` and `setInput` (unknown name refused, no value quoted); 4 `addParameter` always writes `enabledByDefault: false`; `setParameter` refuses any value member; 5 `removeInput` and `removeParameter` refused while a rule reads them, allowed when none does; 6 round trip of a full pack (rules, tests, `x-` member, governance) gives identical bytes; 7 an empty form builds with errors and no throw; a clinical-prompt pack is refused R-002; 8 frozen, input unchanged, hostile strings stay data and are never quoted in sentences.

## Tests to run
The new test, `pathway-form`, then `node --test` and `npm run build:check`. At most 3 breakage checks: let `removeInput` ignore a reading rule (case 5); write the class from the opened pack (case 7); drop `governance` on round trip (case 6). Restore each.

## Size guard
Module about 130 lines, one test. If the module passes 160 lines, STOP and move parameters to F23d.

## Safety notes
Data-quality only (ED-6). No threshold or number in any member (rule 3). The pack describes what to check and the message to show; it never orders or changes data (rule 4). Text is untrusted (rule 9). Concepts stay local keys; no external codes (ED-7). No FHIR (ED-20).

## Context impact
F23a adds rules to the same form; F23b adds tests; F24 draws all three; F25 runs a rule on a synthetic context (B14 evaluator); F26 wires it.
