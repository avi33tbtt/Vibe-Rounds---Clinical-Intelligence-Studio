# Chunk D20b: route `POST /api/cases/:id/rule-run` (tracker D20b)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D20a, D19e (both DONE). Next: D21 (`rule_fires` log). Rules: ED-6, ED-117, ED-118, ED-119, ED-120; Studio rules 4, 6, 12, 13; EMR `01-core.md` (server enforces; signer from the session).

## What to build
1. `rule-run-route.js` (at most 80 lines, CommonJS), `mountRuleRun(app, pool, opts)`; mounted in `app.js` beside `mountContext` with the same `opts` (`contextNow`, `contextSecret`).
2. Flow, read only, no body and no query parameters (400 `unknown_parameter`, as `context.js`):
   - Same case-id check and 404 as `context.js`; `loadCaseContext` (D20a); 413 and 503 as in `context.js`; `buildCaseEnvelope` with 422 on `EnvelopeError`.
   - Packs: one read of the **approved** pins for the pathway versions in `rows.pathways` (match `pv.source_artefact_id, source_version, source_checksum` or the pathway version id the loader row carries: decide from the probe): join `rule_pack_pins`, `rule_pack_pin_reviews` (`decision = 'approve'`), `rule_packs`. A pin with no review or a `reject` is never run. Order by pack id.
   - `conceptByConceptId`: built from `rows.sets[].definition_json` fields, in the form `toContext` expects (`rule-run.js` lines 26 to 40). A concept with no plain key stays unmapped (unknown stays unknown).
   - `runRulePacks({ envelope, conceptByConceptId, packs, asOf: now() })`; no parameters (ED-118).
   - Response JSON: `{ caseId, envelopeSha256, ran: [{ packId, slug, version, ok, prompts, notEvaluated, refusal }] }`. A prompt holds rule id, pack version, checksum and record refs, never a value. `Cache-Control: no-store`.
3. Audit `rule.run` (case, counts of packs, prompts, notEvaluated; never values) written in one transaction like `context.js`. No new table (D21 adds `rule_fires`). No export row.
4. Permission: reuse `context:read` (admin, doctor). No new permission.

## Files to read at build (5 max)
`context.js` (whole, 54 lines); `rule-run.js` lines 26 to 62; `rule-pack-reads.js` lines 8 to 30 (existing pin and review SQL); `case-context.js` lines 1 to 20; `test/safety-routes.test.js` lines 45 to 60 (matrix shape). Use `grep -n` for the rest.

## Files to change
New `rule-run-route.js`; `app.js` (2 lines); `test/safety-routes.test.js` (matrix row `POST /api/cases/:id/rule-run`, guard `context:read`, plus audit coverage entry); `EMR_TASK_TRACKER.md` mirror row.

## Tests: `test/rule-run-route.test.js` (at most 8 cases)
Needs `TEST_DATABASE_URL`. 1 approved pin prompts on a data-quality fixture; 2 unreviewed pin not run; 3 rejected pin not run; 4 unknown case 404; 5 query parameter 400; 6 nurse 403; 7 audit row holds counts and no values; 8 threshold rule is `notEvaluated`, and nothing is written except the audit row.

## Size guard
1 routes file, 1 test file. STOP and split if the module passes 80 lines or a migration seems needed (it must not).

## Safety notes
Synthetic content (ED-2). The route never reads or returns a patient value, label or note. Clinical prompts stay off: only `class = 'data-quality'` packs exist (ED-6). A refusal text comes from the pack validator, never from an error message.

## Context impact
Reads one pack list per call; the runner caps packs at 50. No effect on `context.js` behaviour.

## Decisions to add on build (at most 3, prefix ED-)
ED-122: reuse `context:read` for the run route. ED-123: no `rule_fires` row in D20b (D21).
