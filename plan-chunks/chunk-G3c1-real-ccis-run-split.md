# Chunk G3c1: a real CCIS CLI run on the imported Studio pathway, split (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: G3c (DONE). Next: G3d. Native path only, no FHIR (ED-20). Repos read: Studio, EMR; CCIS only to read the CLI usage and one fixture header (read-only).

## Probe (2026-11-30, read-only; envelope taken from the G3c chain)
- Real envelope (version 0.1.0, 10 elements, pathway `dm-ckd`): EMR ids are slugs and whole versions (`core-vitals` 1.0.0, `dm-ckd` 1.0.0). Each item carries `x-source` = the bundle artefact id and version (`core.vitals` 0.1.0). The CCIS-native fixture (`ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json`) uses exactly those artefact ids and versions. So the applied part maps from `x-source`, with no hand table.
- Observation concepts are `<seg(slug)>.<seg(field_key)>` (`envelope.js` line 129), for example `core-vitals.bp-sys`. CCIS uses `<artefact id>.<field key>` (`core.vitals.hr`; the field key is camelCase, `bpSys`). The bundle element fields hold both: `key` (`bpSys`) and `x-emrFieldId` (`bp_sys`). So the observation map can be built from the same bundle file the EMR imported.
- `scripts/demo-map.js` maps only the snake slice and throws on anything else (ED-201). `runCcis` in `demo-bridge.js` calls the demo CLI form (`run --envelope --out --at`), which reads no market. The ecosystem form is `run --market <dir> --pathway dm-ckd --envelope <f> --out <f> --at <time> --params <f>` (CCIS `scripts/accept.js` lines 38 to 40); the market is CCIS `market-ecosystem/`, the time and params come from `case.expected.json`.
- The hand-written fixture holds kinds `integer` and `quantity` only. An EMR observation of another kind (code, text, time) has no proven mapping yet.

## Split (each its own chunk file and "do next")
- **G3c1a** (EMR, pure): `scripts/studio-map.js`. `buildMap(bundleFile)` reads the Studio package bundle and returns element and field tables (EMR slug and field key to CCIS id and key, version pairs from `x-source`). `mapStudioEnvelope(envelope, map)` returns a mapped copy for the CLI: applied ids and versions from `x-source`, observation concept ids from the tables, kinds `integer`, `decimal` and `quantity` carried as they are, anything else (a code, text or time kind, an unknown slug or field, a missing `x-source`) refused with the id only, never a value. Input never changed. Test: at most 8 cases, a real envelope with a few observations entered through the real routes (numeric fields only) plus hostile ids. No CLI.
- **G3c1b** (EMR, script and test): `runStudioCcis({ envelopeFile, bundleFile, ccisPath, outDir, at, params })`: map, run the ecosystem CLI form as a child process (no shell, no network, `PATH` only, as `runCcis`), stamp `x-envelopeSha256` as `demo-bridge` does, import through `importRun`, acknowledge. Compare the record with the CCIS `case.expected.json` only where the EMR case holds the same values as the fixture; otherwise check status `completed` and that every output id belongs to the pathway. Say in the notes how the real export differs from the hand-written envelope (ED-150). Test skips without `CCIS_PATH`.

## Files to read per sub-row (5 at most)
This tracker; Studio `plan-chunks/01-core.md`; EMR `emr-plan-chunks/01-core.md`; EMR `envelope.js` lines 105 to 150; the sub-row chunk file. G3c1b also reads `scripts/demo-bridge.js` lines 38 to 70 and CCIS `scripts/accept.js` lines 38 to 60.

## Size guard
G3c1a: 1 module under 90 lines, 1 test under 130 lines. G3c1b: 1 script edit or new file under 80 lines, 1 test. No route, migration or dependency. STOP and split again if a mapping needs a code or select value table (value sets): refuse those kinds instead and add a row.

## Safety notes
Content is demo (ED-2). Nothing is guessed: an unknown id or kind is refused, never mapped by label similarity (core rule 5). Errors name ids only. The mapped file is a separate copy; the exported envelope bytes stay unchanged and hashed.
