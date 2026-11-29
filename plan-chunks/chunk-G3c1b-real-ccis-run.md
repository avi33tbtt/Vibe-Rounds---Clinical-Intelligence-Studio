# Chunk G3c1b: the real CCIS CLI run on a real EMR export, record imported and acknowledged (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: G3c1a (DONE). Next: G3d. Native path only, no FHIR (ED-20). Parent: `chunk-G3c1-real-ccis-run-split.md`. CCIS is run as a child process from a checkout (`CCIS_PATH`); nothing in CCIS changes.

## Probe (2026-11-30, nothing written in any repo)
I entered the 8 observations of the hand-written fixture (`ccis/fixtures/ecosystem/dm-ckd-acceptance/case.envelope.json`: hr, bp-sys, bp-dia, glu, hba1c twice, egfr, creat, same values, units and instants) on a case on the imported `dm-ckd`, exported the envelope, mapped it with `mapStudioEnvelope`, and ran
`node ccis-cli.js run --market market-ecosystem --pathway dm-ckd --envelope <mapped> --out <rec> --at 2026-03-10T12:00:00Z --params <expected.parameters>`.
Result: exit 0, status `completed`, 15 results, and **0 of 15 differ** from `case.expected.json` under the rule of CCIS `scripts/accept.js` lines 55 to 63. The real record validates against the EMR `run-record.schema.json` with `x-envelopeSha256` added, and it carries the case ref in `snapshot.case.ref` (copied from the envelope). So the row fits one build (ED-204).

## What to build (1 script, 1 test, 1 test helper)
1. `scripts/studio-ccis-run.js`, at most 80 lines: `runStudioCcis({ envelopeFile, bundleFile, ccisPath, outDir, at, paramsFile, market, pathway })`.
   - Reads the exported envelope bytes, takes their SHA-256, maps with `mapStudioEnvelope`, writes the mapped copy to `outDir` (the export file is never changed).
   - Runs the ecosystem form of the CLI as `execFile(process.execPath, ...)`: no shell, `env` is `PATH` only, a timeout, `cwd` is `ccisPath`. Same checks as `runCcis` in `demo-bridge.js` lines 38 to 60 (the `at` pattern is copied with a comment: `AT` is not exported there; do not edit `demo-bridge.js`).
   - Reads the raw record, sets `x-envelopeSha256`, writes `<outDir>/run-record-…json`, returns `{ recordPath, record, status, envelopeSha256 }`. Errors: exit code and the first stderr line, never a path or a value.
2. `test/studio-chain.js`, at most 45 lines: the shared chain (stage, accept, publish, open a case, enter observations, export), moved out of `studio-map.test.js` lines 22 to 47 by copy. Older tests stay as they are.
3. `test/studio-ccis-run.test.js`, at most 130 lines, 8 cases. Needs PostgreSQL (`TEST_DATABASE_URL`); cases 2 to 8 are skipped without `CCIS_PATH` (a CCIS checkout with `market-ecosystem/`); the skip is printed, not silent.

## Files to read (5)
This tracker; Studio `plan-chunks/01-core.md`; EMR `emr-plan-chunks/01-core.md`; `scripts/demo-bridge.js` lines 38 to 70; `test/studio-map.test.js` lines 22 to 47.

## Tests (8 cases)
1. Arguments refused with no path in the message: a bad `at`, a missing `ccisPath`, a folder without `ccis-cli.js`, a bundle file missing an element (mapping error passes through by code).
2. The 8 fixture observations on a `dm-ckd` case: real run, status `completed`, 15 results.
3. Every row of `case.expected.json` (CCIS rule: `label`, `state` or `value.amount`) matches: 0 differ. Time and parameters come from that file; its parameters are test-only placeholders, not clinical values (ED-2).
4. Two runs on the same export give identical record bytes.
5. The export file is unchanged: its hash equals `x-envelopeSha256` and the `context_exports` row.
6. Import with `importRun`: 201, imported by doctor1, the stored record equals the file; the same file again is `alreadyImported`; acknowledge 201; read back.
7. Audit: `context.export`, `ccis.import`, `ccis.ack` only; no observation value in any detail.
8. Difference report (ED-150): the mapped envelope against the hand-written one, concept id, kind, value, unit and effective instant per observation (sorted by concept and instant) are equal; `id`, `recorded`, `provenance` and `x-emr` differ. The test lists the differing member names and asserts that list.
Run: the new test, `studio-map`, `studio-bundle-run`, `ccis-runs`, `demo-e2e`, with `CCIS_PATH` set. At most 3 breakage checks: a wrong `at` (case 3), no `x-envelopeSha256` (case 6), no `--params` (case 3). Restore each.

## Size guard
Script under 80 lines, helper under 45, test under 130; no route, migration, dependency, or edit to `demo-bridge.js`, `studio-map.js` or CCIS. STOP and split if the difference report needs more than one case.

## Safety notes
Content is demo (ED-2). The run uses CCIS test-only parameters; no rule is enabled and nothing clinical is claimed. Errors name ids and exit codes only. The record on the EMR side is data to display; the EMR still never acts on it.
