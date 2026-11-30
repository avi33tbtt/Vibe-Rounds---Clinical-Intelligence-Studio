# End-to-end runbook: Studio, Marketplace, EMR, CCIS

**Prototype. Synthetic data only. Not for clinical use.**

Row G1. One path, native files only: no FHIR anywhere on it (ED-20). Every step names the file that moves. G2 (Studio bundle through the CCIS command line) and G3 (EMR half) turned it into scripts and tests, and since task U1.3 `node scripts/e2e.js` runs steps 1 to 7 in one go on a running stack (see "Scripted run"). Where a step is not proven, it says so.

## The path in one line
Studio bundle (market files + package bundle) -> Marketplace pull request -> EMR imports the package bundle -> a clinician records a case -> EMR exports the context envelope -> CCIS runs the pathway on it -> CCIS writes a run record -> EMR imports the run record.

## Scripted run (task U1.3)
With the EMR running (`node scripts/stack.js setup`, or `start` the next time), from the Studio repo:
```
node scripts/e2e.js
```
Twelve steps, one `ok` line each: `check`, `build` (Studio files from code), `market` (Marketplace `merge-market --from-file` into a scratch market, then the Marketplace check), `import` (real EMR import and review routes), `case`, `export` (real envelope), `run` (real CCIS command line), `record` (run record back into the EMR), `acknowledge` (through the real route), `panel` (what the EMR "CCIS insights" panel reads: every result is one it can show), `compare` (15 of 15 results), `e14` (real export against the hand-written envelope, written to `E14-COMPARISON.md`). `--pathway dm-ckd` is the only pathway so far (the default). It prints the patient, case and panel to open in the EMR. It stops at the first failure and says what to do. It is safe to run again. The two Marketplace steps in step 2 below are done on a scratch folder, not by a pull request, so no git comparison (`--base`) is made there.

## What you need
- Node 22 or newer (Studio, CCIS, Marketplace); Node 20 or newer and Docker for PostgreSQL (EMR).
- Four checkouts: Studio, Marketplace, CCIS, EMR (URLs in `STUDIO_TASK_TRACKER.md`). The CCIS checkout is also the validator for the Marketplace scripts (`--ccis <dir>`).
- EMR `.env` from `env.txt`: `SEED_PASSWORD`, and `CONTEXT_REF_SECRET` of at least 32 characters (the export and run-record routes answer 503 without it).

## 1. Studio: build the files
1. Open `index.html` from the Studio repo. Save elements, pathways, compositions or rule packs to the workspace. **Save workspace** downloads one file you can reopen later.
2. Press **Build publish bundle**. If an artefact is refused, nothing is built: fix it and build again.
3. **Download all**. You get `index.json`, `artefacts__<id>__<version>.json` files and `ccis-package-bundle.json`.
Check: the file table lists the checksums. The files are a snapshot of the click.

## 2. Studio to Marketplace
Follow `docs/PUBLISH-TO-MARKETPLACE.md`: put the files back in a folder (`__` becomes `/`), then in the Marketplace repo run `node scripts/merge-market.js --ccis <ccis-dir> --from <folder>` and `node scripts/check-market.js --ccis <ccis-dir> --base origin/main`, and open a pull request. A reviewer who is not the author reads it; the owner merges.
Do not send `ccis-package-bundle.json` to the Marketplace: it is for the EMR only.
A release is signed by the key holder on tag day (`docs/PUBLISH-TO-MARKETPLACE.md`, section 4); a pull request is not signed.
Refreshing a draft already published needs the reviewed `refresh.json` list (Marketplace `docs/PUBLISHING.md`, G0a and G0b); a released file is never changed.
Check: `check-market` prints `market check passed`.

