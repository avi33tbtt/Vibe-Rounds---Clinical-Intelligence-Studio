# Chunk D20: pure rule runner, first part of tracker D20 (rule 6 split: D20a loader, D20b route)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19e, D19c, D17 (DONE). Next: D20a, D20b, then D21. Rules: ED-6, ED-77 (ES modules load only through `import()`), ED-117 to ED-119 (new), Studio rules 4, 6, 9, 13; EMR `01-core.md`.

## Split (rule 6)
D20 as written needs a database read, a refactor of the inline loader in `context.js` (route 14 to 91, no reusable function), a route, matrix and audit tests, and the vendored evaluator: over the guard. D20 = pure runner only. **D20a** = extract the loader into `case-context.js`, no behaviour change, `context`, `envelope` and `envelope-source` tests stay green. **D20b** = route `POST /api/cases/:id/rule-run`: approved pins of the pathways applied to the case, loader, `buildEnvelope`, runner, audited, matrix tests. D21 needs D20b.

## Probe result (real files, 2026-11-29)
- `ccis-rules-bind.js` `bindRuleInputs({ pack, context })` needs `context.contextForm === 'ccis-context/1'` and matches records by an `observations[].concept.codes` entry `{ system: 'local', code: <input concept> }`. The EMR envelope has **no** `contextForm` and writes `concept: { id: '<slug>.<fieldKey>', codes: [] }` (envelope.js line 130). So an adapter is needed (ED-117).
- The binder reads a value only for kinds `datetime` and `code`; any other kind is present but unreadable, so a rule that needs it is `notEvaluated` (unknown stays unknown). Not a defect here: B9b in the CCIS tracker.
- `evaluateRulePack({ pack, bound, parameters, asOf })` returns `{ ok, packChecksum, prompts, notEvaluated }` or `{ ok: false, refusal }`. A missing parameter is `{ enabled: false }`; prompts hold ids and record refs, never values.
- A field's concept is in the pinned set definition (`fields[].concept`), the same source as D14 (`observations.js` line 305). Envelope ids are `ob-<n>`, so the map is keyed by `concept.id`.

## What to build
1. `rule-run.js` (CommonJS, at most 90 lines, no database, no clock, no network): `runRulePacks({ envelope, conceptByConceptId, packs, asOf })`.
   - `toContext(envelope, conceptByConceptId)`: returns `{ contextForm: 'ccis-context/1', observations }`, each envelope observation copied with `concept.codes = [{ system: 'local', code }]` when its `concept.id` maps to a plain key (`^[a-z0-9][a-z0-9._-]{0,63}$`), else left with no code. Nothing else changes. Input is never mutated.
   - For each pack `{ id, checksum, pack }`: `bindRuleInputs`, then `evaluateRulePack` with `parameters: {}` (every parameter disabled, ED-6, ED-118) and `expectedChecksum`.
   - Returns `{ results: [{ packId, ok, prompts, notEvaluated, refusal }] }`, sorted by pack id; a refusal for one pack never stops the others.
   - Loads the vendored modules through `import()` of `vendor/ccis/` (as `rule-pack-import.js` lines 27 to 30).
2. No migration, route, page, permission or dependency.

## Files to read at build
`rule-pack-import.js` lines 20 to 40 (loader pattern); `vendor/ccis/ccis-rules-bind.js` lines 20 to 50; `test/vendor-ccis-rules.test.js` lines 1 to 55 (synthetic pack and observation fixtures); `envelope.js` lines 125 to 140.

## Tests (new `test/rule-run.test.js`, at most 8, pure, no database)
1 adapter: codes added by `concept.id`, no `contextForm` change to the envelope, input not mutated, a non-plain key gets no code. 2 a datetime record pair with an enabled-only parameter: nothing evaluated, so no prompt (ED-118). 3 two packs: results sorted, one refusing pack (wrong checksum) does not stop the other. 4 a record of kind `quantity` for a rule input: `notEvaluated`, never fired. 5 prompt holds record refs and the rule id, no value text. 6 an input concept with no matching record: absent, `notEvaluated`, never false. 7 hostile text in a pack message and in a concept id is returned as plain data and never executed or interpolated into a key. 8 the same inputs give the same bytes twice.
At most 3 breakage checks (drop the adapter code, pass `enabled: true` for every parameter, let one refusal throw). Run: the new test, `vendor-ccis-rules`, `vendor-ccis`, `rule-pack-import`.

## Size guard
1 module, 1 test. STOP and split if `rule-run.js` passes 90 lines.

## Safety notes
Synthetic demo content (ED-2). The runner produces prompts only: it never orders, writes or enables (Studio rule 4). Parameters stay disabled until D23.

## Decisions (added to `DECISIONS.md` with this chunk)
ED-117: the EMR envelope reaches the vendored binder through a small adapter that adds `contextForm` and `local` codes from the pinned set definitions; the envelope builder and the contract are unchanged. ED-118: in version 1 the runner supplies no parameters, so every parameter is disabled and threshold rules are `notEvaluated` (ED-6). ED-119: D20 is split into D20 (pure), D20a (loader extract) and D20b (route); D21 needs D20b.
