# Chunk G3b: stage and accept the Studio dm-ckd bundle through the real EMR routes (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: G3a (DONE). Next: G3c. Native path only, no FHIR (ED-20). Target conventions: EMR `emr-plan-chunks/01-core.md` (server enforces permissions; signer and accepter come from the session; never hard-delete; imported content is draft until reviewed and published).

## What exists (no route change needed)
- `POST /api/import/packages` (`package-staging.js` lines 41 to 67, permission `import:write`): parses with `parsePackage`, stores one `package_imports` row and one `package_proposals` row per set and pathway; the same bundle twice is 409 `already_staged`.
- `POST /api/import/package-proposals/:id/accept` (lines 110 to 135, `import:write` and `sets:write`): ONE ready set proposal becomes a draft set version 1. `.../accept-pathway` (`package-pathway-accept.js` lines 17 to 62): ONE ready pathway proposal becomes a draft pathway version 1 whose steps are the published sets matched by SOURCE; unpublished members give 409 `member_not_published`.
- Existing sets routes: `/api/element-sets/:id/versions/1/submit`, `.../approve` (two informaticians when lint flags the set), `.../publish` (admin). `test/helpers.js` has `setup`, `client`, `reviewers`; `test/package-pathway-accept.test.js` lines 1 to 33 has `as`, `acceptSet`, `acceptPath`, `publishSet` to copy.
- G3a fixture: `test/fixtures/studio/dm-ckd-package-bundle.json` (15 artefacts: 10 elements, 3 pathways, 1 group, 1 terminology package).

## What to build (1 test file, no code change)
`test/studio-bundle-stage.test.js`, at most 130 lines, 8 cases. It runs the whole chain ONCE in `test.before` (stage, accept all 10 sets, one early pathway accept, publish the sets, accept the 3 pathways) and keeps the responses; each case asserts one thing. It uses the real fixture file, not a rebuilt bundle.

## Files to read (5)
This tracker; Studio `plan-chunks/01-core.md`; EMR `emr-plan-chunks/01-core.md`; EMR `test/package-pathway-accept.test.js` lines 1 to 33; EMR `test/helpers.js` (68 lines). Routes only by the ranges above.

## Tests (8 cases)
1 stage: 201, counts 15 artefacts, 10 elements ready, 3 pathways, 0 blockers; 13 `package_proposals` rows (10 set, 3 pathway), all ready. 2 staging the same file again is 409 `already_staged` with the same importId; a nurse is 403 and writes nothing. 3 the 10 set proposals accept (200 each): 10 draft sets, version 1, `source_checksum` equals the artefact checksum, creator is the doctor session user. 4 before any set is published, accepting `dm-ckd` is 409 `member_not_published` and names set slugs only. 5 after submit, approve and publish of all 10 sets, the 3 pathways accept (200): steps per pathway in layout order, `entry_form` and `contexts` stored, status draft. 6 accepting a pathway proposal twice is 409 `proposal_final`; accepting an accepted set again is 409. 7 audit: `import.package_stage` once, `import.package_accept` 10, `import.package_accept_pathway` 3, refusals logged, and no audit detail holds label text. 8 nothing was enabled: no rule row, no pathway version published, no `case` created; row counts for tables the import must not touch are 0.
Run: the new test, `package-staging`, `package-accept`, `package-pathway-accept`, `safety-routes`. Needs PostgreSQL (`TEST_DATABASE_URL`, a scratch database; it is wiped). At most 3 breakage checks: skip the early-accept refusal (case 4), accept a set twice (case 6), drop one audit call (case 7). Restore each.

## PostgreSQL in the session
The sandbox has no PostgreSQL. The build step tries `apt-get install postgresql` (archive.ubuntu.com is allowed) and a local scratch database. If that fails, the test is written but NOT run: the row stays `IN PROGRESS`, not `DONE` (protocol 12), and you run it with `TEST_DATABASE_URL`.

## Size guard
1 test file under 130 lines, no new route, migration or dependency. STOP and split (G3b1: cases 1 to 4; G3b2: cases 5 to 8) if over, or if any case needs an EMR code change.

## Safety notes
Content is demo (ED-2). Nothing is enabled or published beyond the sets the test itself publishes in a scratch database. Accepting does not submit, approve or publish; the test does those through the existing routes with different users (author is never the approver).

## Context impact
After this row the real Studio bundle is proven to enter the EMR through the real routes; G3c builds the case, envelope and run record on those pathways.
