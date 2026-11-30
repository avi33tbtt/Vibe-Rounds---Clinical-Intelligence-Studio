# Chunk G4b: signing command line `ccis-sign-cli.js` (CCIS repo)

Row G4b. Needs G4a (DONE). Docs only in this step; the next "do next" builds it.
Prototype. Synthetic data only. Not for clinical use. Choices: ED-205. Key custody: ED-206 (yours, G4e).

## What to build
ONE script `ccis-sign-cli.js` (flat root, like `ccis-cli.js`; at most 110 lines) and ONE test `test/ccis-sign-cli.test.js` (at most 8 cases). No dependency. It is the only file that reads or writes files for signing; `ccis-sign.js` stays pure.

```
node ccis-sign-cli.js keygen --out-dir <dir>                         writes <dir>/signing-private.pem (mode 0600) and <dir>/signing-public.pem; prints the key id
node ccis-sign-cli.js sign   --market <dir> --key <private.pem> --at <UTC time> [--out <file>]   writes <market>/index.sig.json (default)
node ccis-sign-cli.js verify --market <dir> --trusted <trusted-keys.json> [--sig <file>] [--json]
```
- `--at` is required for `sign` (no clock read). The format is `YYYY-MM-DDTHH:MM:SSZ`.
- `keygen` and `sign` refuse a key path **inside a git work tree** (walk up from the path looking for `.git`), and `keygen` refuses to overwrite an existing key file. The message names the rule, never the key.
- `sign` loads the market with `loadMarket` from the folder (index text plus the files the index lists), then `signIndex`. It refuses to overwrite a different existing signature file unless the bytes are equal (same input gives same file).
- `verify` reads `trusted-keys.json` `{ keys: [{ keyId, publicKeyPem, status }] }`, then `verifySignature`. `--json` prints the result without any key text.
- Output file text is `canonical JSON + "\n"` (`canonicalize` from `ccis-compile.js`).
- Exit codes like `ccis-cli.js compile`: 0 done, 1 refused (a `CCIS-S-` code, nothing written), 2 usage error or an unreadable file. The private key text is never printed, never in an error.

## Files to read (line ranges only)
- `ccis-sign.js` (65 lines, whole).
- `ccis-cli.js` lines 1 to 40 (header, imports, exit-code style); find the `compile` branch with `grep -n "compile"` and read only that range.
- `scripts/market-build.js` lines 60 to 90 (how the market folder is read). Reuse that reader if it is exported; otherwise read `index.json` and each listed `path` here.
- `plan-chunks/01-core.md`.

## Cases (8; temp folders in the OS temp dir, throwaway keys)
1. `keygen` writes two files, prints a key id equal to `keyIdOf` of the public file; the private file mode is 0600 (skip the mode check on Windows, print the reason).
2. `keygen` into a folder inside a git work tree is refused (make a temp folder with an empty `.git`); an existing key file is not overwritten.
3. `sign` then `verify` on a copy of the committed `market/` exits 0.
4. `sign` twice gives byte-identical files; a changed `--at` over an existing different file exits 2 and leaves it unchanged.
5. `verify` after one market file is edited exits 1 with `CCIS-S-003`; after the index is edited, `CCIS-S-007`.
6. `verify` with a revoked key exits 1 with `CCIS-S-006`; with an empty trusted list, `CCIS-S-005`.
7. Usage errors exit 2: missing `--at`, bad time, missing folder, unknown command, key path inside a work tree for `sign`.
8. No private key text in any stdout, stderr or file other than `signing-private.pem`.

## Breakage checks (at most 3, then restore)
Remove the work-tree check (case 2 and 7 fail); print the key in an error (case 8 fails); overwrite an existing signature file (case 4 fails).

## Size guard and safety
If the script passes 110 lines, split the `keygen` command as G4b1. A CHANGELOG amendment only with your approval (and the `A-014` entry for G4a is still waiting); at most 3 `DECISIONS.md` rows. Run only the new test plus `ccis-sign.test.js`. Mirror row `ECO-G4b` in `CCIS_TASK_TRACKER.md`. G4e (yours) follows: you run `keygen` offline on your own machine.

## Deliver
`eco-G4b-<date>.zip`: `repo-ccis/ccis-sign-cli.js`, `repo-ccis/test/ccis-sign-cli.test.js`, `repo-ccis/CCIS_TASK_TRACKER.md`, `repo-studio/STUDIO_TASK_TRACKER.md`.
