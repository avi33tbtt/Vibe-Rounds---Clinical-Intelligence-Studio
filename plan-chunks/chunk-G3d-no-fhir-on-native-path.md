# Chunk G3d: no FHIR on the native path (EMR repo)

Row G3d. Needs G3c (DONE). Docs only in this step: this file is the plan. The next "do next" builds it.
Prototype. Synthetic data only. Not for clinical use. Rule: ED-20 (native and direct; FHIR is an external export, phase H).

## What to build

ONE test file in the EMR repo, `test/studio-no-fhir.test.js` (at most 8 cases, about 90 lines). No code change, no migration, no dependency. If a case finds FHIR on the path, STOP and report it; do not fix inside this row (add a new row).

The test proves three things about the G3a to G3c path (Studio bundle in, case, envelope out, CCIS record in, acknowledge):
1. **Data has no FHIR shape.** The Studio bundle fixture, the exported envelope, the mapped CCIS envelope and the run record contain no `resourceType` key at any depth, and no string value starting with `http://hl7.org/fhir` or `https://hl7.org/fhir`.
2. **Code does not reach FHIR.** The scripts on the path (`scripts/studio-bundle-run.js`, `scripts/studio-map.js`, `scripts/studio-ccis-run.js`, `scripts/demo-bridge.js`, `scripts/demo-map.js`) do not require `fhir-*.js`, `sdc.js` or `questionnaire-import.js`, and contain no `Questionnaire` or `Bundle` resource literal.
3. **The running chain does not call FHIR.** While the chain runs, every request is recorded and none goes to a FHIR route, a Questionnaire route or an external terminology host.

## Files to read (line ranges only)

- `test/studio-chain.js` (33 lines): `buildChain(env, { obs, outDir, name, mrn })` returns `{ doctor, caseId, exp, PW }`. Reuse it; do not copy it.
- `test/studio-bundle-run.test.js` lines 1 to 40: setup and teardown pattern (`setup`, `client`, `importRun`, temp folder).
- `test/studio-ccis-run.test.js` lines 1 to 45: how a real CLI run is skipped without `CCIS_PATH`.
- `test/helpers.js` lines 31 to 40: the client calls global `fetch`; the app server runs in the same process.
- `app.js` line 87 (`DEFAULT_TX_HOST`) and lines 150 to 155 (`/sdc.js` route): the only FHIR touchpoints seen in the app entry. Use `grep -n` for any others.

## Method

- **Request log.** Wrap `globalThis.fetch` before `setup()`: push each URL into a list, then call the original. The test client and any outbound call made by the app in this process both go through it. Restore in `after`.
- **Allowed hosts.** Every logged URL must start with `http://127.0.0.1:`. Any other host fails the case and names the URL.
- **Forbidden paths.** None of the logged paths may match `/fhir|questionnaire|sdc|\$extract|\$populate|/api/import/bundles/` (the last is the FHIR Bundle staging route, row R6f; the Studio path uses `/api/import/packages`).
- **Audit.** After the chain, `audit_log.action` has no value matching `/fhir|questionnaire|sdc/i`, and the rows are the expected native ones (`case.pathway_apply`, `context.export`, `ccis.import`, `ccis.ack`).
- **Tables.** The staging table for FHIR Bundles (see `bundle-staging.js`, check its name with `grep -n "INSERT INTO"`) has 0 rows after the chain.
- **Chain input.** Use `buildChain` with the same synthetic observations as `studio-ccis-run.test.js`; record import uses the CCIS fixture `test/fixtures/ccis/run-record-good-completed.json` (no CLI needed, so the test runs without `CCIS_PATH`).

## Cases (8)

1. Bundle fixture: no `resourceType`, no hl7.org/fhir URL.
2. Exported envelope: same check.
3. Mapped envelope (`mapStudioEnvelope`) and run record: same check.
4. Script sources: no require of `fhir-*.js`, `sdc.js`, `questionnaire-import.js`.
5. Script sources: no `resourceType`, `Questionnaire` or `Bundle` literal.
6. Request log: all hosts are 127.0.0.1, none on a forbidden path; the list is not empty (guards against a dead spy).
7. Audit actions have no FHIR word; the four native actions are present in order.
8. FHIR Bundle staging table has 0 rows.

## Breakage checks (at most 3, then restore)

- Add a `resourceType` key to a copy of the envelope in memory: case 2 must fail.
- Make the spy log a fake `https://tx.fhir.org/x` call: case 6 must fail.
- Add `require('../sdc')` to a temp copy of one script path under test: case 4 must fail.

## Size guard and safety

- One test file, under 100 lines. If it passes 100, split the static cases (1 to 5) from the live ones (6 to 8) as G3d1.
- Needs PostgreSQL (`TEST_DATABASE_URL`, scratch database). Run only this file plus `studio-bundle-run`, `studio-ccis-run` and `safety-routes`.
- No clinical content. Names and MRN are synthetic.

## Deliver

Zip `eco-G3d-2026-11-30.zip`: `repo-emr/test/studio-no-fhir.test.js`, `repo-studio/STUDIO_TASK_TRACKER.md` (G3d `DONE`), plus the mirror row `ECO-G3d` in `repo-emr/EMR_TASK_TRACKER.md` (one line). `DECISIONS.md` only if an `ED-` row is needed (at most 3).

## Context impact

Reads about 5 files. Adds 1 test. The EMR runtime does not change.
