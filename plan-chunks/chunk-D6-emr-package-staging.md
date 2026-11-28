# Chunk D6: staging server for package imports

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D5a, D4 (DONE). Next: D7. Decisions: ED-85 to ED-87. Rules: ED-5, Studio rules 6, 9, 11; EMR `01-core.md`.

## Probe result (real files)
- `bundle-staging.js` (230 lines, R6f-2a) is the model: `import_bundles` plus `import_proposals` (migration 033), one permission `import:write` (admin, doctor), parser runs AFTER the permission guard with its own `express.json` limit, `app.js` line 102 skips the 50 kb parser for the path, mounted at line 358.
- `package-import.js` `parsePackage(bundle)` is async and returns `{ ok, proposals, pathways, conceptMap, blockers, counts, bundleHash }` (bare-hex hash) or throws `PackageImportError`. `LIMITS` holds the artefact and byte caps.
- Latest migration is `035_source_columns.sql`; this row uses `036`. Tests: `safety-routes.test.js` lines 114 to 119 (route matrix), `safety-data.test.js` line 20 (table list).

## What to build
1. Migration `036_package_staging.sql` (append-only, like 033):
   - `package_imports(id, bundle_hash unique 64 hex, summary jsonb counts, blockers jsonb, concept_map jsonb, staged_by, staged_at)`.
   - `package_proposals(id, import_id, key, kind in ('set','pathway'), slug, body jsonb, blockers jsonb, ready, status staged|rejected|accepted, row_version, rejected_by/at/reason, accepted_by/at, accepted_ref integer null)`; unique (import_id, key); `ready` equals no blockers; status and its columns must agree; insert guard (starts staged); update guard (only the status move, final once left `staged`).
   - `forbid_change` triggers on both tables (update or delete or truncate on imports; delete and truncate on proposals). `GRANT SELECT, INSERT` plus a column-level `UPDATE` on the status columns only to `emr_app`; sequence usage.
2. New `package-staging.js` (STOP and split if over 180 lines): `mountPackageStaging(app, pool)` and `isPackageStagePath`. Routes, all guarded by `import:write`:
   - `POST /api/import/packages`: parse with `parsePackage`; a `PackageImportError` gives 400 and an `import.package_refused` audit. Same hash twice gives 409 with the old id. Otherwise store the import and one proposal row per set and per pathway proposal. A package with blockers IS staged (so a person can read them); blocked proposals can never be accepted (D7).
   - `GET /api/import/packages` (50 newest, counts per status) and `GET /api/import/packages/:id` (import, proposals, blockers, concept map).
   - `POST /api/import/package-proposals/:id/reject` with `reason` and `rowVersion` (same rules as the bundle reject: strict body, 409 on stale version or final status).
3. ED-85: `import_proposals` is not reused (its kind check and Observation columns do not fit); new tables keep the two flows apart. ED-86: staged `body` holds the parser's proposal as it is (text already plain, verified by D5); the raw bundle is never stored. ED-87: audit rows hold counts, ids and the hash only, never titles, labels or reasons.
4. Edit `app.js` (3 lines: require, json50 skip for the path, mount).

## Files to read
`bundle-staging.js` lines 35 to 110 (copy the pattern); `package-import.js` lines 96 to 100; `test/safety-routes.test.js` lines 100 to 125; `test/safety-data.test.js` lines 15 to 30; `test/bundle-staging.test.js` lines 1 to 40 (database helpers).

## Files to change
New: `migrations/036_package_staging.sql`, `package-staging.js`, `test/package-staging.test.js`. Edit: `app.js`, `test/safety-routes.test.js` (4 matrix rows), `test/safety-data.test.js` (2 table names, only if that list is the append-only list), `EMR_TASK_TRACKER.md` (mirror row `ECO-D6`).

## Tests (at most 8 cases, needs `TEST_DATABASE_URL`, a scratch database)
1. Stage a valid fixture bundle: 201, one row per proposal, hash stored, no raw bundle anywhere.
2. Same bundle again: 409 with the first id.
3. Bundle with a blocker: staged, `ready` false, blockers readable; a bad checksum is refused with 400 and an audit row.
4. Permission matrix: nurse and signed-out callers get 403 and 401 on all four routes; the body parser is not reached.
5. List and read return the concept map and counts; audit holds no text.
6. Reject needs a reason and the current `rowVersion`; stale gives 409; rejecting twice gives 409.
7. Database: `emr_app` has no DELETE or TRUNCATE; a direct UPDATE of staged `body` or `ready` is refused; a rejected row cannot move.
8. Hostile strings in a title and a reason are returned as plain text and never executed.
At most 3 breakage checks (drop the update guard, drop the permission guard, store the raw bundle). Run: the new test, `safety-routes`, `safety-data`, `safety-migrations`, `package-import`, `package-pathway`.

## Size guard
1 migration, 1 routes file, 1 test, plus small edits. No new dependency. If the routes file passes 180 lines, split off the reject route as D6a.

## Safety notes
Staging is proposals for a person to read; nothing here is a clinical record or an element set. Nothing is guessed or auto-fixed. Demo content only (ED-2).
