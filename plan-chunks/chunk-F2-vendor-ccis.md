# Chunk F2: vendor CCIS into the Studio with a pin and a staleness test (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
ED-11: apps share code by copy with a pinned commit and a staleness test, no submodules. The Studio needs the CCIS SDK, validator, compiler, composition, market and rules code (rows F8 to F27). F2 copies exactly those files and records what was copied, so any later edit or drift is caught by a test.

## Two facts found while writing this chunk (CCIS clone, 2026-11-29)
1. CCIS has **no tag at all** (`git ls-remote --tags` is empty) and its `package.json` still says `0.1.0`. The row text "pins CCIS v0.2.0" cannot be followed literally. F2 pins a **commit hash** and records the CCIS `package.json` version beside it. Tagging CCIS (B0 and B21 are yours) is welcome but not required; if you tag later, a re-vendor row only updates `PIN.json`.
2. The needed closure is about 28 files and 1.35 MB, mostly the generated `ccis/validators/ccis-validators.js` (about 1 MB). That is data, not new modules; the "at most 3 modules" budget applies to the Studio's own code. Accept or say "split".

## What to build
- `scripts/vendor-ccis.js` (one script, pure functions exported, disk access only in `main`):
  - Roots listed in the script: `ccis-sdk.js` and every `ccis-sdk-*.js`, `ccis-validator.js`, `ccis-compile.js`, `ccis-compose.js`, `ccis-compose-group.js`, `ccis-compose-pathway.js`, `ccis-market.js`, `ccis-compat.js`, `ccis-rules.js`, `ccis-rules-bind.js`. The script follows static `import ... from './x'` lines to add every file they need (so the list cannot go stale); a non-relative import other than `node:crypto` is an error.
  - `node scripts/vendor-ccis.js --from <path to a CCIS checkout>`: refuses a dirty checkout; copies the files byte for byte into `vendor/ccis/` (same relative paths); writes `vendor/ccis/PIN.json` (repo URL, 40-character commit from `git rev-parse HEAD`, CCIS package version, files sorted, each with bytes and SHA-256) and `vendor/ccis/README.md` (banner, "copied, do not edit, regenerate with the script").
  - `node scripts/vendor-ccis.js --check`: offline; recomputes every hash against `PIN.json`; fails on a changed, missing or extra file. With `--from <checkout>` it also compares with the checkout at the pinned commit.
- Run it once against a fresh CCIS clone and commit `vendor/ccis/`.
- `node:crypto` stays as it is in `ccis-compile.js`: the browser bundle swaps it for the pure SHA-256 in F3, not here.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `package.json` and `test/scaffold.test.js` of the Studio (F1); CCIS `ccis-sdk.js` lines 1 to 20. Imports of the other files are found by the script, not by reading them.

## Files to change
New: `scripts/vendor-ccis.js`, `vendor/ccis/**` (generated), `test/vendor-ccis.test.js`. Edit: README (one line on `vendor/`), CHANGELOG, tracker row. At most 1 `DECISIONS.md` row (ED-: pin by commit, no tag exists; closure computed by the script).

## Tests (at most 8 cases)
Every vendored file matches its `PIN.json` hash; `PIN.json` lists exactly the files present; the commit is 40 hex characters; the closure is complete (every relative import in a vendored file resolves inside `vendor/ccis/`); no import outside `node:crypto` and relative paths; `import()` of the vendored SDK and validator works and an element built with the SDK validates (smoke); a changed byte, a missing file and an extra file are each caught by the pure verify function; the script source has no network, clock or randomness. When the environment variable `CCIS_CHECKOUT` is set the test also compares with that checkout (skipped otherwise, and CI does not set it).

## Tests to run
The new test and `node --test`. At most 3 breakage checks: edit one vendored byte, delete one vendored file, add an extra file; each must fail, then restore.

## Size guard
1 script, 1 test, generated vendor folder (data). If the closure pulls in more than about 40 files or a non-relative import, STOP and list what to split.

## Safety notes
Copy only; no CCIS code is edited. Synthetic content only. No network: the script reads a local checkout.

## Context impact
F3 builds the one-file page from `vendor/ccis/` and swaps `node:crypto`; every later Studio module imports from `vendor/ccis/` and never from the CCIS repo.
