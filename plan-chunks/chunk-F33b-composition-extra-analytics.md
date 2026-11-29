# Chunk F33b: extra analytics on the composed pathway (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F33a (DONE). Next: F33c. Decision: ED-190 (working choice below). Found in the F33 probe (ED-188, point 3).

## Why
CCIS built `dm-ckd` with one analytics package that no source pathway lists (`dm-ckd.paired-renal-glycaemic-documentation`, optional, range `^0.1.0`) through the `extraAnalytics` input of `composePathway`. `composeAll` passes none, so the references and the `analytics` list differ. The author must be able to add such a package to a composition.

## What to build (1 module edit, 1 test)
Edit `src/composition.js` (123 lines, guard 160):
- `newComposition()` gains `extraAnalytics: []`.
- `addExtraAnalytics(c, doc, requirement = 'optional', range)`: `doc` is an artefact of type `analytics-package` with manifest id and version; `requirement` is `optional` or `required`; `range` is text, default the bare version (ED-168). Refused with C-002 (`refuse(c, 1)`) for a wrong type, a missing id or version, an unknown requirement, an empty range, or an id already added. Stores `{ ref: { id, range }, requirement, version }`, kept sorted by id.
- `removeExtraAnalytics(c, id)`: refused with C-002 when the id is not there.
- `composeAll` passes `extraAnalytics` to `composePathway` as `{ ref: { id, range, type: 'analytics-package' }, requirement, version }`. CCIS decides conflicts (`analytics-conflict`, a note when required wins); the Studio shows them as it shows other blockers and notes.
ED-190 (working choice): the composition stores only the reference (id, range, version, requirement), never the package body, so nothing is copied (rule 5). The author gives the range; the default is the exact version, as for a pathway form (ED-168). A package is not checked for static fit here: that check (F20) needs one pathway form and a later row can add it for compositions.
Not in this row: the view control, the static fit report, the standard version (ED-188 point 1).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/composition.js` lines 28 to 40 and 85 to 123; `test/composition-stages.test.js` lines 1 to 30 (helpers to reuse); `vendor/ccis/ccis-compose-pathway.js` lines 96 to 106.

## Files to change
Edit `src/composition.js`; new `test/composition-analytics.test.js` (at most 8 cases); `CHANGELOG.md`; tracker rows; `DECISIONS.md` (ED-190). Rebuild `index.html` (`npm run build`, then `build:check`); the page bundles `composition.js`.

## Tests (at most 8 cases)
1. New composition has `extraAnalytics: []`; a good package is added with the bare version as range and `optional`.
2. Range and `required` given by the author are kept; entries stay sorted by id.
3. Refused with C-002, state unchanged: wrong type, no id, unknown requirement, empty range, the same id twice.
4. `removeExtraAnalytics` removes one; an unknown id is refused.
5. `composeAll` lists the package in the pathway `references` (type `analytics-package`) and in `analytics` with its requirement and range.
6. A package already listed by a source pathway with another range gives an `analytics-conflict` blocker (CCIS), pathway not ok.
7. The same id required in one place and optional in the other stays required and gives a note.
8. Canonical and repeatable (two runs, equal bytes); the composition is frozen and the supplied package is not changed.

Run the new test, `composition-stages`, `composition`, `composition-pathway`, `composition-view`, `composition-mount`, `wire-composition`, `source-sweep`, then `node --test` and `npm run build:check`. At most 3 breakage checks: do not pass `extraAnalytics` to CCIS; drop the duplicate-id refusal; drop the sort. Restore each.

## Size guard
About 14 lines added to the module, one test about 90 lines. STOP and split if an older test needs more than a one-line change.

## Safety notes
References only; the analytics body is never copied. Ids are untrusted text: refusals use fixed sentences and never quote a value. No clinical content, no FHIR.

## Context impact
F33c needs this to reach CCIS's `dm-ckd` bytes (with the standard version from ED-188).
