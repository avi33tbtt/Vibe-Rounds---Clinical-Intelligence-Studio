# Chunk G0a: CI allowlist for refreshing draft files (Marketplace repo)

Prototype. Synthetic data only. Not for clinical use. Repo: Marketplace (https://github.com/avi33tbtt/Vibe-Rounds---Marketplace). Needs: C16 (DONE). Next: G0b. Decision: ED-192 (your answer of 2026-11-30, below).

## Why
The Marketplace holds `basic-emr`, `dm`, `ckd` and `dm-ckd` at 0.1.0. CCIS rebuilt those four after phase E (they now list analytics; the manifest references and the `analytics` member differ) and kept version 0.1.0 because every ecosystem artefact is `draft` (ED-147). The Marketplace refuses any change to a released file (`C2-IMM-CHANGED`, `C2-IMM-ENTRY`, `docs/PUBLISHING.md`). You chose to overwrite the drafts. So CI needs one narrow, visible exception instead of being switched off.

## What to build (1 script edit, 1 test, 1 doc edit)
`scripts/check-market.js` (4.5 KB): `checkImmutable(base, head, allow = [])` gains a third argument. A root file `refresh.json` is `{ "refresh": [ { "path", "from", "to", "reason" } ] }` (`from` and `to` are SHA-256 hex of the file text before and after). A changed file at `path` is allowed only when all hold:
- the path is listed and its base index entry has `status` `draft`;
- SHA-256 of the base text equals `from` and of the head text equals `to`;
- the index entry for the path still has the same `id`, `version`, `type` and `path` (only checksum, references, provides, requires, validation and warnings may differ).
Anything else keeps its finding. Deleting or moving a file is never allowed. New finding `C2-IMM-REFRESH` for a listed path that does not match `from` or `to`. The CLI reads `refresh.json` when it exists (an absent file means no allowance). Nothing else is relaxed.
ED-192: the exception is a reviewed list of exact checksums, not a switch, so a pull request cannot change any other file or any non-draft one. The list stays in the repo as the record of the refresh.
`docs/PUBLISHING.md` (Immutability rules): one short paragraph naming the exception, `refresh.json`, and that a published (non-draft) file is never refreshed.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; Marketplace `scripts/check-market.js` (whole, 4.5 KB); `test/check-market.test.js` lines 1 to 30; `docs/PUBLISHING.md` lines 24 to 28.

## Files to change
Edit `scripts/check-market.js`, `docs/PUBLISHING.md`, `README.md` (one line). New `test/refresh-allow.test.js` (at most 8 cases). No `refresh.json` yet (G0b writes it). No change to `.github/workflows/ci.yml` unless the CLI call needs it (say so).

## Tests (at most 8 cases, pure, in memory)
1. With no allowance, a changed file is `C2-IMM-CHANGED` as before.
2. A listed draft file with the right `from` and `to` is allowed.
3. Wrong `from` (base text is not what was reviewed) gives `C2-IMM-REFRESH`.
4. Wrong `to` (head text is not what was reviewed) gives `C2-IMM-REFRESH`.
5. A listed path whose entry status is not `draft` is refused.
6. A second changed file that is not listed is still refused, with the listed one allowed.
7. A changed `id`, `version`, `type` or `path` in the index entry is refused even for a listed path.
8. Deleting a listed file is still `C2-IMM-DELETED`.
Run: the new test, `check-market`, `merge-market`, then `node --test test/*.test.js` with `CCIS_DIR` set to a CCIS checkout. At most 3 breakage checks: skip the `from` test; skip the draft test; allow any path.

## Size guard
About 25 lines added to the script, one test about 90 lines. STOP and split if `check-market.js` passes 120 lines.

## Safety notes
No artefact text is printed: findings carry a rule id and a path only. The allowlist never covers a non-draft file. No FHIR, no network.

## Context impact
G0b then does the refresh: four pathway files replaced, six analytics packages added, `refresh.json` and the index. G1 needs G0b.
