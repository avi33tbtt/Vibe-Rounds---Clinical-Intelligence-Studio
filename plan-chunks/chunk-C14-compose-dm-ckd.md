# Chunk C14: composed pathway `dm-ckd`

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: C12, C13, B8, B8a (all DONE). Next: C15 (market-build). Decision: ED-72 (new, working choice below). ED-70, ED-71 apply.

## Probe result (run before writing this chunk, real files)
`conflictReport([dm, ckd], the ten elements)` gives `sharedElements` = the six core elements in first-seen order, `concepts` = `[]`, `blockers` = `[]`. `composeGroup` is `ok`, `ready`, ten members, zero shared concepts. `composePathway` is `ok`, sections `history, examination, assessment, diabetes, ckd`, no notes, the two contexts kept, references `dm-ckd.group, dm, ckd`. So the hand-calculated expected result is small and exact; the fixture states it.

## What to build
Folder `ccis/examples/ecosystem/`. Script `scripts/build-ecosystem-dm-ckd.js` (under 60 lines) loads the ten element files plus `dm.pathway.json` and `ckd.pathway.json`, calls `composeGroup` then `composePathway`, and writes `dm-ckd.group.json` and `dm-ckd.pathway.json` (the `bytes` of each, canonical, LF). Exports `build()` returning `{ report, group, pathway }` so the test can call it. Author text is fixed in the script:
- Group manifest: id `dm-ckd.group`, name "Diabetes and kidney disease elements", version `0.1.0`, publisher "Synthetic test publisher", standardVersion `0.2.0`. Intent and provenance: demo composition text, synthetic only, no treatment choice (copy the wording of the B8 test).
- Pathway manifest: id `dm-ckd`, name "Diabetes and kidney disease documentation", version `0.1.0`, same publisher. `scope`, `intendedUse` (contains "does not authorise"), `exclusions` as in `dm`; `stages` from `dm.pathway.json` unchanged.
- No choices (no shared concept). No analytics, rules, nodes.
Fixture `ccis/fixtures/ecosystem/dm-ckd.conflict-report.expected.json`: written by hand, not by the script: `sharedElements` (the six ids), `concepts: []`, `blockers: []`. ED-72 (working choice): the report is compared to a hand-written file, so a change in matching shows as a test failure. Finding to record, not to fix: dm and ckd share no concept today (no creatinine or blood pressure overlap), so the group is a list of members only; a later content row may add a shared concept.
Not in this row: publishing (C15), `htn`, element edits, analytics or rules.

## Files to read
`ccis-compose-group.js` lines 18 to 24 (done here); `scripts/build-ecosystem-ckd-pathway.js` (pattern for loading and writing); `test/ccis-compose-group.test.js` lines 1 to 25 (pattern).

## Files to change
New: `scripts/build-ecosystem-dm-ckd.js`, `dm-ckd.group.json`, `dm-ckd.pathway.json`, the fixture, `test/ccis-ecosystem-dm-ckd.test.js`. Mirror row `ECO-C14` in the CCIS tracker. Earlier files untouched.

## Tests (at most 8 cases)
1. The report equals the fixture (deep equal).
2. Group and pathway files equal the script output; group validates with no error (`known`: the ten elements).
3. Pathway validates with no error and no V5-036 to V5-047 (`known`: group, dm, ckd, ten elements).
4. Members are the ten element ids, six marked `required: true`, four `false`; `sharedConcepts` is empty.
5. Pathway: references are group, dm, ckd; sections are the five ids; contexts are the two; every element placed once; first three sections equal `basic-emr`.
6. Byte determinism: two builds equal; reversed `elements` input gives equal bytes.
7. In memory: removing `ckd.core` from the supplied elements gives blocker `missing-element`; empty `scope` gives `missing-text`.
8. LF-only, sorted keys, synthetic, no band, target or threshold word.
Run these, `ccis-compose-group`, `ccis-compose-pathway`, `ccis-compose` and the C12 and C13 tests. At most 3 breakage checks (change a fixture id, drop a ckd element, change a shared section label in one source).

## Size guard
1 script, 2 JSON, 1 fixture, 1 test. STOP and report if composition gives a blocker, a note, or a validator error that the probe did not (a CCIS finding).

## Safety notes
Layout and references only; nothing is copied or generated clinically. Wording needs the ED-2 clinician review. Nothing is cleared for clinical use.

## Context impact
Reads about 6 KB; adds about 9 KB of files and 90 test lines.
