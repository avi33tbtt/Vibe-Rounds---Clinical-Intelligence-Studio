# Which version of each app goes with which

**Prototype. Synthetic data only. Not for clinical use.**

Written 2026-12-01 (task U0.4 in `INTEGRATION_UX_PLAN.md`). The table below is **generated** by `node scripts/check-pins.js`. Re-run it and replace the table whenever a pin moves.

## What this page says, and what it does not

- It says **which CCIS commit each place was built against**, and how far each is from the current CCIS checkout.
- It does **not** say that the apps work together at a given commit. That is only proven when the all-four end-to-end script (U1.3, U1.9) passes. Until then, "compatible" below means "recorded", not "tested".

## The four apps and their versions today

| App | Version in its own files | Head commit read on 2026-12-01 |
|---|---|---|
| CCIS | `0.1.0` (`package.json`); standard `0.2.0` (named in EMR `SOURCE.json`) | `46abddc` |
| Studio | `0.0.0` (`package.json`); built against CCIS `0.1.0` | `7b01761` |
| EMR Enhancer | `0.1.0` (`package.json`); built against standard `0.2.0` | `2f164c4` |
| Marketplace | no version file | `12e78f2` |

No app has a release tag yet (task G9).

## Which CCIS commit each place names

Reference: CCIS `46abddc` (HEAD of the checkout). Check run: **DISAGREE**.

| Where | CCIS commit | How far from the reference | Copied files |
|---|---|---|---|
| Studio `vendor/ccis/PIN.json` | 97a9895 | 60 commits behind | 31 of 37 files identical; changed: 6 |
| EMR `contracts/SOURCE.json` | ccf6420 | 82 commits behind | 11 of 13 files identical; changed: 2 |
| EMR `vendor/ccis/SOURCE.json` | ccf6420 | 82 commits behind | 20 of 26 files identical; changed: 6 |
| Marketplace `.github/workflows/ci.yml` | 590dd54 | 58 commits behind | no file hashes to compare |
| CCIS (the checkout itself) | 46abddc | this is the reference | |

Four different commits are in use. Note that EMR keeps **two** pins (schemas in `contracts/`, code in `vendor/ccis/`); today they agree with each other.

### Which copied files have changed in CCIS since the pin

- **Studio** (6): `ccis-bind.js`, `ccis-exec.js`, `ccis-sdk-analytics.js`, `ccis-validator-governance.js`, `ccis-validator-semantic.js`, `ccis/validators/ccis-validators.js`
- **EMR schemas** (2): `analytics.schema.json`, `manifest.schema.json`
- **EMR code** (6): `ccis-bind.js`, `ccis-compose-pathway.js`, `ccis-exec.js`, `ccis-validator-governance.js`, `ccis-validator-semantic.js`, `ccis/validators/ccis-validators.js`

A file that changed since the pin is a place where that app may behave differently from current CCIS (for example, the validators bundle decides what counts as a valid package). Whether any of these changes matter has **not** been checked.

## How to use the check

```
node scripts/check-pins.js                 # four repos side by side next to Studio
node scripts/check-pins.js --root <folder> # four repos somewhere else
node scripts/check-pins.js --ref <commit>  # measure against a chosen CCIS commit, not HEAD
node scripts/check-pins.js --markdown      # table in the form used on this page
```

Exit code `0` = all places name the same commit, `1` = they disagree, `2` = a checkout or pin file could not be read. It reads local checkouts only (no network).

## What CI checks (task U1.8)

| Repo | Check | Blocks a push? |
|---|---|---|
| Studio | CCIS is checked out at the commit in `vendor/ccis/PIN.json`; `test/vendor-ccis.test.js` case 8 compares every copied file with it, byte for byte | Yes |
| EMR | CCIS is checked out at the commit in `contracts/SOURCE.json`; `contracts-pin` and `vendor-ccis` case 8 compare every copied schema and module; `pin-agreement` checks the two EMR pins name the same commit | Yes |
| Marketplace | `test/ci-pin.test.js` keeps `CCIS_SHA` one well-formed commit; a `pins` job runs `scripts/check-pins.js` on all four repos at their default branches and prints the table in the job summary | **No** (report only) |

Why the last row is report only: the four repos name **different** CCIS commits today (table above), so a blocking check would be red from the first run. When you move the pins together on purpose, change `continue-on-error: true` on the Marketplace `pins` job to `false` (or delete the line) and the cross-repo comparison starts blocking.

What this catches: a copied file edited by hand (hash and byte checks), a new CCIS schema copied in **without** moving the pin (the pin still names the old commit, so the bytes differ), and the two EMR pins drifting apart. What it does not catch: CCIS changing while every copy and pin stays as is (that is the lag the table above shows, and is by design until you decide to move).

## The nightly all-four run (task U1.9)

`.github/workflows/all-four.yml` runs every night and on demand (Actions tab, **All four apps**, Run workflow). It checks out Studio (the commit it runs on) and CCIS, EMR and Marketplace at the commits in `scripts/all-four-pins.json`, runs `node scripts/stack.js setup --no-start`, starts the EMR, and runs `node scripts/e2e.js`. It never runs on a push or pull request, so it cannot block anyone. The log lists the four commits tested; the E2E output and the EMR log are kept as the artifact `all-four-output`. Tick **use_latest** when you run it by hand to test the newest commit of each other repo instead.

These commits are about what is **run together**; the pins in the table above are about what each app was **built against**. Move `scripts/all-four-pins.json` on purpose, when you want the nightly run to test newer code.

## Moving a pin (on purpose, all together)

1. Studio: `node scripts/vendor-ccis.js --from <CCIS checkout>`, then `npm test`.
2. EMR: copy the new files into `contracts/` and `vendor/ccis/`, update both `SOURCE.json` files and their hashes, then `npm test`. Keep the two on the same commit.
3. Marketplace: edit `CCIS_SHA` in `.github/workflows/ci.yml` (a deliberate edit, ED-65).
4. Re-run `node scripts/check-pins.js` and paste the new table here.
