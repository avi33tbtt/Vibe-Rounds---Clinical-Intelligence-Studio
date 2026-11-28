# Chunk D10a: pathway version read returns the layout and source

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D8 (DONE). Next: D11. Rules: ED-5; EMR `01-core.md` (server enforces; reads only here).

## Probe result (real files)
- `pathways.js` `VER_COLS` (line 54) selects `version_id, version, title, description, status, checksum, created_at, published_at, retired_at`, `created_by`, `published_by`, `retired_by` and `step_count`. It omits `entry_form`, `contexts` and the three `source_*` columns that migration 035 added and D8 now fills.
- `VER_COLS` is used by `versionRow` (line 70, used by create, new-version, publish, retire responses and `GET /api/pathways/:id/versions/:n`) and by the version list in `GET /api/pathways/:id` (line 134).
- Reads are guarded by `sets:read`; no new route, so the permission matrix and audit tests need no new row. `emr_app` already has table-level SELECT on `pathway_versions`; no grant or migration change.
- Existing tests read versions by named fields (`pathways.test.js` line 53, `pathways-page.test.js` lines 77 to 92), not by whole-object equality, so extra keys are additive.

## What to build
1. Edit `pathways.js` (one line): add `v.entry_form, v.contexts, v.source_artefact_id, v.source_version, v.source_checksum` to `VER_COLS`. For versions with no layout (built-in or hand-made pathways) the values are `null`: the page must treat `null` as "no layout, use the old stacked form" (D11), never as an empty form.
2. No other production change. Nothing is written; no new route.

## Files to read
`pathways.js` lines 54 to 60, 70, 130 to 146; `test/package-pathway-accept.test.js` lines 28 to 50 (stage, accept and publish helpers to copy).

## Files to change
Edit `pathways.js`. New `test/pathway-read-layout.test.js`. Edit `EMR_TASK_TRACKER.md` (mirror `ECO-D10a`). No migration, no matrix change, no dependency.

## Tests (at most 6 cases, needs `TEST_DATABASE_URL`)
1. A package pathway accepted through D8: `GET /api/pathways/:id/versions/1` returns `entry_form`, `contexts` and the source triple equal to what was stored.
2. The same fields appear on the version list in `GET /api/pathways/:id`.
3. A hand-made pathway (created with `POST /api/pathways`) returns `null` for all five.
4. After publish the read still returns the same layout and checksum (publish does not touch them).
5. Roles: a nurse (has `sets:read`?) follows the existing rule; a signed-out caller gets 401. State the real result in the test.
6. Layout text is returned as stored (hostile text stays a string, nothing is interpreted server side).
At most 2 breakage checks (drop one column from `VER_COLS`; swap `entry_form` and `contexts`). Run: the new test, `pathways`, `package-pathway-accept`, `pathways-page`, `safety-routes` (known baseline failures).

## Size guard
1 line of production code, 1 test. No split expected.

## Safety notes
The layout says what is recorded, never what to do. Demo content (ED-2).
