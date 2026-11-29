# Chunk G3: the EMR half of the native path, split (Studio tracker row; code lands in Studio and EMR)

Prototype. Synthetic data only. Not for clinical use. Repos read: Studio, EMR (https://github.com/avi33tbtt/Vibe-Rounds---EMR-Enhancer-App). Needs: G1, G2 (DONE). Native path only, no FHIR (ED-20).

## What the probe found (2026-11-30, read-only, nothing written in the EMR)
I built the real `dm-ckd` Studio flow (the G2 test flow, one bundle, F27b), made its `ccis-package-bundle/1` with `buildPackageBundle`, and ran the EMR parser `parsePackage` (`package-import.js`, D5) on it.
- 14 artefacts, all 14 checksums verified, 10 elements, 3 pathways. **21 blockers, 7 of 10 elements ready.**
- 3 `value-set` blockers (`ckd.core`, `core.event-times`, `dm.core`: a code field names `ecosystem.<x>@0.1.0` and the bundle has no such value set). 14 more (`member-not-ready`, `entryform-element`, `context-element`) follow from those three.
- Cause: the EMR reads value sets only from a `terminology-package` artefact inside the same bundle (`package-import.js` lines 120 to 123). The Studio publish bundle cannot carry one: that type is not publishable (CCIS C15a, LOCKED).
- Fix check: the CCIS file `ccis/examples/ecosystem/ecosystem.local-terms.terminology-package.json` (id `ecosystem.local-terms`, 0.1.0, 4 value sets) appended to the same bundle as `{ checksum, document }` gives **0 blockers, 10 ready, 3 pathways**. No CCIS change needed: the package bundle is an EMR-only file (F27a), so the Studio can add the package there and leave the Marketplace files alone (ED-198).

## Split (each row: one chunk file, one "do next")
- **F27c** (Studio, model): `buildPackageBundle` takes an optional `terminology` document and appends it as the last artefact (checksum as the others, counts against the 60 limit and 1 MB); refused if it is not a `terminology-package`, or if an included element names a value set it does not hold. Test. Pure.
- **F27d** (Studio, wiring): a file input for the terminology package in the publish mount (read as text, same pattern as the concept package file, F11b); rebuild; test; `docs/PUBLISH-TO-MARKETPLACE.md` one paragraph (the EMR file needs this package). Hostile-string case.
- **G3a** (EMR): commit the Studio-built bundle as `test/fixtures/studio/dm-ckd-package-bundle.json` with a MANIFEST (Studio commit, SHA-256), staleness test, `parsePackage` gives 0 blockers and the 3 pathways; target conventions: `emr-plan-chunks/01-core.md`.
- **G3b** (EMR): stage and accept through the real routes (`POST /api/import/packages`, proposal accepts, publish of the sets by the existing admin route, pathway accept D8); test on PostgreSQL (`TEST_DATABASE_URL`); permission and audit tests unchanged or extended.
- **G3c** (EMR): script `scripts/studio-bundle-run.js` and test: a case on the imported pathway, envelope export (`GET /api/cases/:id/context`), run record import (`POST /api/cases/:id/ccis-runs`) from a CCIS record file, acknowledge, read back. Build on `scripts/demo-bridge.js` and `test/demo-e2e.test.js`; do not duplicate them. The record comes from G2's CLI run when the envelope allows, otherwise the CCIS fixture (say which).
- **G3d** (EMR): test that no FHIR resource is read or written on this path: the fhir-* modules are not loaded by the G3a to G3c code, no route with `fhir` in its path is called, and the export log holds no FHIR row. Source guard like `source-sweep`.

Order: F27c, F27d, G3a, G3b, G3c, G3d. G3 becomes `DONE` when G3a to G3d are.

## Files to read per sub-row (5 at most each)
The tracker; Studio `plan-chunks/01-core.md`; the sub-row chunk file; for EMR rows `emr-plan-chunks/01-core.md` and only the line ranges the sub-chunk names (`package-import.js`, `package-staging.js`, `package-pathway-accept.js`, `envelope.js`, `ccis-runs.js`, `test/helpers.js`, `test/ccis-helpers.js`).

## Size guard
Each sub-row: at most 1 module or script, 1 test, small edits. G3b and G3c are the likely oversize rows: split again (`G3b1`, `G3c1`) when their chunk file shows more than 3 routes or 130 lines.

## Safety notes
The envelope in G2 is hand-written (ED-150); G3c compares a real export and must say if the two differ. Imported content lands as drafts for local review; nothing is enabled, no rule is switched on, no clinical wording is added (ED-2). One EMR change in flight at a time (protocol 11): pull and push between EMR rows.

## Context impact
G3 unblocks the first real end-to-end run (G1 runbook steps 4 to 6) and G7's EMR rows, which already assume the import path.
