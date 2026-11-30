# Chunk G4c: the Marketplace verifies a signature (Marketplace repo)

Row G4c. Needs G4e (DONE). Docs only in this step; the next "do next" builds it.
Prototype. Synthetic data only. Not for clinical use. Repo: https://github.com/avi33tbtt/Vibe-Rounds---Marketplace . Choices: ED-205, ED-206, ED-207 (below).

## What the probe found (read-only)
- `scripts/check-market.js` (102 lines): `checkMarket` loads CCIS modules from `--ccis` by `import(pathToFileURL(join(ccis, ...)))`; `main` collects findings and exits 0 or 1. `readFiles` reads only `artefacts/`, `checkImmutable` compares only the index and artefacts, so a root file `index.sig.json` disturbs neither.
- `.github/workflows/ci.yml` pins `CCIS_SHA` to `4644d17...`. That commit has no `ccis-sign.js`. The pin must move to a CCIS commit that has it (the Studio-side pushes of G4a and G4b; `d9e6a8d` held both `ccis-sign.js` and its test on 2026-11-30; confirm `ccis-sign-cli.js` is there too). Moving the pin is a deliberate edit (ED-65): after the move, the existing checks must still pass (`node scripts/check-market.js --ccis <dir> --base origin/main`).
- A signature covers the exact index bytes. Any later index change makes an old signature stale (`CCIS-S-007`). Contributors cannot sign (they have no key), so a stale signature must not fail an ordinary pull request.

## Working choice ED-207
`check-market.js` gets `--signature off|check|require` (default `off`, so today's behaviour is unchanged).
- `off`: `index.sig.json` is ignored.
- `check`: if the file exists it must verify against `trusted-keys.json`; absent is fine.
- `require`: the file must exist and verify. Used for a release: CI runs it on a tag `v*`. Draft entries stay unsigned in normal pull requests.

## What to build (at most 1 script edit, 1 data file, 1 test, 2 small doc/CI edits)
1. `trusted-keys.json` at the repo root, shape `{ "keys": [ { "keyId", "publicKeyPem", "status" } ] }` with your key: `keyId` `ed25519:6d025bfb5b258b17`, status `active`, `publicKeyPem` = `-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEAdzfXuJdJfa2STewvU7ulsV5bM2S5/PQQpWADGbme7nQ=\n-----END PUBLIC KEY-----\n`. The test checks that `keyIdOf` of this PEM equals the `keyId`. A change to this file is its own pull request you merge (ED-205).
2. `scripts/check-market.js` (stay under 135 lines): add `checkSignature({ ccis, root, mode })` returning findings `{ id, path }` with ids `C2-SIG-MISSING`, `C2-SIG-INVALID` (the CCIS-S code in the path text) and `C2-SIG-TRUSTED-LIST`. It imports `ccis-sign.js` and `ccis-market.js` from `--ccis`, loads the market from the root files, reads `index.sig.json` and `trusted-keys.json`, calls `verifySignature`. Never print a key or signature value.
3. `.github/workflows/ci.yml`: move `CCIS_SHA`; add a step `if: startsWith(github.ref, 'refs/tags/v')` running `check-market.js --ccis _ccis --signature require`.
4. `docs/PUBLISHING.md`: replace the line "It does not sign anything" with what signing does and does not prove; add the release steps (you run `ccis-sign-cli.js sign` on your machine, commit `index.sig.json`, tag).
5. `test/check-signature.test.js` (8 cases, throwaway keys, a temp copy of the market): see below.

## Cases (8; the CCIS checkout comes from `CCIS_DIR`, skipped with the reason printed without it, as `check-market.test.js` does)
1. `off`: no findings even when the signature is bad. 2. `check`, no file: no findings. 3. `check`, good signature from a trusted key: none. 4. `check`, index changed after signing: `C2-SIG-INVALID` naming `CCIS-S-007`. 5. `require`, no file: `C2-SIG-MISSING`. 6. Key not in the list, and key revoked: two findings. 7. Malformed `trusted-keys.json` or signature: `C2-SIG-TRUSTED-LIST` or `C2-SIG-INVALID`, no throw. 8. The committed `trusted-keys.json` holds your key id and public key and `keyIdOf` agrees; no finding text holds PEM or signature text.

## Breakage checks (at most 3, then restore)
Treat a revoked key as active (case 6 fails); skip the signature when mode is `require` and the file is absent (case 5); print the signature value in a finding (case 8).

## Files to read (line ranges only)
`scripts/check-market.js` (whole, 102 lines); `test/check-market.test.js` lines 1 to 30; `.github/workflows/ci.yml`; `docs/PUBLISHING.md` last 12 lines; in CCIS `ccis-sign.js` lines 1 to 30 (header and exports).

## Size guard and safety
If the script passes 135 lines, move `checkSignature` to `scripts/check-signature.js` (G4c1). Real signing is yours and offline; no private key ever reaches CI, a zip or a chat. This row signs nothing, so the first `index.sig.json` is produced by you at release time. Tests run with `CCIS_DIR` set to a checkout at the new pin.

## Deliver
`eco-G4c-<date>.zip`: `repo-marketplace/` files above, `repo-studio/STUDIO_TASK_TRACKER.md`. Add one line under the Marketplace `CONTRIBUTING.md` or `README.md` change log if it has one.
