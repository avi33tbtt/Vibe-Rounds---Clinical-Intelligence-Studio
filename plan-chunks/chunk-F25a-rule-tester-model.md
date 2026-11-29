# Chunk F25a: rule tester model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F25 (model, view, trace and prompts) is too big for one row: it needs a model over the CCIS evaluator and a view with a sample-context loader. It becomes SPLIT: **F25a** the model (this row), **F25b** the view (jsdom test, not wired). F26 then needs F25b. Nothing is wired here.

## What exists
`src/rule-form.js` (F23): `rulePackFromForm(form)` returns `{ ok: true, artefact }` or `{ ok: false, ... }` (the SDK pack, parameters always `enabledByDefault: false`). Vendored CCIS (B14, B14a): `bindRuleInputs({ pack, context })` returns `{ ok, bound }` or `{ ok: false, refusal }` (context must be `ccis-context/1`; entered-in-error ignored; `read: all` inputs get no entry); `evaluateRulePack({ pack, bound, parameters, asOf })` returns `{ ok: true, packChecksum, asOf, prompts, notEvaluated }` or `{ ok: false, refusal }`. A prompt holds `ruleId`, `kind`, `severity`, `message`, `recordRefs` (record ids, never values). `asOf` is the only time source (ISO instant with zone). Forms only build `missing` and `conflicting` rules; they read no parameter, so every parameter stays disabled in a test run.

## What to build (1 module, 1 test)
New `src/rule-tester.js` (about 80 lines), pure: no clock, network, randomness, storage or DOM.
- `runRuleTest({ form, context, asOf })` returns `{ ok: true, packChecksum, asOf, rows, prompts }` or `{ ok: false, sentence }`.
  1. `rulePackFromForm(form)`; refuse with a fixed sentence if it fails (the pack must build first).
  2. `bindRuleInputs`, then `evaluateRulePack` with `parameters` omitted (all disabled). A refusal from either becomes `{ ok: false, sentence }` using a fixed Studio sentence per step (pack, context, time); CCIS refusal text is not shown with values.
  3. `rows`: the trace, one per rule in pack order: `{ rule, outcome }` where outcome is `fired` (a prompt exists with that rule id), `not-evaluated` (id in `notEvaluated`) or `did-not-fire`. For a fired rule the row carries `{ message, severity, recordRefs }` copied from the prompt.
- `TESTER_REFUSALS`: three frozen fixed sentences (`pack`, `context`, `time`), never quoting input.
- Message text is untrusted (rule 9): returned as data, never as markup; F25b shows it with textContent.
- The model never edits the form, never writes a test and never enables a parameter (rule 3). Sample context is read-only input.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/rule-form.js` lines 82 to 110; `vendor/ccis/ccis-rules.js` lines 1 to 12 and 34 to 40 (signature only); `test/rule-form-tests.test.js` lines 1 to 30 (a ready form and SPEC).

## Files to change
New: `src/rule-tester.js`, `test/rule-tester.test.js`. Edit: `CHANGELOG.md`, tracker (F25 SPLIT; add F25a, F25b; F26 needs F25b), `DECISIONS.md` (ED-176: the F25 split and the trace as rows). `index.html` unchanged. No dependency.

## Tests (at most 8 cases)
Sample context: a small hand-written `ccis-context/1` with synthetic observations (local code equals the input's concept). 1 a missing-rule pack fires when the concept is absent from the context, with message and `recordRefs` empty; 2 it does not fire when a record is present; 3 a conflicting rule fires for two inputs with different values and lists both record ids; 4 a `read: all` input gives `not-evaluated`; 5 a form that does not build as a pack returns the `pack` sentence; 6 a context that is not `ccis-context/1` returns the `context` sentence; 7 a bad `asOf` returns the `time` sentence and nothing runs; 8 the form is unchanged afterwards (deep equal before and after) and the result is identical on a second run (no clock).

## Tests to run
New test, then `node --test` and `npm run build:check`. At most 3 breakage checks: mark every row `fired` (case 2); pass parameters enabled (case 1 or 8 shape); skip the pack refusal (case 5). Restore each.

## Size guard
About 80 lines. If it passes 120, STOP and move the sentence table to F25a1.

## Safety notes
Synthetic contexts only (rule 1). No threshold or parameter value is ever set (rule 3). Prompts are shown, never acted on (rule 4). Messages are untrusted text (rule 9). No FHIR (ED-20).

## Context impact
F25b draws the rows and prompts and loads a sample context from one file; F26 wires the builder views and the tester and passes `asOf` from a text field.
