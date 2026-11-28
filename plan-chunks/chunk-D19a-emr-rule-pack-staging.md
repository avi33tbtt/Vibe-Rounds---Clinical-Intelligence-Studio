# Chunk D19a: staging server for rule packs (second third of tracker D19)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19 (DONE). Next: D19b (accept and pin), D19c (vendor refresh). Rules: ED-5, ED-6, ED-104, ED-105 and ED-106 (new, below), Studio rules 5, 6, 9, 14; EMR `01-core.md` (append-only, session user, no DELETE or TRUNCATE grants).

## Probe result (real files, 2026-11-29)
- D6 is the pattern: `migrations/036_package_staging.sql` (two tables, insert and update guard triggers, `forbid_change`, grants) and `package-staging.js` (stage, list, read, reject; 143 lines). Next free migration: **037**.
- `rule-pack-import.js` (D19) gives `parseRulePacks(bundle) -> { ok, packs, blockers, counts, bundleHash }`; each pack holds `slug, title, class, scope, inputs, parameters, ruleCount, source, blockers, ready, artefact, pack`. It throws `RulePackImportError` for a wrong format, over 20 packs or over 1 MB.
- `app.js` line 105 lets named stage paths past the 50 KB json parser (`isPackageStagePath`); line 364 mounts the routes. Permission `import:write` (admin, doctor) already exists.

## What to build
1. `migrations/037_rule_pack_staging.sql`: `rule_pack_imports` (bundle_hash unique bare hex, summary counts, blockers, staged_by, staged_at) and `rule_pack_proposals` (import_id, key, slug, body jsonb = the parser's pack proposal as it is, blockers, `ready = (no blockers)` check, status `staged | rejected | accepted`, row_version, rejected_*, accepted_* and `accepted_ref` columns reserved for D19b). Copy the D6 guards: only the status move may change a row, staged is the only state that moves, row_version +1, no DELETE or TRUNCATE (`forbid_change`). Grants: SELECT and INSERT; UPDATE on the status columns only; sequences.
2. `rule-pack-staging.js` (about 110 lines, `mountRulePackStaging(app, pool)` and `isRulePackStagePath`): `POST /api/import/rule-packs` (stage), `GET /api/import/rule-packs`, `GET /api/import/rule-packs/:id`, `POST /api/import/rule-pack-proposals/:id/reject` (reason and rowVersion; 409 on a final or changed row). All behind `import:write`, the body parser after the guard. A bundle with blockers IS staged so a person can read them (`ready` false); a bundle with no rule pack is 400; the same bundle hash is 409. The raw bundle is never stored. The stager and rejecter are the session user. **No accept route here** (D19b).
3. Audit rows (`import.rule_pack_stage`, `_view`, `_views`, `_proposal_reject`, `_refused`) hold counts, ids and the hash only, never titles, messages or reasons.

## Files to read
`package-staging.js` lines 21 to 100 (do not copy the accept route); `migrations/036_package_staging.sql` whole; `app.js` lines 105 and 364; `test/safety-routes.test.js` lines 118 to 126 and 755 to 775; `test/safety-data.test.js` line 20 (the table classification).

## Files to change
New: `migrations/037_rule_pack_staging.sql`, `rule-pack-staging.js`, `test/rule-pack-staging.test.js`. Small edits: `app.js` (require, one `||` on line 105, one mount), `test/safety-routes.test.js` (4 matrix rows and their audit cases), `test/safety-data.test.js` (list the 2 tables), `EMR_TASK_TRACKER.md` (mirror `ECO-D19a`). No page, dependency or change to `rule-pack-import.js`.

## Tests (at most 8, need PostgreSQL via `TEST_DATABASE_URL`, scratch database)
Fixture: copy the synthetic pack and stub pathway from `test/rule-pack-import.test.js` (about 25 lines).
1 stage as doctor: session user recorded, counts right, raw bundle stored nowhere. 2 same bundle again: 409. 3 a pack with a blocker (class `clinical-prompt`) is staged with `ready` false and the blocker visible. 4 no rule pack in the bundle: 400, no row. 5 list and read; the audit rows hold counts and a hash, no text. 6 reject with reason: version conflict 409, final 409. 7 other roles 403, signed out 401. 8 the database refuses UPDATE of a staged body, DELETE and TRUNCATE.
At most 3 breakage checks (drop the guard, drop the body-change trigger, put the reason in the audit). Run: the new test, `package-staging`, `safety-routes`, `safety-data`, `safety-migrations`. Old failures on baseline are named, not fixed.

## Size guard
1 migration, 1 routes file, 1 test, plus the 3 small edits. STOP and split again if the routes file passes 140 lines or the matrix audit cases need over 30 lines.

## Safety notes
All wording is synthetic demo content (ED-2). Staging creates no rule, no pin and no clinical record, and runs nothing. Stored packs are plain text checked in D19.

## Context impact
Reads about 20 KB; adds about 14 KB.

## Decisions (added to `DECISIONS.md` with this chunk)
ED-105: rule packs get their own two tables, not the package tables (different body shape, no kind column, D19b pins them). ED-106: the list route returns summaries without the pack body; only the read-one route returns it.
