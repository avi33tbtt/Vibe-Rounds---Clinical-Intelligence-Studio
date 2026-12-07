# Chunk L1a: `relationship-set` schema (written 2026-12-07, docs only; build after owner approval)

_Phase L, CCIS repo. Needs nothing. Implements PLAN.md Section 5 as a **new artefact type**, additive like `element-group` (chunk 4.5c, the model to copy). Schema only: endpoint resolution is L1b, the SDK is L1c, publishing is L3. Standard amendment **A-021** (CHANGELOG) needs your approval with this chunk._

**Core rules:** attach CCIS `plan-chunks/01-core.md`. Native CCIS only (ED-20), no FHIR.

**Read only (5 files):** `ccis/schemas/element-group.schema.json` (style to copy, head and `$defs`); `ccis/schemas/element.schema.json` (lines 75-80 `$defs.key`, line 46 intra-element `relationships`, left unchanged); `ccis/schemas/manifest.schema.json` (line 102, `artefactType` enum, and `reference`); `scripts/build-validators.js` (line 10, `names` map); `test/ccis-element-group-schema.test.js` (test style).

## Build
1. `ccis/schemas/relationship-set.schema.json` (draft 2020-12, `$id` `https://ccis.invalid/schemas/relationship-set.schema.json`, closed objects, `^x-` allowed). Required: `manifest` (type const `relationship-set`), `relations`, `provenance` (copy from element). `relations`: array, min 1, each:
   - `id` (pattern `^REL-[A-Za-z0-9-]{1,40}$`, unique checked in L1b), `relation` enum: `requires`, `suggests`, `measures`, `associated-with`, `precedes`, `contraindicates`, `part-of`, `uses`, `reports-on`.
   - `from`, `to`: `{ type, id, version }`; `type` enum `contextual-element`, `element-group`, `pathway`, `analytics-package`; `version` an exact semver (no range, no `latest`), as pins elsewhere.
   - `priority` integer 0 to 100; `confidence` enum `low`, `moderate`, `high`.
   - `origin` enum `derived`, `human`; `reviewStatus` enum `unreviewed`, `reviewed`. **Schema rule (if/then):** `origin: derived` forces `reviewStatus: unreviewed`.
   - `context` (optional): `conditions` array (max 4) of `{ element, is }`, `element` a key like `$defs.key`, `is` the eight state tests of `decision-node.schema.json` line 57. **No numbers, units or thresholds** (D-018, D-388).
   - `rationale` (string, max 280, required when `origin` is `human`), `evidence` (optional array max 5 of `{ source, note }`, strings max 200).
   - No member can hold an action, order, dose or diagnosis; the set carries a `notice` string const: "Suggestions for authors and clinicians to consider. Not a diagnostic rule. Not clinically validated."
2. `manifest.schema.json`: add `relationship-set` to the `artefactType` enum (one word).
3. `scripts/build-validators.js`: add `relationshipSet: 'relationship-set'` to `names`; run it; rebuild the page if `index.html` changes (`node scripts/build-app.js`, then `--check`). `TYPE_TO_SCHEMA` in `ccis-validator.js` (line 315) is NOT touched here (L1b).
4. `ccis/schemas/README.md`: one table row.
5. Fixtures: `ccis/fixtures/schemas/relationship-set-good.json` (3 relations: a `derived` `uses`, a `human` `suggests` with a context condition, a `human` `requires`; all synthetic: Fever, Temperature, a fever work-up pathway; labelled demo).

## Test: `test/ccis-relationship-set-schema.test.js` (at most 8 cases)
1. The good fixture passes. 2. `derived` with `reviewed` fails. 3. `human` without `rationale` fails. 4. A `from.version` range or missing version fails. 5. A `context` condition with a number or unit member fails; an `is` outside the eight tests fails. 6. Unknown `relation` or `confidence` fails; an `x-` member passes. 7. `type` other than `relationship-set` fails; wrong notice fails. 8. Existing artefacts unaffected: the diabetes and CKD element files still validate.

**Done when:** that test plus `ccis-element-group-schema.test.js` and the element tests pass; `build-app.js --check` matches. Two breakages each seen failing then restored: (a) drop the derived-forces-unreviewed rule (case 2 fails); (b) allow free `is` (case 5 fails). Mirror row `ECO-L1a` in the CCIS tracker.

**Size guard:** 1 schema (expect under 5 KB), 1 fixture, 1 test (8 cases), 3 small edits, regenerated validators and page. No module.

**Safety:** all example content synthetic and labelled; no clinical claim; the Fever, Temperature, work-up example is a shape demo only (ED-2).

**Open point for you (answer with your approval):** version in endpoints exact only (recommended, matches pins) or also ranges.
