# Chunk D19b: accept a staged rule pack as an inert draft (first half of tracker D19b)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19a, D8 (DONE). Next: D19d, D19c, then D20. Rules: ED-5, ED-6, ED-104, ED-107 to ED-109 (new, below), Studio rules 5, 6, 9, 14; EMR `01-core.md`.

## Split (rule 6)
The row as written is three jobs: accept a draft, check concept keys against the pathway's concept map, and pin through review. The concept map is not a stored table: it is the `concept` of every field in the member set versions of one pathway version, so the check only makes sense at the pin. Therefore D19b = accept only. New row **D19d** = concept check, pin to a published pathway version, a second person approves. D20 then needs D19d.

## Probe result (real files, 2026-11-29)
- D8 pattern: `package-pathway-accept.js` (62 lines): `import:write` plus `sets:write`, strict body `{ rowVersion }`, `FOR UPDATE`, 409 for final, stale, not ready, already imported, slug taken; audit holds ids and checksums only.
- D19a gave `rule_pack_proposals` (`body` = parser proposal with `pack`, `source {artefactId, version, checksum}`, `ready`). Accepting fills `accepted_by`, `accepted_at`, `accepted_ref`; the table guards already allow it. Next free migration: **038**.
- `rule-pack-import.js` keeps its ED-6 `policy(doc, B)` private. This row exports it (3 lines) so accept re-runs the same checks.

## What to build
1. `migrations/038_rule_packs.sql`: `rule_packs` (id, slug unique, title, class check `data-quality`, pack jsonb, source_artefact_id, source_version, source_checksum bare hex, unique on the three source columns, created_by, created_at). **Immutable**: UPDATE, DELETE and TRUNCATE refused by `forbid_change`; emr_app has SELECT and INSERT only. A row is inert: nothing reads it as a rule until D19d pins it and D20 runs it (ED-107).
2. `rule-pack-accept.js` (at most 90 lines, `mountRulePackAccept(app, pool)`): `POST /api/import/rule-pack-proposals/:id/accept`, guards `import:write` and `sets:write`, body `{ rowVersion }` only. Refuse: stale 409, final 409, not ready 409, source seen before 409 `already_imported`, slug taken 409. Re-check the stored body (ED-109): the checksum of `canonicalize(body.pack)` equals the staged source checksum, `policy` gives no blocker, `slug` equals the row slug, at most 20 rules; else 422 `invalid_rule_pack`. Insert the `rule_packs` row, mark the proposal accepted with `accepted_ref` = the new id, audit `import.rule_pack_accept` (ids, slug, checksums only; refusals `import.rule_pack_accept_refused`). No read route here (D19d reads).
3. `rule-pack-import.js`: `module.exports` gains `policy`.

## Files to read
`package-pathway-accept.js` lines 17 to 62; `rule-pack-staging.js` lines 94 to 106 (mount and export shape); `rule-pack-import.js` lines 28 to 45; `test/safety-routes.test.js` the `rule-pack-proposals` matrix row and its audit entry; `app.js` the `mountRulePackStaging` line.

## Files to change
New: `migrations/038_rule_packs.sql`, `rule-pack-accept.js`, `test/rule-pack-accept.test.js`. Small edits: `app.js` (require, mount), `rule-pack-import.js` (export), `test/safety-routes.test.js` (1 matrix row, 1 audit case), `test/safety-data.test.js` (list `rule_packs`), `EMR_TASK_TRACKER.md` (mirror `ECO-D19b`). No page, dependency or change to D19a files.

## Tests (at most 8, need PostgreSQL via `TEST_DATABASE_URL`)
Fixture: the pack and stub pathway from `test/rule-pack-staging.test.js`.
1 accept a ready proposal: draft row, creator is the session user, source columns, `accepted_ref`, proposal accepted. 2 not ready (clinical-prompt) 409. 3 stale rowVersion, repeat and rejected are 409. 4 the same pack in a second bundle: `already_imported`. 5 a new version of the same id: `slug_taken`. 6 a tampered stored body (triggers off through `session_replication_role`) gives 422 and no row. 7 nurse 403, signed out 401, body naming a user 400. 8 database: no UPDATE, DELETE or TRUNCATE on `rule_packs`; emr_app has SELECT and INSERT only.
At most 3 breakage checks (drop the checksum re-check, drop the `ready` check, put the title in the audit). Run: the new test, `rule-pack-staging`, `rule-pack-import`, `safety-routes`, `safety-data`, `safety-migrations`. Old baseline failures (safety-routes test 7, safety-data test 1) are named, not fixed.

## Size guard
1 migration, 1 routes file, 1 test, plus the small edits. STOP and split again if the routes file passes 100 lines.

## Safety notes
All wording is synthetic demo content (ED-2). Accepting creates no pin, no enabled parameter and no clinical record, and runs nothing.

## Context impact
Reads about 14 KB; adds about 10 KB.

## Decisions (added to `DECISIONS.md` with this chunk)
ED-107: an accepted rule pack is an immutable inert row; lifecycle (pin, approve, enable) lives in later tables. ED-108: D19b is split; concept check and pin are row D19d; D20 needs D19d. ED-109: accept re-verifies the stored pack (checksum and ED-6 policy) because nothing staged is trusted.
