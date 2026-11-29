# Chunk F5: catalogue model, load a market folder through the CCIS loader (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
The Studio starts from published content: a person picks a market folder (for example the CCIS `market-ecosystem/` folder or the Marketplace repo) and sees what is in it, by type and version. F6 shows it, F7 wires it, F8 and F14 copy an artefact into the workspace (F4) to edit. F5 is the pure model only. It must use the CCIS loader (`loadMarket`, the only gate: checksums, lint, canonical form), never its own parser.

## Two facts found while writing this chunk (CCIS clone at the pinned commit 97a98951, 2026-11-29)
1. `loadMarket` and `resolve` are already in `vendor/ccis/ccis-market.js`. The file mapping (picked files to loader input) and the row view are in CCIS `ccis-app-market.js` (4.4 KB, imports only `ccis-market.js`), which F2 did not vendor. F5 adds it as one more root in `scripts/vendor-ccis.js` and re-vendors at the SAME pinned commit: 36 files, still under the 40 guard, `PIN.json` and the staleness test update, no CCIS code is edited. This needs the CCIS clone at that commit, which this row has.
2. Tests need a market without a folder on disk: the vendored `publishArtefact` over `emptyMarket()` accepts an SDK-built element (checked), so the test builds a small market in memory and turns it into picked files. No fixture folder is added to the Studio.

## What to build (1 module, 1 test, 1 small script edit)
- `scripts/vendor-ccis.js`: add `ccis-app-market.js` to `FIXED_ROOTS`; re-run `node scripts/vendor-ccis.js --from <CCIS clone>`; commit `vendor/ccis/` changes (one new file, `PIN.json`, `README.md` unchanged in meaning). The F2 test stays as it is.
- `src/catalogue.js`, pure, no file, clock, network, randomness or storage. Imports only from `vendor/ccis/`.
  - `loadCatalogue(items)`: `items` are `{ path, text }` as the browser gives them. Calls vendored `loadFromFiles`. On success returns `{ ok: true, catalogue }` (frozen: the loaded market plus the view rows); on refusal returns `{ ok: false, refusal }` where `refusal` is the vendored `refusalView` (allow-listed keys, fixed sentence). Never throws on hostile input.
  - `listByType(catalogue)`: groups the rows by type in the order of `PUBLISHABLE_TYPES`, each group sorted by id then semver (`compareSemver`); a row is the vendored view row plus `key` (`<id>@<version>`). An unknown type goes into a final `other` group, never dropped.
  - `artefactOf(catalogue, key)`: finds the entry by key and returns `{ ok: true, artefact }` (a plain copy from the vendored `resolve`) or `{ ok: false }` for an unknown key. Bodies are only given on request, never put in the rows.
- Rows show index data only: id, type, version, status, deprecated flag, short checksum, warning count, validation summary. A deprecated or non-validated entry is shown as such, never hidden.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/workspace.js` lines 1 to 40 (key format); `vendor/ccis/ccis-app-market.js` after the re-vendor, lines 26 to 100; `vendor/ccis/ccis-market.js` lines 236 to 247 (`resolve`).

## Files to change
New: `src/catalogue.js`, `test/catalogue.test.js`. Edit: `scripts/vendor-ccis.js` (one root), `vendor/ccis/` (generated), CHANGELOG, tracker row. At most 1 `DECISIONS.md` row. No build change: nothing imports the module until F7.

## Tests (at most 8 cases)
A market built in memory loads from picked files and lists by type and version in the right order (versions `0.2.0` before `0.10.0`); `artefactOf` equals the published artefact and an unknown key is refused; a changed byte in one artefact file refuses the whole market (loader refusal shown with its fixed sentence); an extra file, a missing index and non-array input are refused without throwing; a hostile id or status string appears only as data in a row and is never a key of anything; a draft and a deprecated entry are listed with their status; rows hold no artefact body; the source has no clock, network, randomness or storage API.

## Tests to run
The new test, `test/vendor-ccis.test.js` and `node --test`. At most 3 breakage checks: drop the semver sort; return the artefact body inside rows; skip the loader and parse the index directly. Each must fail, then restore.

## Size guard
1 module, 1 test, 1 vendored file. If the module passes about 120 lines or the vendored closure passes 40 files, STOP and list what to split.

## Safety notes
Text from a market is untrusted (rule 9): the model holds it as data; escaping is F6, tested in F30 and F31. No FHIR (ED-20). Synthetic content only.

## Context impact
F6 renders `listByType` and a file input. F8, F14 and F17 take artefacts from a catalogue with `artefactOf` and put them into a workspace with `putArtefact`.
