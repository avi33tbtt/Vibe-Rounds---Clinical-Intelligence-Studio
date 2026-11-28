# Chunk D21: `rule_fires` append-only log and list route (tracker D21)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D20b (DONE). Next: D22 (prompts panel and dismiss). Rules: ED-6, ED-118, ED-123; Studio rules 4, 6, 12, 13; EMR `01-core.md` (no DELETE or TRUNCATE grants, next free migration, matrix and audit tests, signer from the session).

## What to build
1. Migration `041_rule_fires.sql` (next free number; 040 is the last). Table `rule_fires`, append-only, like `014_context_exports.sql`:
   `id bigserial`, `case_id` (FK clinical_cases), `rule_pack_id` (FK rule_packs), `rule_id text` (1 to 200 chars), `pack_version text`, `pack_checksum text` (`^sha256:[0-9a-f]{64}$`), `record_refs jsonb` (array of strings, each `^[a-z]{1,4}-[0-9a-z]{1,20}$`, at most 200), `run_sha256 text` (the envelope hash, 64 hex), `fired_by` (FK users, from the session), `fired_at timestamptz DEFAULT clock_timestamp()`. No value, label, note or message text column (the prompt message may quote a concept, so it is not stored). Index `(case_id, id DESC)`. Triggers `forbid_change()` for UPDATE, DELETE and TRUNCATE. Grants: SELECT, INSERT, and USAGE on the sequence for `emr_app`.
2. `rule-run-route.js` (edit, at most 8 lines): after the run, insert one `rule_fires` row per prompt (`ran[].prompts[]`: `ruleId`, `packVersion`, `packChecksum`, `recordRefs`) and the audit row in ONE transaction on one client (as `context.js` does for the export). The audit detail gains no text. A run with no prompts writes only the audit row. Response unchanged.
3. `rule-fires.js` (at most 40 lines): `GET /api/cases/:id/rule-fires` behind `context:read`, no parameters (400 `unknown_parameter`), same case-id check and 404; returns the latest 200 rows of the case (`id, ruleId, packId, packVersion, packChecksum, recordRefs, runSha256, firedBy` as username, `firedAt`), newest first; audited `rule_fires.view` (count only). Mounted in `app.js`.

## Files to read at build (5 max)
`migrations/014_context_exports.sql`; `rule-run-route.js` lines 29 to 57; `rule-pack-reads.js` lines 8 to 17 (list and audit pattern); `test/safety-data.test.js` lines 18 to 30 (table classification); `test/safety-routes.test.js` lines 50 to 54 (matrix shape). Grep for the rest.

## Files to change
New: migration, `rule-fires.js`, `test/rule-fires.test.js`. Edit: `rule-run-route.js`, `app.js` (2 lines), `test/safety-data.test.js` (list `rule_fires` as a clinical table), `test/safety-routes.test.js` (matrix row `GET /api/cases/:id/rule-fires`, guard `context:read`; the audit-coverage list needs no step for a read), `EMR_TASK_TRACKER.md` mirror row. The 2 baseline failures in `safety-routes` and `safety-data` are named, not fixed.

## Tests: `test/rule-fires.test.js` (at most 8 cases)
Needs `TEST_DATABASE_URL`. 1 a prompt writes a row with refs and no text column; 2 a run with no prompt writes none; 3 two runs write two sets of rows, nothing replaced; 4 UPDATE, DELETE and TRUNCATE are refused (owner connection); 5 `emr_app` has no UPDATE or DELETE grant; 6 list route newest first, latest 200, username from the session; 7 nurse 403, unknown case 404, a query parameter 400; 8 a failed insert rolls the audit row back (stub a bad ref).
Fixture: reuse the pin and pathway helpers of `test/rule-run-route.test.js` (copy, do not import). A rule that fires needs an observation value; if none can be made through the routes, insert a `quantity`-free `datetime` fixture or test 1 through a direct pure call of the insert helper, and say so.

## Size guard
1 migration, 1 routes file, 1 test file, plus a small route edit. STOP and split if `rule-fires.js` passes 40 lines or the route edit passes 8 lines (for example the list read to D22: that is a new row).

## Safety notes
Synthetic content (ED-2). The log holds rule id, version, checksum and record refs only: never a value, never message text. Data-quality prompts only (ED-6). Dismissal is not here: D22 adds its own append-only table.

## Decisions to add on build (at most 3, prefix ED-)
ED-124: one `rule_fires` row per prompt, written in the same transaction as the `rule.run` audit row. ED-125: message text is not stored; the panel (D22) rebuilds wording from the pack.
