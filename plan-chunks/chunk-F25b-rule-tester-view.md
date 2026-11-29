# Chunk F25b: rule tester view (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Second part of the F25 split (F25a model, DONE). F25b is the screen for it: pick a sample context file, type the time of the test, run, read the trace and the prompts. jsdom test, not wired (F26).

## What exists
`src/rule-tester.js` (F25a): `runRuleTest({ form, context, asOf })` returns `{ ok: true, packChecksum, asOf, rows, prompts }` or `{ ok: false, sentence }`; `rows` are `{ rule, outcome }` with `outcome` `fired` (plus `message`, `severity`, `recordRefs`), `did-not-fire` or `not-evaluated`; `TESTER_REFUSALS`. File-input pattern to copy: `src/concept-picker.js` lines 70 to 95 (`input.files`, `await f.text()`, a size cap, fixed sentences, a ticket so a late read is dropped). View pattern: `src/rule-form-tests-view.js` (F24c). Text only through `textContent` or `.value`.

## What to build (1 module, 1 test)
New `src/rule-tester-view.js` (about 100 lines), `mountRuleTester({ document, root, getForm, run = runRuleTest })` returns `{ setEnabled, clear }`:
- Controls: a file input ("Sample context, a ccis-context/1 JSON file"), a text input for the time ("Time of the test, for example 2026-01-31T00:00:00Z"), a Run button. No clock is read: the time is what the author types.
- Exported pure `parseSample(text)`: `{ ok: true, context }` or `{ ok: false, sentence }`; fixed sentences for too large (over 1,000,000 characters), not JSON and not an object; the file read failing gives "The sample file could not be read."
- Run: needs a loaded sample (else "Pick a sample first.") and calls `run({ form: getForm(), context, asOf })`. A refusal is shown as its sentence. A result shows: the pack checksum and the time, a table of rows (rule, outcome; for `fired` the severity, message and record ids as text), and a prompt count line. Fixed lines: "A prompt is shown, never acted on." and "Sample data only. Nothing is stored."
- `setEnabled(false)` disables all controls (used while the form is not a draft or not ready); `clear` empties results and forgets the sample. A ticket drops a read that finishes after a newer pick or `clear`.
- The view never edits the form, writes no test, enables no parameter and stores nothing.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/concept-picker.js` lines 55 to 100; `src/rule-tester.js` (all, 36 lines); `test/rule-form-tests-view.test.js` lines 1 to 40 (jsdom setup).

## Files to change
New: `src/rule-tester-view.js`, `test/rule-tester-view.test.js`. Edit: `CHANGELOG.md`, tracker row F25b. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-177).

## Tests (at most 8 cases, jsdom)
Fake `run` and fake file objects with `text()`; one case uses the real `runRuleTest` and the F25a SPEC. 1 draws the three controls and the two fixed lines; 2 `parseSample` gives the right sentence for too large, not JSON, an array and a string, and `ok` for an object; 3 Run before a sample says "Pick a sample first." and calls nothing; 4 Run calls `run` with `getForm()`, the parsed context and the typed time, once; 5 a refusal sentence is shown and no table; 6 a result draws one row per rule with outcome, message, severity and record ids, and the checksum line; 7 hostile strings in messages, rule ids and sentences never become markup (no `<img>`); 8 a late read after `clear` or a newer pick is dropped, `setEnabled(false)` disables everything, `clear` empties, and mounting twice on one root leaves one set of controls.

## Tests to run
New test, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a message with `innerHTML` (case 7); drop the ticket check (case 8); call `run` without a sample (case 3). Restore each.

## Size guard
About 100 lines. If it passes 140, STOP and move the file reading to F25b1.

## Safety notes
Synthetic samples only (rule 1). Files and messages are untrusted (rule 9): textContent only. No threshold or parameter can be set (rule 3). Prompts are shown, never acted on (rule 4). No storage, no network, no FHIR (ED-20).

## Context impact
F26 mounts the three builder views and this tester, passes `getForm` from the rule pack state and runs `testCoverage(form)` into the tests view.
