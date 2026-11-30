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

## Moving a pin (on purpose, all together)

1. Studio: `node scripts/vendor-ccis.js --from <CCIS checkout>`, then `npm test`.
2. EMR: copy the new files into `contracts/` and `vendor/ccis/`, update both `SOURCE.json` files and their hashes, then `npm test`. Keep the two on the same commit.
3. Marketplace: edit `CCIS_SHA` in `.github/workflows/ci.yml` (a deliberate edit, ED-65).
4. Re-run `node scripts/check-pins.js` and paste the new table here.
