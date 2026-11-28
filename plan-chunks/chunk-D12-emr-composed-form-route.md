# Chunk D12: read route for the composed form of a case

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D12a (DONE). Next: D13 (page). Rules: standing rules 5, 6, 9, 14; EMR `01-core.md` (server enforces, new route updates the matrix and audit tests).

## Probe result (real files)
- Active pins: `case_applied_sets a` (state `'active'`), joined to `element_set_versions v` (`definition_json`) and `element_sets s` (slug, title). The source pathway application is `a.from_applied_pathway_id` -> `case_applied_pathways ap` (`pathway_version_id`) -> `pathway_versions pv` (`entry_form`, `contexts`, `version`, `title`) -> `pathways pw` (`slug`). The same joins are in `observations.js` lines 82 to 88 (`APPLIED`, `APPLIED_FROM`, not exported; do not edit that file, write the query in the new file).
- Routes are mounted in `app.js` (`mountObservations` line 325, `mountPathways` line 378). Reads use `A.requirePerm(pool, 'cases:read')` and call `audit(...)` (`cases.js` line 82 to 92 shows `case.view`).
- `composed-form.js` (D12a) is CommonJS and pure. The vendored ES compose module is NOT used (see chunk D12a).

## What to build
New `composed-form-route.js` exporting `mountComposedForm(app, pool)` (about 70 lines; STOP and split if over 110): `GET /api/cases/:id/composed-form`, permission `cases:read`.
1. 404 `not_found` for an unknown case (use the same case lookup as `cases.js`; archived cases may be read).
2. Read the case's ACTIVE pins with their pinned definition and source pathway. Group by pathway application (slug and version), ordered by first `applied_at` then id.
3. Fewer than two distinct pathway (slug, version) pairs: 200 `{ composed: false, reason: 'fewer-than-two-pathways' }`. Any of the pathways has no `entry_form` (hand-made): 200 `{ composed: false, reason: 'no-layout' }`. All or nothing: never a half composition.
4. Otherwise build `sets` (set slug to `{ title, fields }` from the pinned version, so an older pin keeps its own fields) for ALL active pins of the case, call `composeForm({ pathways, sets })`, and return 200 `{ composed: true, pathways: [{ slug, version, title }], form, pins: [{ setId, srvAs, version }] }`. Plain pins no pathway placed come back in `form.unplaced` (D13 draws them as old cards).
5. Audit action `case.composed_form` on `case`, detail `{ pathways: n }`, actor from the session. No body is read. No write, no migration, no dependency.
Output is layout and ids only; field values are not returned (the page already reads them).

## Files to change
New: `composed-form-route.js`, `test/composed-form-route.test.js`. Edit: `app.js` (require plus one `mountComposedForm(app, pool)` after `mountPathways`), `test/safety-routes.test.js` (matrix row `GET /api/cases/:id/composed-form`, `cases:read`; keep the audit coverage test as is), `EMR_TASK_TRACKER.md` (mirror `ECO-D12`).

## Files to read
`cases.js` lines 1 to 27 and 82 to 92; `observations.js` lines 80 to 90; `test/package-pathway-accept.test.js` lines 1 to 40 (how a package pathway with `entry_form` is made in a test); `test/pathways-page.test.js` lines 11 to 40 (setup helpers).

## Tests (at most 8, real server and PostgreSQL via `TEST_DATABASE_URL`)
1. Two package pathways with a shared concept: `composed: true`, shared concept once with owner and user, `pathways` in applied order.
2. One pathway applied: `composed: false`, `fewer-than-two-pathways`.
3. One of two pathways hand-made (no `entry_form`): `no-layout`.
4. A withdrawn pin is not included.
5. An older pinned set version keeps its own fields.
6. Roles: viewer allowed; anonymous 401; unknown case 404.
7. One audit row `case.composed_form`, actor from the session.
8. The response has no field values and no free package text outside titles and labels (escaped later by the page).
At most 3 breakage checks (include withdrawn pins, read newest set version, skip the permission). Run: new test, `safety-routes` (known baseline failure: audit coverage test 7), `pathways-page`, `composed-form`.

## Size guard
1 routes file, 1 test, 3 small edits. Over 110 lines: split the query into its own module.

## Safety notes
Read only; the server enforces the permission. A shared field is shown once but each set keeps its own stored value: D13 must write to the owner set. Demo content (ED-2).
