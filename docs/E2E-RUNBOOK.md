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

## How to read the steps below
Each step has **Script** (the `e2e.js` step that does it, and the manual command) and **Screen** (where you do it by hand in the app). Screen paths are the button and heading names in the code; I have not clicked through them in a browser. Steps 1 to 7 are all done by the scripted run; use the screens when you want to see or teach the path.

## 1. Studio: build the files
**Script:** step `build` (the same Studio flow, from code).
**Screen:** open `index.html` from the Studio repo. Save question sets, pathways, compositions or record checks with **Save to work file**; **Save work file** downloads one file you can reopen with **Open work file**. Go to the **Share package** section and press **Build share package**. If an item is refused, nothing is built: fix it and build again. Then press **Download one file for the shared library** (`studio-market-files.json`). The EMR package file (`ccis-package-bundle.json`) comes from the same screen. **Download all as separate files** still works.
Check: the file table lists the checksums. The files are a snapshot of the click.

## 2. Studio to Marketplace
**Script:** step `market` (merges into a scratch market, then runs the Marketplace check).
**Manual, two commands** (Marketplace repo; `docs/PUBLISH-TO-MARKETPLACE.md` has the detail):
```
node scripts/merge-market.js --ccis <ccis-dir> --from-file <studio-market-files.json>
node scripts/check-market.js --ccis <ccis-dir> --base origin/main
```
**Screen:** none for the merge. Then open a pull request on GitHub. A reviewer who is not the author reads it; the owner merges.
Do not send `ccis-package-bundle.json` to the Marketplace: it is for the EMR only.
A release is signed by the key holder on tag day (`docs/PUBLISH-TO-MARKETPLACE.md`, section 4); a pull request is not signed.
Refreshing a draft already published needs the reviewed `refresh.json` list (Marketplace `docs/PUBLISHING.md`, G0a and G0b); a released file is never changed.
Check: `check-market` prints `market check passed`.

## 3. EMR: start and import the package
**Script:** step `import` (real import and review routes); `node scripts/stack.js setup` does the start-up half.
**Manual:** `npm run db:up`, `npm run migrate`, `npm run seed`, `npm start` (leave running), then `npm run packages:seed -- --bundle <ccis-package-bundle.json>`. It stages, accepts every ready set, submits, takes two informatician approvals, admin publishes, accepts the pathway and publishes it. A repeat run is safe. Blockers print as codes only.
**Screen:** **Import** tab, section **Import a Marketplace package**: choose the file, read the blockers and the concept map, accept sets, then the pathway.
Check: the pathway shows as a published, package-sourced pathway version. Its source artefact id, version and checksum are kept (ED-102).
Rule packs (optional): stage, accept (inert), pin to one pathway version, approve the pin (informatician, not the pin's creator). Data-quality rules only (ED-6); all parameters stay disabled.

## 4. EMR: record a case
**Script:** step `case` (a synthetic patient, a case, the `dm-ckd` pathway applied, eight values recorded).
**Screen:** open or create a case, apply the pathway (two package pathways draw one composed form; a shared concept is drawn once at its owner), enter synthetic values only. Concept trend and prompts work from these records.
Note: the demo case from `npm run demo:seed` uses built-in demo sets, not the ecosystem pathways. Use a case that has the imported pathway applied.

## 5. EMR to CCIS: export the envelope
**Script:** step `export` (bytes unchanged).
**Screen:** in the case screen, **Download context envelope**. Under **CCIS insights**, **Before you run** then **Check this case** shows in plain words what the record lacks (needs `CCIS_PATH` and `CCIS_BUNDLE_FILE` on the EMR host; off by default).
**Manual:** `GET /api/cases/<id>/context` (permission `context:read`; audited and logged). Write the response bytes to a file unchanged. `npm run demo:run` uses the demo bridge instead.
Check: the file's SHA-256 equals the hash in the EMR `context_exports` log. The hand-written E14 envelope is compared in `docs/E14-COMPARISON.md`: a real export agrees on every observation and differs only in members expected to differ.

## 6. CCIS: run the pathway
**Script:** steps `run` and `compare` (15 of 15 results equal the hand-calculated file).
**Screen:** open the CCIS `index.html`. **Market**: Choose market folder. **Import**: Choose envelope file. **Choose**: the context and the pathway. **Compatibility** shows the fit. **Run**: set the time and run. **Results** and **Clinician reading** show the outcome.
**Manual**, in the CCIS repo, with the market folder and an explicit time (nothing reads the clock):
```
node ccis-cli.js import --envelope <envelope.json> --market <market-folder>
node ccis-cli.js compat --envelope <envelope.json> --market <market-folder> --pathway dm-ckd
node ccis-cli.js run --market <market-folder> --pathway dm-ckd --envelope <envelope.json> --out run.json --at 2026-12-01T09:00:00Z
node ccis-cli.js show run.json
```
Add `--plain` to `compat` for the plain-words sentences. Parameters stay disabled unless `--params <file>` supplies them. Exit codes: 0 done, 1 refused (nothing written), 2 usage error. For a fixed hand-calculated check use `node scripts/accept.js --set ecosystem`.
Check: `show` prints the analytics results and no observation values.

## 7. CCIS to EMR: import the run record
**Script:** steps `record`, `acknowledge` and `panel` (stored, again is "already imported", acknowledged by the doctor, every result is one the panel can show).
**Screen:** case screen, **CCIS insights**, **Import run record**; the clinician then acknowledges it there.
**Manual:** `POST /api/cases/<id>/ccis-runs` with `run.json` as the body (permission `ccis:import`). The EMR validates it against the contract schema: an invalid file gets 422 with paths only. A record is stored, never edited; acknowledging is separate (`POST /api/ccis-runs/<id>/ack`, permission `ccis:ack`).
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
- The one-script run (U1.3, U1.4) was proven in a sandbox with PostgreSQL 16 installed directly, with the commits listed in `scripts/all-four-pins.json`. Not proven: Docker, a clean machine, Windows, or a click-through of the screens named above. The nightly job (`.github/workflows/all-four.yml`) and `node scripts/e2e.js` on your machine are how you find out; report any failing step.
- A green check proves bytes, checksums and validation. A signed release proves that a trusted key approved those index bytes, not that the content is right. Nothing is clinically reviewed (ED-2, G8).
- Analytics results are documentation and data-quality checks. They are not clinical advice.
- Prompts and run records are only as good as the synthetic data entered.