## 3. EMR: start and import the package
1. `npm run db:up`, `npm run migrate`, `npm run seed`, `npm start` (leave running).
2. `npm run packages:seed -- --bundle <ccis-package-bundle.json>`. It uses the real import and review routes: stage, accept every ready set, submit, two informatician approvals, admin publish, accept the pathway, publish it. A repeat run is safe. Blockers print as codes only.
3. Or use the page: Import tab, section "Marketplace package": choose the file, read the blockers and the concept map, accept sets, then the pathway.
Check: the pathway shows as a published, package-sourced pathway version. Its source artefact id, version and checksum are kept (ED-102).
Rule packs (optional): stage, accept (inert), pin to one pathway version, approve the pin (informatician, not the pin's creator). Data-quality rules only (ED-6); all parameters stay disabled.

## 4. EMR: record a case
Create or open a case, apply the pathway (two package pathways draw one composed form; a shared concept is drawn once at its owner). Enter synthetic values only. Concept trend and prompts work from these records.
Not proven here: the demo case from `npm run demo:seed` uses built-in demo sets, not the ecosystem pathways. Use a case that has the imported pathway applied.

## 5. EMR to CCIS: export the envelope
`GET /api/cases/<id>/context` (permission `context:read`; the export is audited and logged). `npm run demo:run` does this through the demo bridge, which maps demo ids; for the ecosystem pathways write the response bytes to a file unchanged.
Check: the file's SHA-256 equals the hash in the EMR `context_exports` log.
Gap G3 (the E14 acceptance envelope was written by hand) is closed by the comparison in `docs/E14-COMPARISON.md`: a real export agrees with it on every observation and differs only in members that are expected to differ.

## 6. CCIS: run the pathway
In the CCIS repo, with the Marketplace (or `market-ecosystem/`) as the market folder and an explicit time (nothing reads the clock):
```
node ccis-cli.js import --envelope <envelope.json> --market <market-folder>
node ccis-cli.js compat --envelope <envelope.json> --market <market-folder> --pathway dm-ckd
node ccis-cli.js run --market <market-folder> --pathway dm-ckd --envelope <envelope.json> --out run.json --at 2026-12-01T09:00:00Z
node ccis-cli.js show run.json
```
Parameters stay disabled unless `--params <file>` supplies them. Exit codes: 0 done, 1 refused (nothing written), 2 usage error. For a fixed hand-calculated check use `node scripts/accept.js --set ecosystem`.
Check: `show` prints the analytics results and no observation values.

## 7. CCIS to EMR: import the run record
`POST /api/cases/<id>/ccis-runs` with `run.json` as the body (permission `ccis:import`). The EMR validates the record against the contract schema: an invalid file gets 422 with paths only. A record is stored, never edited; acknowledging it is a separate step (`POST /api/ccis-runs/<id>/ack`, permission `ccis:ack`).
Check: `GET /api/cases/<id>/ccis-runs` lists it.

## Where it can go wrong
| Symptom | Cause | Step |
|---|---|---|
| Marketplace CI `C2-IMM-CHANGED` | a released file was edited; make a new version (drafts: `refresh.json`) | 2 |
| Import blockers (checksum, units, value set) | the bundle differs from what was built; rebuild in the Studio | 3 |
| 503 `context_not_configured` | `CONTEXT_REF_SECRET` missing or short | 5, 7 |
| CCIS exit 1, nothing written | envelope and pathway are not compatible; read `compat` first | 6 |
| 422 `run_record_invalid` | file is not a CCIS run record | 7 |
| Marketplace CI `C2-SIG-INVALID` (`CCIS-S-007`) or `C2-SIG-MISSING` on a tag | the index changed after signing, or no `index.sig.json`; sign again | 2 |
| Same id and version, different bytes | refused everywhere by design (M-006); fix = new version | 2, 3 |

## What this runbook does not prove
- The one-script run (U1.3) was proven in a sandbox with PostgreSQL 16 installed directly, not with Docker and not on a clean machine. Run `node scripts/e2e.js` on yours and report any failing step.
- A green check proves bytes, checksums and validation. A signed release proves that a trusted key approved those index bytes, not that the content is right. Nothing is clinically reviewed (ED-2, G8).
- Analytics results are documentation and data-quality checks. They are not clinical advice.
- Prompts and run records are only as good as the synthetic data entered.
