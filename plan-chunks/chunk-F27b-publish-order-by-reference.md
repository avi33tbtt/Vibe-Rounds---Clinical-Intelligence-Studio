# Chunk F27b: publish order by reference (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Needs: F27a, G2 (both DONE). Next: G3.

## Why this row exists
G2 found (ED-196): `buildPublishBundle` sorts artefacts of one type by key (`'dm-ckd@0.1.0' < 'dm@0.1.0'` because `-` sorts before `@`). The `dm-ckd` pathway lists the `dm` and `ckd` pathways in `manifest.references`, so the CCIS publisher refuses it (`M-005`, layer 3, `CCIS-V3-004`) when all of them are published in one bundle. A fresh Marketplace needs exactly that. Today the Studio user must publish `dm-ckd` in a second bundle.

## What to build (1 module edit, 1 new test file)
In `src/publish-bundle.js` (60 lines now; at most 75 after): after the existing sort by `RANK` then key, reorder inside each type so an artefact comes after every artefact of the same type, in the chosen set, that it references.
- Dependencies of an item: `getArtefact(workspace, r.key).manifest.references` entries with the same `type`, whose `id@version` is a key in `todo`.
- Stable: start from the current order, repeatedly take the first item whose dependencies are all taken (Kahn). Items without a dependency keep today's order, so existing bundles are byte-identical.
- A cycle or a missing manifest: take the remaining items in today's order. Do not throw; the CCIS publisher refuses a cycle with its own M-code and the bundle already reports it.
- No change to files, entries, manifest or checksum rules. RANK between types stays.

## Files to read (3)
This tracker; `src/publish-bundle.js` (60 lines); `test/publish-bundle.test.js` lines 1 to 50 (case 1 builds a workspace and checks order). Fixtures: `test/fixtures/ecosystem/` (`dm`, `ckd`, `dm-ckd` pathways, elements, group). Analytics packages need a catalogue: build one as `test/run-bundle.test.js` does (the six CCIS analytics packages through `loadMarket`; needs `CCIS_CHECKOUT`), or use a smaller synthetic reference if the cases do not need the real market.

## Files to change
`src/publish-bundle.js` (edit), new `test/publish-order.test.js`. `test/publish-bundle.test.js` stays unchanged (it is at 8 cases). Edit `scripts/run-bundle.js` no; edit `test/run-bundle.test.js` `downloads()` to publish once instead of twice (about 8 lines fewer) and drop the ED-196 comment. No dependency, no page change, so no rebuild unless `build:check` says `index.html` is stale (the bundle model is in the built page: it is, so run `npm run build` and ship `index.html`).

## Tests (at most 8 cases, new file)
1 `dm`, `ckd` and `dm-ckd` in one bundle: ok, and `dm-ckd` is last of the three in `entries` and in the manifest. 2 same result for reversed workspace insertion order. 3 a set with no references between same-type items keeps today's order (compare with a plain sort of keys). 4 a reference to an artefact outside the chosen set (already in the catalogue) does not move anything. 5 a cycle (two pathways naming each other, built by hand) does not throw or loop; the bundle reports the CCIS refusal. 6 `keys` limiting to `dm-ckd` alone still works when `dm` and `ckd` are in the catalogue. 7 the run-bundle flow with one bundle passes (needs `CCIS_CHECKOUT`; skips without). 8 inputs are not changed.

## Tests to run
New test, `test/publish-bundle.test.js`, `test/publish-view.test.js`, `test/package-bundle.test.js`, `test/publish-mount.test.js`, `test/run-bundle.test.js` (with `CCIS_CHECKOUT`), `test/source-sweep.test.js`, `npm run build:check`. At most 3 breakage checks: drop the reorder (case 1); ignore the same-type condition (case 3); loop on a cycle (case 5). Restore each.

## Size guard
Module 75 lines, new test about 100 lines. STOP and split if over: F27b1 (the reorder and cases 1 to 6), F27b2 (the `run-bundle.test.js` simplification and case 7).

## Safety notes
Order only: no new text is read or shown, no artefact byte changes, no sentence quotes artefact text. Reference ids are compared as strings, never shown.

## Context impact
G3 and G2's test then publish `dm-ckd` with the others in one bundle. The docs (`PUBLISH-TO-MARKETPLACE.md`) do not change. ED row: none needed unless the reorder changes a checksum in an existing bundle (then STOP).
