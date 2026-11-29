# Chunk G3a: Studio-built dm-ckd package bundle as an EMR test fixture (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F27d (DONE). Next: G3b. Native path only, no FHIR (ED-20). Target conventions: EMR `emr-plan-chunks/01-core.md` (own model is the record; unverified codes never leave as `Coding`; imported content is draft). Reason: ED-198.

## What exists
- The EMR parser `parsePackage(bundle)` in `package-import.js` (line 99 to 147; pure; returns `{ ok, proposals, pathways, conceptMap, blockers, counts, bundleHash }`). Tests `test/package-import.test.js` and `test/package-pathway.test.js` already load it.
- The EMR pins CCIS files by byte copy with a SOURCE file and a hash test: `contracts/SOURCE.json` and `test/contracts-pin.test.js` (cases 1 and 2 are the pattern to copy). Fixtures live under `test/fixtures/<area>/`.
- The G3 probe (ED-198): the real Studio file with the CCIS terminology package gives 14 or more artefacts, 10 elements ready, 3 pathways, 0 blockers.

## What to build (1 fixture, 1 MANIFEST, 1 test; no EMR code change)
1. Make the file once, outside the repo, with a scratch script that is NOT committed: take `downloads()` from Studio `test/run-bundle.test.js` (the F33c flow, one publish bundle), call `buildPackageBundle({ bundle, catalogue, terminology })` with the text of `ecosystem.local-terms.terminology-package.json` from CCIS (byte copy at the CCIS commit named in Studio `test/fixtures/ecosystem/MANIFEST.json`). Save `result.text`.
2. Commit it as `test/fixtures/studio/dm-ckd-package-bundle.json` (target under 200 KB; STOP and say so if larger).
3. `test/fixtures/studio/MANIFEST.json`: `note` banner, `source` (Studio repo URL), `studioCommit`, `ccisCommit`, `file`, `sha256` of the file bytes, expected `counts` (artefacts, elements, ready, pathways, blockers 0), and the pathway ids.
4. `test/studio-bundle-fixture.test.js`, at most 8 cases, pure, no database.

## Files to read (5)
This tracker; Studio `plan-chunks/01-core.md`; EMR `emr-plan-chunks/01-core.md`; EMR `test/contracts-pin.test.js` lines 1 to 25; EMR `package-import.js` lines 99 to 147 (use `sed -n`). Source files over 5 KB: grep and ranges only.

## Tests
1 file bytes match the MANIFEST SHA-256 (no hand edit). 2 MANIFEST lists exactly the one file and has both commits and the banner. 3 `parsePackage` gives `ok`, 0 blockers, 3 pathways, 10 elements all ready, counts equal the MANIFEST. 4 every pathway names only elements the bundle holds (`conceptMap` has no blocker). 5 one flipped byte in an artefact makes `parsePackage` report a checksum blocker (mutate a copy in memory). 6 the file holds one `terminology-package` and no artefact of another unknown type. 7 the bundle has no FHIR resource: no `resourceType` key anywhere in the parsed JSON (ED-20). 8 hostile-string guard: a copy with `<img onerror>` in a label is refused or its text is never kept as markup (use what the D5 tests already assert; add no new rule).
Run: the new test, `package-import`, `package-pathway`, `contracts-pin`. At most 3 breakage checks: change one byte of the fixture (case 1), drop the terminology artefact (case 3), add a `resourceType` key (case 7). Restore each.

## Size guard
1 fixture, 1 MANIFEST, 1 test (about 90 lines). If the fixture is over 200 KB or a case needs a code change in `package-import.js`, STOP and add a row (`G3a1`). Do not edit EMR code or the existing tests.

## Safety notes
The fixture is demo content (ED-2): no clinical owner has reviewed it. No rule or threshold is enabled. Nothing is read from a database. Studio does not change.

## Delivery
Zip folders `repo-emr/` (the three new files, `DECISIONS.md` only if an `ED-` row is needed, `CHANGELOG.md` line if the repo has one) and `repo-studio/` (tracker). Mirror rule: add one `DONE` row `ECO-G3a` to `EMR_TASK_TRACKER.md` (plan file `(Studio tracker)`). One EMR change in flight: pull before extracting, push before G3b.

## Context impact
After this row the EMR repo holds a Studio-made file that its own parser accepts with 0 blockers, so G3b can stage it through the real routes.
