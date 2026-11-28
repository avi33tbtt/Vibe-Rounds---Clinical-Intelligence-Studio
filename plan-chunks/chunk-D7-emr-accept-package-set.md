# Chunk D7: accept one staged set proposal as a draft set

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D6 (DONE). Next: D7a (submit), D8 (pathway). Decisions: ED-88, ED-89. Rules: ED-5, standing rule 8, PACKAGE-DESIGN section 5; EMR `01-core.md`.

## Split
The row said "create set drafts, submit for review". Submit needs lint, two-reviewer logic and its own tests, so it is split off as D7a (existing submit route stays usable by hand meanwhile). D7 only creates the draft.

## Probe result (real files)
- `sets.js` `POST /api/element-sets` (line 145) inserts `element_sets` and version 1 with `validateDefinition` and `checksumOf` (both exported). It cannot take source columns, so D7 does its own insert with the same two checks. `mountSets` stays unchanged.
- Migration 035: `element_set_versions.source_artefact_id`, `source_version`, `source_checksum` (bare hex), all three or none, insert-only. The concept key lives in the definition field (`concept`, validated by `validateDefinition`), so no extra column is needed.
- D6 `package_proposals` (migration 036) already has `accepted_by`, `accepted_at`, `accepted_ref` with UPDATE granted. A set proposal body holds `slug`, `setKind`, `definition`, `source {artefactId, version, checksum}`.
- Permissions: `import:write` (admin, doctor) and `sets:write` (admin, doctor).

## What to build
1. Edit `package-staging.js` (+about 40 lines, STOP and split if the file passes 180): `POST /api/import/package-proposals/:id/accept`, guarded by `import:write` then `sets:write`. Body is strict: `rowVersion` only.
2. One transaction, proposal row locked `FOR UPDATE`:
   - 404 unknown; 409 `proposal_final` if not staged; 409 `version_conflict`; 409 `not_a_set` for a pathway (D8); 409 `not_ready` if blocked.
   - Re-check the stored body with `validateDefinition(def, slug, setKind)` and `checksumOf`; refuse 422 `invalid_definition`. Nothing is trusted because it was staged.
   - 409 `already_imported` if a version with the same source artefact id, version and checksum exists. ED-88: a slug that is taken by another set gives 409 `slug_taken` and nothing is written (a new version of an existing set is a later row).
   - Insert the set and version 1 (draft, `created_by` = session user) with the three source columns; then move the proposal to `accepted` with `accepted_by` = session user, `accepted_ref` = set id, `row_version + 1`.
   - Audit `import.package_accept`: proposal id, set id, slug, source checksum. No titles or labels.
3. ED-89: the accepter is the creator, so the existing rules stop the same person from publishing alone (needs a reviewer, then an admin). Accepting never submits, approves or publishes.

## Files to read
`package-staging.js` lines 1 to 40 and 85 to 107; `sets.js` lines 145 to 172; `test/package-staging.test.js` lines 1 to 30 (fixtures).

## Files to change
Edit: `package-staging.js`, `test/safety-routes.test.js` (matrix row and one audit scenario), `EMR_TASK_TRACKER.md` (mirror `ECO-D7`). New: `test/package-accept.test.js`. No migration.

## Tests (at most 8 cases, needs `TEST_DATABASE_URL`)
1. Doctor accepts a ready set: set and draft version 1 exist, source columns equal the package, concept key kept in the definition, proposal `accepted` with the set id.
2. Nurse, viewer, informatician: 403; nothing written.
3. Blocked proposal, pathway proposal, rejected proposal: 409 with the named code.
4. Stale `rowVersion` and a second accept: 409.
5. Slug taken by an existing set: 409, no second set, proposal stays staged.
6. Same artefact imported again (new bundle, same source): `already_imported`.
7. Body naming a user or extra field: 400; the creator is the session user; audit holds no text.
8. Draft only: version status is `draft`, no review row, and the accepter cannot publish it.
At most 3 breakage checks (skip the re-validation, skip the source columns, accept a blocked proposal). Run: new test, `package-staging`, `safety-routes`, `safety-migrations`, `sets`. Known baseline failures: one `safety-routes` specimens audit check and `safety-data` (medication_orders).

## Size guard
1 routes edit, 1 test, small matrix edit. No dependency.

## Safety notes
Acceptance makes a draft only; clinical wording is demo content (ED-2). Unknown stays unknown: nothing is guessed or fixed on accept.
