# Chunk G3b1: audit scenario for POST /api/rule-fires/:id/dismiss in safety-routes (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: G3b (DONE). Next: G3c. Found in G3b: `test/safety-routes.test.js` case "audit coverage" fails on the untouched EMR repo with "every write route has an audit scenario" and names `POST /api/rule-fires/:id/dismiss` (D22a). Target conventions: EMR `emr-plan-chunks/01-core.md` (server enforces permissions; actor comes from the session, never a body; no hard delete).

## What exists
- Route `rule-dismiss.js` lines 11 to 33: guard `context:read`; body `{ reason }` only (unknown keys 400, empty or over 1000 characters 400); unknown id 404; second dismissal 409 `already_dismissed`; success inserts `rule_dismissals` and writes audit action `rule_fire.dismiss` (entity `case`, detail: fire id, case id, `reasonLength`, never the reason text). The route already audits: no code change is expected.
- `test/safety-routes.test.js`: the `steps` list (line 345 on) holds one scenario per write route as `[key, who, async () => [expected audit actions]]`; line 922 compares the step keys with the real routes; lines 925 to 937 check each expected action was added, with the signed-in user, role and user id, and that no row has the actor `mallory` (the `...fake` body fields).
- Fixtures already in the test: `S.cid` (a case), `S.pinPack` (a rule pack id, set at line 870), `doctor`, `fake`, `aenv.pool` (owner connection). Fire rows are inserted by the owner connection in `test/rule-prompts-page.test.js` line 116.

## What to build (1 test edit, no code change)
Add ONE step, after the `POST /api/cases/:id/rule-run` step (before `PATCH /api/patients/:id/archive`), key `POST /api/rule-fires/:id/dismiss`, actor `doctor`:
1. Insert one `rule_fires` row with the owner connection for `S.cid` and `S.pinPack` (rule id `r1`, pack version `1`, `pack_checksum` `'sha256:' || repeat('a',64)`, `record_refs` `'[]'`, `run_sha256` `repeat('b',64)`, `fired_by` doctor1).
2. Body naming a user (`{ reason, ...fake }`) is 400. An empty reason is 400. An unknown id is 404.
3. `{ reason: 'Audit check' }` is 200.
4. The same again is 409.
5. Return `['rule_fire.dismiss']`.
If the audit row is missing after step 3, STOP: that is a code gap in `rule-dismiss.js` and becomes its own row (G3b2), not a silent fix here.

## Files to read (3)
This tracker; EMR `rule-dismiss.js` (33 lines); `test/safety-routes.test.js` lines 859 to 895 (the neighbouring rule steps) with `sed -n`. Do not read other files.

## Tests
The edited `safety-routes.test.js` (whole file, 8 cases), plus `rule-dismiss` and `rule-prompts-page` tests, on PostgreSQL (`TEST_DATABASE_URL`; the build step installs PostgreSQL 16 with apt as in G3b). At most 3 breakage checks: remove the audit call in `rule-dismiss.js` (the new step fails), let the route read the actor from the body (the `mallory` check fails), delete the new step (line 922 fails). Restore each.

## Size guard
About 10 added lines in one test file. STOP and split if any other write route is also missing a scenario.

## Safety notes
Test only; no route, migration or permission changes. The reason text must never appear in an audit row: assert the detail holds `reasonLength` and not the text.

## Context impact
After this row the EMR audit-coverage test is green again, so later EMR rows (G3c, G3d) can run the whole safety file as their check.
