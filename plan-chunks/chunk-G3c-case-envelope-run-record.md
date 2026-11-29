# Chunk G3c: case on the imported pathway, envelope export, run record import, acknowledge (EMR repo)

Prototype. Synthetic data only. Not for clinical use. Needs: G3b (DONE). Next: G3c1, then G3d. Native path only, no FHIR (ED-20).

## Probe finding (2026-11-30, read-only)
`scripts/demo-map.js` (45 lines) knows ONLY the snake demo slice (`ELEMENT`, `PATHWAY`, `VERSION`, `PREFIX_EMR`; it throws on any other id). So `runDemo` and `runCcis` in `scripts/demo-bridge.js` cannot take a real `dm-ckd` envelope. A real CCIS CLI run on the Studio pathway needs a general mapping. That is a separate, larger row: **G3c1**. G3c stays on what already works: the stub record path of `test/demo-e2e.test.js` (ED-201).

## What exists (no route change needed)
- `POST /api/pathways/:id/versions/:version/publish` (`pathways.js` 175 to 200, `sets:publish`): draft to published, needs published member sets.
- `POST /api/cases/:id/applied-pathways` (`pathways.js` 203 to 235, `cases:write`): body `{ pathwayId, version }`, pins the sets, 201.
- `GET /api/cases/:id/context` (`context.js` 17 to 50, `context:read`, needs `contextSecret` of 32+ characters in `setup`): envelope bytes, hashed into `context_exports`.
- `POST /api/cases/:id/ccis-runs` (`ccis-runs.js` 56), `GET .../ccis-runs` (104), `POST /api/ccis-runs/:id/ack` (112).
- `scripts/demo-bridge.js`: `exportEnvelope` (lines 19 to 36) and `importRun` (88 to 99) work on any case. Reuse them; do not copy them.
- `test/ccis-helpers.js`: `runRecord({ ref, sha }, edit)` makes a valid record.
- `test/studio-bundle-stage.test.js` lines 18 to 40: the chain to copy (stage, accept sets, publish sets, accept pathways).

## What to build (1 script, 1 test)
1. `scripts/studio-bundle-run.js`, at most 90 lines, pure exports plus a small CLI like `demo-bridge.js`:
   - `publishPathway({ admin, pathwayId, version })`: publish one accepted pathway draft; returns the response; throws with the error code only.
   - `openCase({ doctor, pathwayId, version, title })`: patient (synthetic name and MRN passed in), case, apply the pathway; returns `{ caseId, appliedSetIds }`.
   - `runWithRecord({ base, username, password, caseId, outDir, recordFile })`: `exportEnvelope`, then `importRun` of the given record file, after setting `x-envelopeSha256` to the export hash (the file is written to `outDir`, never edited in place). Returns the export, the run id and `alreadyImported`.
   - CLI: `node scripts/studio-bundle-run.js <case id> <record file>`.
2. `test/studio-bundle-run.test.js`, at most 130 lines, 8 cases. `test.before` repeats the G3b chain ONCE (copy lines 18 to 40; it is a fixture, not a rebuild), publishes `dm-ckd` and opens one case, then exports, imports and acknowledges.

## Files to read (5)
This tracker; Studio `plan-chunks/01-core.md`; EMR `emr-plan-chunks/01-core.md`; EMR `test/studio-bundle-stage.test.js` lines 1 to 40; EMR `test/demo-e2e.test.js` lines 1 to 40. 

## Tests (8 cases)
1. Publish `dm-ckd` (admin, 200); the draft stays draft for a doctor (403 on publish).
2. Apply to a new case: 201; applied sets equal the pathway's 10 or fewer member sets; a second apply is 409 `nothing_to_apply`.
3. Envelope export: 200; `applied.pathways` holds `dm-ckd` with the source checksum of the bundle artefact; `applied.elements` match the applied sets; no patient name or MRN in the bytes.
4. The export is logged: one `context_exports` row whose hash equals the SHA-256 of the file on disk.
5. Import of `run-record-good-completed.json` made with `runRecord`: 201, `imported_by` doctor1, `run_record['x-envelopeSha256']` equals the export hash; the same record again is 200 `alreadyImported`.
6. A record naming another case's ref, or a stale hash, is refused (use the existing 4xx the route gives); nothing is stored.
7. Acknowledge: 201, person from the session; a second ack by the same person is 409; read back shows one ack.
8. Audit: `case.pathway_apply`, `context.export`, `ccis.import`, `ccis.ack` in order; no audit detail holds the note text or a label. The test states, in a comment and an assertion on the record's `id`, that the record is a CCIS fixture, not a real CLI run on this envelope (G3c1).
Run: the new test, `demo-e2e`, `ccis-runs`, `pathways`, `safety-routes`. Needs PostgreSQL (`TEST_DATABASE_URL`, scratch database, wiped). At most 3 breakage checks: skip the publish (case 1, apply must then fail with `not_published`), drop the `x-envelopeSha256` set (case 5), drop one audit call (case 8). Restore each.

## Size guard
1 script under 90 lines, 1 test under 130 lines, no route, migration or dependency. STOP and split if a case needs an EMR code change, or if the chain in `test.before` pushes the test over 130 lines (then move the chain to a shared helper in a new row first).

## Safety notes
Content is demo (ED-2). No rule is enabled, nothing is published beyond what the test publishes in a scratch database. The chain uses different users as G3b. The record is a CCIS fixture with a synthetic id; the row says so and never claims a real CCIS result on the Studio pathway.

