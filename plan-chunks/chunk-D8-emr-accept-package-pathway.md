# Chunk D8: accept the staged pathway as a draft pathway

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D7 (DONE). Next: D9 (page). Decisions: ED-91, ED-92. Rules: ED-5, ED-12, standing rules 5 and 8; EMR `01-core.md`.

## Probe result (real files)
- `pathways.js` (253 lines): `POST /api/pathways` (line 89) inserts `pathways`, `pathway_versions` (version 1, draft, checksum) and `pathway_version_steps` from `[{setId, version}]`. Each step must be a PUBLISHED set version; the checksum is `checksumOf(contentOf(title, description, steps))`; publish (line 175, `sets:publish`) re-checks it. `contentOf`, `checkText`, `checkSteps` are module-level (not exported); `resolveSteps` is inside `mountPathways`.
- Migration 035: `pathway_versions` has `source_artefact_id`, `source_version`, `source_checksum`, `entry_form` (object) and `contexts` (array), insert-only.
- D5a pathway proposal body: `slug`, `title`, `description`, `steps [{ set: slug, source: {artefactId, version} }]`, `entryForm`, `contexts` (already in set slugs and EMR field ids), `source {artefactId, version, checksum}`.
- D6 `package_proposals` rows of the SAME import hold each set proposal's `source.checksum`.

## What to build
1. Edit `pathways.js` (about 2 lines): export `checkText`, `contentOf`. No behaviour change.
2. New `package-pathway-accept.js` (STOP and split if over 120 lines): `mountPackagePathwayAccept(app, pool)` with `POST /api/import/package-proposals/:id/accept-pathway`, guards `import:write` then `sets:write`, strict body `{ rowVersion }`.
3. One transaction, proposal `FOR UPDATE`: 404; 409 `proposal_final`; 409 `version_conflict`; 409 `not_a_pathway` (a set goes to `/accept`); 409 `not_ready`. Then:
   - ED-91: each step is resolved by SOURCE, not by slug: the set version whose `source_artefact_id`, `source_version` and `source_checksum` equal the step's artefact and the checksum staged for that set in the same import, and whose status is `published`. Any step with no such version gives 409 `member_not_published` naming set slugs only; nothing is written. The sets must be reviewed and published first (D7, D7a).
   - Re-check text with `checkText`, `entry_form` is an object, `contexts` an array, at most 30 steps. 422 `invalid_pathway` otherwise.
   - 409 `already_imported` for the same source; 409 `slug_taken` for another pathway with the slug.
   - Insert the pathway, version 1 (draft) with the checksum from `contentOf`, the source columns, `entry_form` and `contexts`; insert the steps in order; mark the proposal `accepted` with `accepted_ref` = pathway id; audit `import.package_accept_pathway` (ids, slug, checksums only).
4. ED-92: accept creates a draft only. Publish stays the existing admin route, which re-checks every member.
5. Edit `app.js` (2 lines: require and mount).

## Files to read
`pathways.js` lines 11 to 18, 30 to 66, 89 to 105, 175 to 190; `package-staging.js` lines 100 to 142 (accept pattern to copy); `test/package-accept.test.js` lines 1 to 30 (fixtures).

## Files to change
New: `package-pathway-accept.js`, `test/package-pathway-accept.test.js`. Edit: `pathways.js` (exports), `app.js`, `test/safety-routes.test.js` (matrix row and audit scenario), `EMR_TASK_TRACKER.md` (mirror `ECO-D8`). No migration.

## Tests (at most 8 cases, needs `TEST_DATABASE_URL`)
1. Full flow: stage a DM-like package (terms, two elements, pathway), accept and publish both sets through the existing routes, accept the pathway: draft version 1 with steps in `entryForm` order, `entry_form`, `contexts` and source columns stored.
2. Sets still draft or in review: 409 `member_not_published`, nothing written.
3. A set published from a DIFFERENT artefact with the same slug does not satisfy the step (matched by source).
4. Nurse, viewer, informatician, signed out: refused; set proposal and blocked pathway: named codes; stale and repeated: 409.
5. Slug taken and already imported: 409 each.
6. Extra or user-naming body field: 400; audit holds ids only, no title.
7. Admin publishes the draft pathway through the existing route; checksum unchanged; layout and source still stored.
8. Hostile text in a staged title is refused with 422 (tamper as owner, guard off for one statement).
At most 3 breakage checks (match by slug, skip the published check, drop `entry_form`). Run: the new test, `package-accept`, `package-staging`, `pathways`, `safety-routes`, `safety-migrations`.

## Size guard
1 new module, 1 test, 2 small edits. No dependency. Known baseline failure: one `safety-routes` specimens audit check.

## Safety notes
A pathway says what is recorded, never what to do. Nothing is guessed: a missing member stays missing. Demo content (ED-2).
