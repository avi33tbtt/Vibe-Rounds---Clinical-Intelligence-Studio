# Chunk C13: pathway package `ckd`

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: C8, C11 (DONE; C12 DONE too). Next: C14 (composed `dm-ckd`). Decisions: ED-71 (same shape as `dm`), ED-70 (stage kind `report`). No new decision expected.

## What to build
Folder `ccis/examples/ecosystem/` (exists). One pathway `ckd.pathway.json` written through the SDK by `scripts/build-ecosystem-ckd-pathway.js` (under 50 lines). It is the C12 script with the condition swapped: it imports `SPEC as BASE` and `ELEMENT_IDS as CORE_IDS` from `scripts/build-ecosystem-basic-emr.js` and `OUT`, `text` from `scripts/build-ecosystem-terms.js`; the three shared sections and the stage come from `BASE`, so nothing drifts and C14 merges cleanly. Layout only: no number, rule, band, stage cut-off or threshold.
- `manifest`: id `ckd`, name "Chronic kidney disease documentation", type `pathway`, version `0.1.0`, publisher "Synthetic test publisher", standard `0.2.0`, status `draft`, `references` the eight elements as `contextual-element`, version `0.1.0`.
- `scope`, `intendedUse`, `exclusions`: plain text for kidney disease documentation; information needed only; `intendedUse` contains "does not authorise" and never directs or recommends treatment. Exclusions: diagnosis, staging and severity grading, treatment choice; any product, quantity or amount of anything given; any limit on a value. Avoid the words band, target, threshold.
- `elements`: the six core elements plus `ckd.core` and `ckd.kidney-function`, each `range` `0.1.0`.
- `stages`: `BASE.stages` unchanged.
- `entryForm`: the three basic-emr sections unchanged, then a fourth section `ckd` ("Chronic kidney disease") with element items `ckd.core`, `ckd.kidney-function`, all fields, no `rowGroups`. Every element placed once.
- `contexts`: one, id `ckd`, label "Chronic kidney disease", elements the two ckd ids. `ckd` is in `KNOWN_CONTEXTS` (`ccis-validator-concept.js` line 7); the elements carry no field `contexts` (checked: `null`), so nothing can disagree (ED-67).
- No `analytics`, `rules`, `nodes`, `transitions`, `timing`.
Not in this row: `dm-ckd`, `htn`, element edits, eGFR stage lists or units (ED-2 review), publishing.

## Files to read
`scripts/build-ecosystem-dm-pathway.js` (whole, about 35 lines, the pattern); `test/ccis-ecosystem-dm-pathway.test.js` (whole, the pattern, change ids and labels only); `ccis/examples/ecosystem/ckd.core.element.json` and `ckd.kidney-function.element.json` field keys only (`ckdStage, ckdCause`; `egfr, creat, uacr`).

## Files to change
New: `scripts/build-ecosystem-ckd-pathway.js`, `ckd.pathway.json`, `test/ccis-ecosystem-ckd-pathway.test.js`. Earlier files untouched. Mirror row `ECO-C13` in the CCIS tracker.

## Tests (at most 8 cases)
Same eight as C12 with ids swapped: (1) clean validation with the eight elements known, no V5-036 to V5-047, V3-004, V3-005; (2) file equals script, SDK route equals file route; (3) manifest, references, ranges, one stage; (4) every element placed once, section ids unique, first three sections deep-equal `basic-emr`, fourth is `ckd`; (5) `contexts` is exactly the one context and holds both ckd elements; (6) in memory: absent element in a context gives V5-044, unknown context id V5-046, removed `ckd.core` V5-036; (7) no analytics, rules, nodes, transitions, timing, and `intendedUse` says "does not authorise"; (8) LF-only, sorted keys, synthetic, no band, target or threshold word.
Run these, `ccis-ecosystem-dm-pathway`, `ccis-ecosystem-basic-emr`, `ccis-sdk-pathway-form`, `ccis-validator-entryform`. At most 3 breakage checks (drop a placement, unknown context id, change a shared section label).

## Size guard
1 JSON, 1 script, 1 test. STOP and report if the validator refuses anything that passed in C12 (a CCIS finding).

## Safety notes
Layout and references only. The kidney wording, stage list and units still need the ED-2 clinician review before any use. Nothing is cleared for clinical use.

## Context impact
Reads about 7 KB; adds about 6 KB of files and 85 test lines.
