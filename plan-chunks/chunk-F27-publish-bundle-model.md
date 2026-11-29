# Chunk F27: publish bundle model (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Authored artefacts live in the in-memory workspace. Publishing means a market folder change for a pull request (plan page, ED-10, ED-75). F27 is the pure model: workspace artefacts in, a bundle out. Model only: no view (F28), no download (F28), no page (F29). The EMR package bundle `ccis-package-bundle/1` (ED-80, needs the Marketplace and EMR docs) is split to F27a.

## What exists
- `vendor/ccis/ccis-market.js`: `emptyMarket()`, `publishArtefact({ market, artefact })` returns `{ ok, market, entry, unchanged }` or a refusal (M-001 to M-014; it lints, compiles, checks ownership and immutability, builds the entry and canonical file text), `indexText(market)`, `PUBLISHABLE_TYPES`. Blocked statuses are `rejected` and `withdrawn`.
- `src/catalogue.js`: a loaded catalogue holds `catalogue.market` (a market object). `src/workspace.js`: `listArtefacts(ws)`, `getArtefact(ws, key)`.
- `canonicalize` and the checksum helper as used by `src/workspace.js` (`checksumOf`).

## What to build (1 module, 1 test)
New `src/publish-bundle.js`, pure, about 110 lines: `buildPublishBundle({ workspace, catalogue = null, keys = null })`.
- Base market: `catalogue.market` or `emptyMarket()`. Chosen artefacts: `keys` (a list of workspace keys) or all publishable ones; any other type is skipped and named.
- Order: element, element-group, analytics-package, pathway, rule-pack (so each sees what it needs), then id and semver. Publish one at a time with `publishArtefact`, carrying the market forward. No clock, randomness or network.
- Result `{ ok, outcome, results, files, entries, manifest, manifestChecksum }`: `results` has one row per chosen artefact (`published`, `unchanged` or `refused` with the M-code and its detail untouched); `files` is `{ path: canonicalText }` for the new files only; `entries` the new index entries; `manifest` is `{ format: 'studio-publish-bundle/1', base: <base index checksum or null>, entries: [{ id, type, version, checksum, path }] }` sorted; `manifestChecksum` is `sha256:` over its canonical text. `ok` is true only when nothing was refused and at least one entry is new; the whole bundle is empty if any artefact is refused (no partial bundle).
- Banner constant and fixed sentences for: nothing to publish, refusal summary, skipped types. No sentence contains artefact text.
- Does not call a reviewer, signature or status change: a draft publishes as a draft (status stays as authored; the Marketplace review is the gate).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/workspace.js` lines 1 to 36 and 75 to 84; `vendor/ccis/ccis-market.js` lines 128 to 135 and 161 to 175; `src/catalogue.js` lines 20 to 31.

## Files to change
New: `src/publish-bundle.js`, `test/publish-bundle.test.js`. Edit: `CHANGELOG.md`, tracker rows (F27a added), `DECISIONS.md` (ED-179). No dependency, no page change.

## Tests (at most 8 cases; no DOM)
1 an element and a pathway publish in dependency order whatever the workspace order. 2 `files` holds only the new files and each file's checksum equals its entry; with a catalogue base, existing files are not repeated. 3 `manifest` and `manifestChecksum` are identical for the same input in a different insertion order. 4 an unchanged artefact (same checksum already in the base) is `unchanged` and adds no file. 5 a refused artefact (a second owner of a concept, M-014; a changed artefact at a held version, M-006) empties the bundle and keeps the M-code. 6 `keys` limits the set; an unknown key is a named skip; a non-publishable type is skipped. 7 an empty workspace says the nothing-to-publish sentence, `ok` false. 8 the input workspace and catalogue are not changed (deep equal) and a hostile id in a refusal never appears in a sentence.

## Tests to run
The new test, `workspace`, `catalogue`, then `node --test` and `npm run build:check`. At most 3 breakage checks: publish in workspace order (case 1); return partial files after a refusal (case 5); let `files` repeat base files (case 2). Restore each.

## Size guard
Module about 110 lines. If it passes 150, STOP and split the manifest builder to F27b.

## Safety notes
Artefact text is untrusted data: it goes through the CCIS publisher and out as canonical text only. Nothing is stored, sent or signed (a checksum proves bytes, not publisher; signing is G4). No FHIR (ED-20).

## Context impact
F28 draws the result and downloads `files` plus the manifest. F27a (new row) writes the EMR package bundle once the Marketplace and EMR bundle docs are read.
