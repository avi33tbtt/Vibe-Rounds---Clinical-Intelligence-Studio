# Chunk D19d: pin an accepted rule pack to a published pathway version (first half of tracker D19d)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19b, D19c (DONE). Next: D19e, then D20. Rules: ED-6, ED-107, ED-111 to ED-113 (new), Studio rules 5, 6, 9, 13; EMR `01-core.md`.

## Split (rule 6)
Two jobs: pin with the concept check, and approval plus reads. D19d = pin only. New row **D19e** = approve or reject a pin, two read routes, "approved" as a derived state. D20 then needs D19e. Both tables are append-only (ED-113).

## Probe result (real files, 2026-11-29)
- `rule_packs` (038) holds `pack` (jsonb), source columns, `created_by` (the accepter). `pathway_versions` has `status` (`published` is final), source columns, and ordered `pathway_version_steps` to exact `element_set_versions`; each set version keeps fields in `definition_json->'fields'`, each with `id` and optional `concept` (ED-9).
- The "pathway's concept map" is not stored: it is the `concept` values of those fields (as D14, `observations.js` line 305).
- Reviewer rule today (`review.js`, migration 009): role `informatician`, never the author or submitter. Used in D19e.
- A pack's `scope.pathways` entries are `{ id, type, version }` of a pathway artefact. An imported pathway version carries the same two in `source_artefact_id` and `source_version`. Next migration: **039**.

## What to build
1. `migrations/039_rule_pack_pins.sql`: `rule_pack_pins` (id, `rule_pack_id` FK, `pathway_version_id` FK, `concepts` jsonb array of the checked keys, `created_by` FK, `created_at`, unique on the two ids). Insert trigger: the pathway version must be `published` with source columns. UPDATE, DELETE, TRUNCATE refused by `forbid_change`; emr_app has SELECT and INSERT only. A pin is not an approval (ED-113).
2. `rule-pack-pin-check.js` (pure, at most 50 lines): `checkPin({ pack, pathway: { artefactId, version }, fieldConcepts })` returns `{ ok: true, concepts }` or `{ ok: false, code, concepts }` with code `scope_mismatch` (no `scope.pathways` entry with that id and version) or `concept_not_in_pathway` (an input concept no field carries; at most 20 plain keys listed). Every `inputs[].concept` is checked, including `read: all`. Pure (ED-112).
3. `rule-pack-pin.js` (at most 100 lines, `mountRulePackPin(app, pool)`): `POST /api/rule-packs/:id/pins`, guards `import:write` and `sets:write`, body `{ pathwayVersionId }` only. In one transaction: read the pathway version (404 unknown, 409 `not_published`, 409 `no_source` for a hand-made pathway); read the member set versions' field concepts; run `checkPin` (409 with its code); 409 `already_pinned`; insert; audit `rule_pack.pin` (ids and counts only; refusals `rule_pack.pin_refused`). Response `{ pinId }`. No read route (D19e).
4. Small edits: `app.js`, `test/safety-routes.test.js` (matrix row, audit case), `test/safety-data.test.js` (list `rule_pack_pins`), `EMR_TASK_TRACKER.md` (mirror `ECO-D19d`).

## Files to read at build
`rule-pack-accept.js` lines 18 to 55 (route pattern); `observations.js` lines 303 to 306 (concept query); `test/package-pathway-accept.test.js` lines 8 to 40 and 106 to 113 (fixture: published sets, pathway accepted and published); `test/rule-pack-accept.test.js` lines 20 to 45 (pack fixture).

## Tests (new `test/rule-pack-pin.test.js`, at most 8, PostgreSQL)
1 pin: row has the sorted checked concepts, creator is the session user. 2 another pathway or version in scope: `scope_mismatch`. 3 an input concept no member field carries: `concept_not_in_pathway`, key listed, no row. 4 a draft pathway version: `not_published`; a hand-made published pathway: `no_source`. 5 the same pin twice: `already_pinned`. 6 unknown pack or pathway 404; extra field 400 (a body naming a user); nurse 403; signed out 401. 7 pure: `checkPin` ignores fields without a concept, lists at most 20 keys, echoes no non-plain key. 8 database: no UPDATE, DELETE or TRUNCATE; emr_app has SELECT and INSERT only; the trigger refuses an unpublished version.
At most 3 breakage checks (drop the scope check, drop the concept check, put the concept list in the audit). Run: the new test, `rule-pack-accept`, `package-pathway-accept`, `safety-routes`, `safety-data`, `safety-migrations`. Old baseline failures are named, not fixed.

## Size guard
1 migration, 2 modules, 1 test, plus the small edits. STOP and split if the routes file passes 100 lines.

## Safety notes
Synthetic demo content (ED-2). Pinning enables no parameter and runs nothing; D19e approves, D20 reads.


## Decisions (added to `DECISIONS.md` with this chunk)
ED-111: D19d is split: pin is D19d, approval and reads are D19e; D20 needs D19e. ED-112: a pack matches a pathway by artefact id and version (`scope.pathways` against the pathway version's source columns), and every input concept must be a `concept` of a field of a member set version; a hand-made pathway cannot be pinned. ED-113: pin and review are two append-only tables with no UPDATE grant; "approved" is derived in D19e (one informatician decision per pin, never the pin's creator or the pack's accepter).
