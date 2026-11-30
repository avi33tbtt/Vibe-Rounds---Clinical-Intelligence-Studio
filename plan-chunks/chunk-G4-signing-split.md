# Chunk G4: signing for Marketplace artefacts, split (Studio tracker row; code lands in CCIS, Marketplace, Studio)

Prototype. Synthetic data only. Not for clinical use. Repos read: Studio, CCIS (https://github.com/avi33tbtt/Vibe-Rounds---CCIS). Needs: G1 (DONE). Docs only in this step.

## What the probe found (read-only, nothing written in CCIS)
- CCIS `CCIS_BUILD_PLAN.md` row 6.2 is "Governance", not signing alone: `GOVERNANCE.md`, `CONTRIBUTING.md`, validation records, deprecation and withdrawal, signing, migration guides, and `ccis-release.js`. One chunk cannot hold it. G4 takes only **signing**; the governance documents are G5 (Studio and Marketplace); the rest stays `LOCKED`.
- Today a checksum proves the bytes, not who published them (`ccis-market.js` header, Studio `docs/LIMITATIONS.md` line 27). The Marketplace index lists a checksum per entry, so signing the index covers every file.
- 6.2 is still `LOCKED` in the CCIS tracker. G4a unlocks only the signing part, with a mirror row `ECO-G4a`.

## Working choices (ED-205; accepted unless you say otherwise)
- Ed25519 through `node:crypto`: no new dependency, deterministic signatures.
- What is signed: the canonical bytes of the market index (CCIS `canonicalize`), plus the signer key id and a `signedAt` text given as input (no clock read in the pure module).
- Detached file `index.sig.json` beside the index: `{ format: "ccis-signature/1", keyId, algorithm, signedAt, indexChecksum, signature }`. Artefact files are not changed, so existing checksums stay valid.
- A signature says who approved these bytes. It says nothing about clinical correctness (core rule: conformance is not safety).
- The private key never enters a repo, a zip or a chat. The CLI takes a key file path and refuses a path inside any git work tree.
- Trusted public keys live in the Marketplace `trusted-keys.json`; a change needs a pull request you merge.
- Draft entries stay unsigned. A release (a tag) needs a valid signature from a trusted key.

## Open (ED-206, yours)
Who holds the signing key, and the rotation and revocation rule (suggest: one key now, a revoked key listed in `trusted-keys.json`, old signatures stay readable). Row G4e is yours: make the key pair offline, hand over only the public key.

## Split (each row: one chunk file, one "do next")
- **G4a** (CCIS): pure `ccis-sign.js` with `signIndex` and `verifySignature` (keys passed in as values, `signedAt` as input); refusals by id; test of 8 cases; mirror row.
- **G4b** (CCIS): `ccis-sign-cli.js` with `keygen`, `sign` and `verify` over a market folder; refuses a key path inside a work tree; test.
- **G4e** (YOU): run `keygen` offline, keep the private key, give the public key and key id. Say "done G4e".
- **G4c** (Marketplace): `check-market` verifies `index.sig.json` against `trusted-keys.json`; unsigned is allowed for drafts only; refused for a release flag; test; `docs/PUBLISHING.md` paragraph.
- **G4d** (Studio): docs: signing step in `docs/PUBLISH-TO-MARKETPLACE.md` and `docs/E2E-RUNBOOK.md`; change `docs/LIMITATIONS.md` line 27 to say what a signature does and does not prove.

Order: G4a, G4b, G4e, G4c, G4d. G4 is `DONE` when all five are. Optional rest of 6.2 (validation records, deprecation, migration guides, release script) is G4f, `LOCKED`.

## Files to read per sub-row (5 at most)
The tracker; Studio `plan-chunks/01-core.md`; the sub-row chunk file; for CCIS rows `plan-chunks/01-core.md` and line ranges of `ccis-market.js` and `ccis-compile.js` named by the chunk (`grep -n canonicalize`).

## Size guard
Each sub-row: 1 module or script, 1 test, small edits. A CCIS change needs your approval for any CHANGELOG amendment and at most 3 `DECISIONS.md` rows.

## Safety notes
Never invent a key or a signature in a fixture that looks real: tests use throwaway keys made in the test. No trusted key is committed until you give one (G4e).
