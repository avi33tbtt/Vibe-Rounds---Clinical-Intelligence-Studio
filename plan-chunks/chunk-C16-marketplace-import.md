# Chunk C16: import `market-ecosystem/` into the Marketplace repo

Prototype. Synthetic data only. Not for clinical use. Repo: Marketplace (https://github.com/avi33tbtt/Vibe-Rounds---Marketplace). Needs: C15, C2 (DONE). Next: phase C is complete; the next row is the first unlocked one in table order (phase D needs your "start phase D" if it is still locked). Decision: ED-75 (new, working choice below). ED-74 (index `standard` reads 0.1.0) is open and is not fixed here.

## Probe result (run before writing this chunk, real files)
Copy of the Marketplace repo plus the 16 files of CCIS `market-ecosystem/` plus a merged `index.json`: `loadMarket` accepts it (22 entries), `scripts/check-market.js --ccis <ccis> --base HEAD` prints "market check passed" (existing snake entries unchanged), `node --test test/*.test.js` with `CCIS_DIR` gives 8 of 8. The old pinned CCIS commit in `ci.yml` (`4644d17`) also passes it, so the pin does not move. Concatenated entries are not in id-then-version order: the merge must sort (the rule in `docs/PUBLISHING.md`).

## What to build
New script `scripts/merge-market.js` (under 70 lines, same style as `check-market.js`, no network, never prints artefact text):
`node scripts/merge-market.js --ccis <ccis-dir> --from <market-folder>`.
- Pure export `mergeMarkets(base, add, { loadMarket, indexText })`, where `base` and `add` are `{ indexText, files }`: load both with the CCIS loader; refuse (return findings, write nothing) if either does not load, if an id and version is in both, or if a path is in both with different bytes. Result: entries of both sorted by id, then version; files of both; `indexText` from the CCIS `indexText`.
- The `--from` folder is never modified. The script writes the new `artefacts/<id>/<version>.json` files and `index.json` into this repo's root; existing files are not rewritten.
ED-75 (working choice): a reusable merge script, not a one-off copy, because later Studio bundles (F27 to F29) arrive the same way. It adds files only; `check-market.js --base` still guards released files.
Then run it with `--from <CCIS>/market-ecosystem`. Edit `docs/PUBLISHING.md` step 1 and 2 (name the script) and the README Status line (the ecosystem content is here: 11 elements, 3 pathways, 1 group, 1 composed pathway; the terminology package is not, CCIS M-002). `ci.yml` is not changed.
Not in this row: moving the CCIS pin, ED-74, signing, the terminology package, any edit to a released file.

## Files to read
`scripts/check-market.js` (whole, 4.5 KB; the style and the `readFiles` helper); `docs/PUBLISHING.md` steps 1 to 3 (done here); `test/check-market.test.js` lines 1 to 30 (pattern); CCIS `ccis-market.js` lines 128 to 145 and 297 to 315 (`indexText`, `loadMarket`).

## Files to change
New: `scripts/merge-market.js`, `test/merge-market.test.js`, 16 files under `artefacts/` (byte copies), merged `index.json` (22 entries). Edit: `docs/PUBLISHING.md`, `README.md`. The mirror row rule does not apply (no tracker in this repo).

## Tests (at most 8 cases, skipped unless `CCIS_DIR` is set, like the existing test)
1. Merge of the repo's own market and the ecosystem folder (read from `CCIS_DIR/market-ecosystem`) loads and has 22 entries, sorted.
2. The committed `index.json` equals a fresh merge of the original snake index and the CCIS folder (byte for byte).
3. Every new artefact file equals its source file byte for byte.
4. Merging twice (or merging the folder already merged) is refused with a finding, not silently repeated.
5. Same id and version with different bytes is refused; nothing is written (in memory).
6. A folder that does not load is refused.
7. Existing entries and files are unchanged after the merge (`checkImmutable` against the pre-merge state gives no finding).
8. No file other than `.json` is added; LF-only.
Run these, the existing `check-market.test.js`, and `check-market.js --ccis <dir> --base HEAD`. At most 3 breakage checks (change one byte in an artefact, drop an entry, unsort the index).

## Size guard
1 script, 1 test, 16 copied files, 1 merged index, 2 doc edits. STOP and report if `check-market` refuses anything the probe passed. Do not edit `ci.yml` unless the check fails on the pinned commit; then split a pin row.

## Safety notes
Definitions only, no patient data. Everything stays demo content until the ED-2 clinician review. CI itself runs only after you push; say so in the notes. Nothing is cleared for clinical use.

## Context impact
Reads about 9 KB; adds about 5 KB of code and test plus 33 KB of copied artefacts.
