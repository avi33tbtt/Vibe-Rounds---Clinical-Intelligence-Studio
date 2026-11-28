# Chunk D17: envelope carries the source artefact of imported sets and pathways

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D8 (DONE). Next: D18. Rules: ED-5 (artefact is source of truth), ED-11, ED-20 (native contract), ED-102 (new, below), Studio rules 5, 6, 9, 14; EMR `01-core.md` (envelope is read only, no identity, no narrative).

## Probe result (real files)
- `migrations/035_source_columns.sql`: `element_set_versions` and `pathway_versions` have `source_artefact_id`, `source_version`, `source_checksum` (all null or all set; checksum is 64 hex). D6 to D8 fill them for imported content.
- `context.js` lines 34 to 39: the pin queries select `a.id, s.slug, v.version, v.definition_json, a.state` (sets) and `ap.id, pw.slug, pv.version` (pathways). No source columns.
- `envelope.js` `uniq()` (lines 150 to 153) builds `applied.elements` and `applied.pathways` as `{ id, type, version }`; observation `provenance.origin` is `emr-enhancer/<slug>@<N>.0.0`.
- `contracts/context-envelope.schema.json` `$defs.appliedRef`: only `id, type, version`, `additionalProperties:false`, but `patternProperties ^x-` is allowed. So an `x-source` member is valid with NO contract change (the contract copy is pinned by `SOURCE.json`; do not edit it).
- Hand-made and built-in sets have null source columns. Their envelope must stay byte-identical (frozen fixtures `test/fixtures/envelope/` are never regenerated).

## What to build
1. `context.js`: add `v.source_artefact_id, v.source_version, v.source_checksum` to the sets query and `pv.source_artefact_id, pv.source_version, pv.source_checksum` to the pathways query. Nothing else changes (no new route, no migration).
2. `envelope.js` `uniq()`: when a row has `source_artefact_id`, its applied entry gets `'x-source': { artefactId, version, checksum }`; no `x-source` key at all otherwise. Re-check shape in the builder (id `^[a-z0-9][a-z0-9._-]{0,63}$`, version 1 to 64 chars, checksum `^[0-9a-f]{64}$`, all three present); anything else throws `EnvelopeError` (the route already maps it). The dedupe key stays `slug|version`; if two pins with the same key carry different sources, throw `EnvelopeError` (never merge silently).
3. Nothing about concepts or observations changes here. `concept.id` stays `<set>.<field>` (see Open point).

## Files to read
`envelope.js` lines 20 to 40 and 145 to 190; `context.js` lines 34 to 39 and 64 to 70; `test/envelope-versions.test.js` lines 1 to 40 (Ajv harness, frozen fixtures); `test/envelope.test.js` lines 1 to 25 (builder inputs).

## Files to change
Edit: `envelope.js` (about 10 lines), `context.js` (2 lines), `EMR_TASK_TRACKER.md` (mirror `ECO-D17`). New: `test/envelope-source.test.js`. Do not edit existing tests or fixtures.

## Tests (at most 8)
1. Imported set and pathway pins: `applied` entries carry `x-source` with the three values.
2. Built-in or hand-made pins (null columns): no `x-source` key; output deep-equals the result for the same input without source fields.
3. Envelope with `x-source` validates against the pinned schema (Ajv, as `envelope-versions`).
4. Frozen fixtures 0.1.0, 0.2.0, 0.3.0 still validate and `envelope-versions` and `envelope` tests stay green.
5. Partial source (id without checksum) throws `EnvelopeError`.
6. Bad checksum (uppercase, 63 chars) and hostile id (`<img>`) throw `EnvelopeError`; nothing is echoed into output.
7. Same slug and version with two different sources throws `EnvelopeError`.
8. Route case (needs `TEST_DATABASE_URL`, existing `context.test.js` harness): an imported pin shows `x-source` in `GET /api/cases/:id/context`; skip with a clear message if no database.
At most 3 breakage checks (drop the key, drop the checksum regex, drop the conflict throw). Run: new test, `envelope`, `envelope-versions`, `context` (DB), `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
2 small module edits (about 12 lines), 1 test. STOP and split if the contract file or an existing fixture must change.

## Safety notes
Source id, version and checksum are content identity, never patient data. The envelope still holds no identity, narrative or entered-in-error data. The checksum is shown, not verified here; verification happened at import (D5). Demo content (ED-2).

## Open point (not part of D17)
Envelope `concept.id` is `<set>.<field>`, not the element's local concept key, so a rule pack written for concept keys (D19, D20) would not match. Needs its own row (`D17a`, with a CCIS contract check) before D20. Say "split" or add it when D20 is reached.

## Context impact
Reads about 7 KB; adds about 4 KB.
