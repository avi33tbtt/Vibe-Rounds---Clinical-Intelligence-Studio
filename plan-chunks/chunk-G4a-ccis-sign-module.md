# Chunk G4a: pure signing module `ccis-sign.js` (CCIS repo)

Row G4a. Needs G1 (DONE) and the G4 split (this plan). Docs only in this step; the next "do next" builds it.
Prototype. Synthetic data only. Not for clinical use. Choices: ED-205 (Ed25519, detached file over the canonical index). Key custody is ED-206 (yours, G4e): nothing here holds a real key.

## What to build (CCIS repo, flat root, ES modules)
ONE module `ccis-sign.js` (at most 90 lines) and ONE test `test/ccis-sign.test.js` (at most 8 cases). No dependency (only `node:crypto`, which `ccis-compile.js` line 19 already imports). Pure: no file access, no network, no clock, no randomness (Ed25519 is deterministic; `signedAt` is an input).

```
SIGNATURE_FORMAT = 'ccis-signature/1'
keyIdOf(publicKeyPem)                          -> 'ed25519:<first 16 hex of sha256 of the DER public key>'
signIndex({ market, privateKeyPem, signedAt }) -> { ok:true, signature } | { ok:false, refusal }
verifySignature({ market, signature, trusted })-> { ok:true, keyId, signedAt } | { ok:false, refusal }
```
- `signature` is the detached object `{ format, keyId, algorithm:'ed25519', signedAt, indexChecksum, signature:<base64> }`.
- The signed bytes are `indexText(market)` from `ccis-market.js` line 133 (canonical, sorted, one trailing newline). `indexChecksum` is `checksumOf` of the same text. `signedAt` is covered: sign the canonical text of `{ indexChecksum, keyId, signedAt }`, not the raw index (so a reader can show what was signed without the index in hand).
- `trusted` is a plain value `{ keys: [{ keyId, publicKeyPem, status: 'active' | 'revoked' }] }`; reading `trusted-keys.json` is G4c.
- Refusals are `{ code, summary }` rows in an exported list `SIGN_REFUSALS` (ids `CCIS-S-001` and up), like `COMPILE_REFUSALS`: bad key, `signedAt` not an ISO UTC text (`YYYY-MM-DDTHH:MM:SSZ`), market not a valid market (`loadMarket` shape), unknown format, key id not trusted, key revoked, index checksum differs from the market, signature does not verify. A refusal never holds a key or a signature value.

## Files to read (line ranges only)
- `ccis-compile.js` lines 1 to 24 (header, imports) and 203 to 232 (`canonicalize`, `checksumOf`, `verifyChecksum`).
- `ccis-market.js` lines 1 to 22, 126 to 137 (`emptyMarket`, `indexText`) and 320 to 330 (`loadMarket`).
- One earlier test as the pattern, `test/ccis-market.test.js` lines 1 to 30.
- `plan-chunks/01-core.md` (read in full; it is short).
Use `grep -n` and `sed -n` for ranges. Do not read the other CCIS modules.

## Cases (8; keys are throwaway, made in the test with `generateKeyPairSync('ed25519')`)
1. Sign then verify with the trusted active key: ok, `keyId` and `signedAt` returned.
2. Same input, same key and `signedAt`: byte-identical signature (determinism).
3. Index changed after signing (one entry checksum edited): refused, `indexChecksum` differs.
4. `signedAt` changed in the signature object: refused (it is covered).
5. Key id not in `trusted`: refused; key `revoked`: refused with its own code.
6. Bad `signedAt` text, non-Ed25519 key, unknown format: each refused with its own code; no key or signature text in any refusal.
7. Entry order in the market does not change the signed text (`indexText` sorts).
8. Hostile input (index entry id with markup, huge `signedAt`): refused or carried as data only; refusal text holds none of it.

## Breakage checks (at most 3, then restore)
Drop `signedAt` from the signed text (case 4 fails); sign the raw entries unsorted (case 7 fails); skip the revoked check (case 5 fails).

## Size guard and safety
If the module passes 90 lines, move the refusal list to `ccis-sign-refusals.js` as G4a1. One CHANGELOG amendment (`A-014`, the next number after `A-013`) only with your approval; at most 3 `DECISIONS.md` rows. Run only the new test plus `ccis-market.test.js` and `ccis-compile` tests. Needs Node 22 or newer. The row also unlocks the signing part of CCIS 6.2 (the rest stays `LOCKED`): add the mirror row `ECO-G4a` to `CCIS_TASK_TRACKER.md`.

## Deliver
`eco-G4a-<date>.zip`: `repo-ccis/ccis-sign.js`, `repo-ccis/test/ccis-sign.test.js`, `repo-ccis/CCIS_TASK_TRACKER.md` (mirror row), and `repo-studio/STUDIO_TASK_TRACKER.md`.
