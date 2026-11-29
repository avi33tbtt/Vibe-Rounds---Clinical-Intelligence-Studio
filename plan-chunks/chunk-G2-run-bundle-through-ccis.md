# Chunk G2: run a Studio bundle through the CCIS command line, no EMR (Studio repo)

Prototype. Synthetic data only. Not for clinical use. Repo: Studio. Other repo read: CCIS (https://github.com/avi33tbtt/Vibe-Rounds---CCIS). Needs: G1 (DONE). Next: G3 (EMR half), G4.

## Why
`docs/E2E-RUNBOOK.md` steps 1, 2 and 6 are unproven as code: the files the Studio downloads are never put back into a market folder and run. CCIS `scripts/accept.js --set ecosystem` already proves the CCIS half on its own `market-ecosystem/`. G2 proves the Studio half: bytes the Studio built, laid out as the runbook says, through the real `ccis-cli.js`, against the hand-calculated `case.expected.json`.

## What to build (1 script, 1 test)
`scripts/run-bundle.js` (at most 130 lines), pure exports plus a CLI like `scripts/vendor-ccis.js`:
- `unpackDownloads(files)`: `{ name: text }` as downloaded to `{ path: text }`. `index.json` stays; `artefacts__<id>__<version>.json` becomes `artefacts/<id>/<version>.json` (split on `__`, as `PUBLISH-TO-MARKETPLACE.md`); `ccis-package-bundle.json` is skipped (EMR only); any other name is refused with its name only.
- `mergeFolders(base, extra)`: union of two `{ path: text }` maps. The same path with the same bytes is fine; the same path with different bytes is refused (`G2-DIFF <path>`). The base is the CCIS `market-ecosystem/` (it holds the five analytics packages the Studio flow does not build); an overlap proves the Studio bytes equal the CCIS ones.
- `compareResults(record, expected)`: the rule of `accept.js` for ecosystem rows (match `outputId`; `label`, `state` or `value.amount`); returns the list of differing `outputId`s and refuses a record that is not `completed`.
- CLI: `node scripts/run-bundle.js --ccis <checkout> --downloads <folder> [--base <market-folder>]`. It writes the merged market to a temp folder, runs `import`, `compat`, `run` (`--at` and `--params` from the expected file) and `show` as child processes of `ccis-cli.js`, then `compareResults`. Prints step names and one reason, never a path, a value or the time. Exit 0 pass, 1 fail, 2 usage. Temp folder removed.
Paths with `fileURLToPath`, not `.pathname` (it broke on Windows in F36a).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; CCIS `scripts/accept.js` (5.6 KB; copy the step pattern, do not import it); Studio `scripts/vendor-ccis.js` lines 1 to 30 (CLI style); `test/acceptance-dm-ckd.test.js` lines 1 to 60 (builds the `dm-ckd` composition from fixtures). Fixtures: `test/fixtures/ecosystem/`, CCIS `ccis/fixtures/ecosystem/dm-ckd-acceptance/` (`case.envelope.json`, `case.expected.json`).

## Files to change
New `scripts/run-bundle.js`, `test/run-bundle.test.js` (at most 8 cases). Nothing else; no dependency. No change to `index.html`.

## Tests (at most 8 cases)
1. Download names unpack to `artefacts/<id>/<version>.json`; `index.json` kept; the package bundle skipped.
2. An unknown name and a name with a bad shape are refused, naming the file only.
3. Identical overlap merges; a changed byte is `G2-DIFF` with the path only.
4. `compareResults` passes the expected rows and names a wrong `outputId`; a missing output counts as differing.
5. A record that is not `completed` fails.
6. With `CCIS_CHECKOUT`: build the `dm-ckd` workspace from fixtures (as F33c), `buildPublishBundle` from an empty catalogue, write the files under their download names (plus the package bundle) to a temp folder, run the CLI: exit 0, all steps ok.
7. With `CCIS_CHECKOUT`: change one byte of a downloaded artefact: exit 1 before `run`, nothing about the byte printed.
8. The script has no network, clock, randomness or `.pathname`; it prints no temp path.
Run: the new test, then `npm run build:check` and `node --test test/source-sweep.test.js`. At most 3 breakage checks: skip the `__` split; accept a differing overlap; skip the `completed` check.

## Size guard
Script 130 lines, test about 130 lines. STOP and split if over: G2a (pure functions and cases 1 to 5, 8), G2b (CLI and cases 6, 7).

## Safety notes
The envelope and expected file are CCIS fixtures (hand-written, ED-150), not an EMR export: G3 compares a real export. Outputs are documentation and data-quality results, not clinical advice. Child processes get fixed arguments, never a shell string.

## Context impact
G3 (EMR half) and the runbook step 6 can then point at this script. CCIS finding, not fixed here: `scripts/accept.js` uses `new URL('../', import.meta.url).pathname`, which fails on Windows paths with spaces; fixing it is a CCIS row.
