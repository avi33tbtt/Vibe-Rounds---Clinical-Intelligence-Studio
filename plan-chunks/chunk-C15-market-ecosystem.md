# Chunk C15: `market-build` publishes the ecosystem content

Prototype. Synthetic data only. Not for clinical use. Repo: CCIS. Needs: C14, B15, B15a, B15b (DONE). Next: C16 (import into the Marketplace repo). Decision: ED-73 (new, working choice below).

## Probe result (run before writing this chunk, real files, empty market, `publishArtefact`)
Published `ok`, in this order: the ten element files, `htn.core`, `basic-emr`, `dm`, `ckd` pathways, `dm-ckd.group`, `dm-ckd` pathway (16 artefacts, no fixtures needed). The terminology package is refused: `M-004` first (the patient-data screen reads the value-set key `members` as a cohort name, rule L-002), and after that `M-002` (type `terminology-package` is not in `PUBLISHABLE_TYPES`). No element or pathway references the package, so leaving it out breaks nothing.

## What to build
Edit `scripts/market-build.js` (about 15 lines; read it whole, 100 lines):
- Add set `ecosystem` to `SETS`: `ex` = `../ccis/examples/ecosystem/`, `fix` = `null`, `dir` = `../market-ecosystem/`, `order` = the 16 files above (elements, then `basic-emr`, `dm`, `ckd` pathways, `dm-ckd.group`, `dm-ckd.pathway`).
- `buildMarket`: when `fix` is `null`, pass `fixtures: []`; otherwise unchanged.
- `main`: the two messages and the unknown-set text name the folder from the set (no hard-coded `market/` or `market-diabetes-ckd/`); the existing two sets print exactly what they print today.
Run `node scripts/market-build.js --set ecosystem` to write `market-ecosystem/` (index plus 16 artefact folders, no hand edits) and add the one-line `.gitattributes` (`* -text`) that `market/` has.
ED-73 (working choice): a separate folder `market-ecosystem/`, as the diabetes-ckd demo does, not an addition to `market/`. `market/` stays the snake set, so the app tests and the built `index.html` do not change. C16 merges the new entries into the Marketplace index. The terminology package is left out of this row; a new LOCKED row C15a (unlock only if you say so) covers making it publishable (schema type list, the L-002 value-set exemption, a CHANGELOG amendment with your approval).
Not in this row: `market/` changes, the terminology package, any element or pathway edit, the Marketplace repo.

## Files to read
`scripts/market-build.js` (whole); `test/ccis-market-diabetes-ckd.test.js` lines 1 to 30 (pattern); `ccis-market.js` lines 160 to 200 (publish order of checks).

## Files to change
Edit `scripts/market-build.js`. New: `market-ecosystem/` (generated), `test/ccis-market-ecosystem.test.js`. Mirror row `ECO-C15` in the CCIS tracker. `index.html` is not rebuilt.

## Tests (at most 8 cases)
1. `buildMarket('ecosystem')` gives 16 entries; ids and versions match the lists in C11 to C14.
2. `main(['--set','ecosystem','--check'])` returns 0 on the committed folder.
3. The folder equals a fresh build byte for byte; two builds are equal.
4. Every entry's checksum equals the SHA-256 of its published file (`ccis-sha256.js`).
5. Every pathway reference resolves in the index (id and version), including the group.
6. The terminology package is absent from the index and the folder.
7. Existing sets: `main(['--check'])` and `main(['--set','diabetes-ckd','--check'])` still return 0.
8. LF-only; synthetic; no band, target or threshold word; no patient-data finding (`lint` clean).
Run these, `ccis-market-diabetes-ckd`, `ccis-market`. At most 3 breakage checks (change one byte in a published file, remove an entry from the order list, add the package to the order).

## Size guard
1 script edit, 1 test, 1 generated folder (about 35 files). STOP and report if any publish is refused that the probe passed, or if `market/` changes (a CCIS finding).

## Safety notes
Definitions only, no patient data. Wording needs the ED-2 clinician review before use. Nothing is cleared for clinical use.

## Context impact
Reads about 8 KB; adds about 4 KB of code and test plus generated files.
