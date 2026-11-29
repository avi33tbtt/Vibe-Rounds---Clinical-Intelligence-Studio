# Chunk G0b: refresh the Marketplace from CCIS `market-ecosystem/` (Marketplace repo)

Prototype. Synthetic data only. Not for clinical use. Repo: Marketplace (https://github.com/avi33tbtt/Vibe-Rounds---Marketplace). Needs: G0a (DONE). Next: G1. Decisions: ED-192, ED-193.

## Why
Probe on 2026-11-30 (CCIS commit 97a9895, the Studio pin) against the Marketplace `index.json`:
- DIFF, same id and version 0.1.0, all `draft`: pathways `basic-emr`, `ckd`, `dm`, `dm-ckd`.
- NEW: six analytics packages `ckd.kidney-function-completeness`, `ckd.kidney-function-monitoring-gap`, `core.vitals-documentation-completeness`, `dm-ckd.paired-renal-glycaemic-documentation`, `dm.glycaemic-documentation-completeness`, `dm.glycaemic-monitoring-gap`.
- SAME: all other ecosystem entries (11 elements, `dm-ckd.group`). Snake demo entries exist only in the Marketplace and stay.
`merge-market.js` refuses a held id and version (`MERGE-DUP`), so it cannot do this. Three `merge-market.test.js` cases fail today for the same reason (stale content); they must pass again after this row.

## What to build (1 script, 1 test, data files)
New `scripts/refresh-market.js` (about 60 lines), pure core plus CLI, like `merge-market.js`:
`node scripts/refresh-market.js --ccis <ccis-checkout> --from <market-folder>`
Pure `planRefresh(base, from, { loadMarket, indexText })` returns `{ ok, indexText, replaced: {path: text}, added: {path: text}, refresh: [{path, from, to, reason}] }` or `{ ok: false, findings }`.
- For each `from` entry held in the market with a different file text: it is a refresh. Refused (`REFRESH-NOT-DRAFT`) unless the status is `draft` in both the base entry and the new entry; refused (`REFRESH-ID`) if id, version, type or path differ (they cannot, same key).
- For each `from` entry not held: it is added (same as merge). Same text: untouched.
- `refresh` entries: `from` and `to` are SHA-256 hex of the old and new file text; `reason` is `"G0b: rebuilt after phase E (ED-192)"`.
- The new index comes from the CCIS `indexText` over base entries with the refreshed and added entries swapped in; the result must load again (`MERGE-LOAD-RESULT` as in merge).
- CLI writes the files, `index.json` and root `refresh.json` (`{ "refresh": [...] }`, sorted by path); an existing `refresh.json` is replaced, because it records this refresh only. Prints a count, never artefact text.

## Data written (by the script, run with a CCIS checkout)
4 replaced pathway files, 6 new analytics files under `artefacts/<id>/0.1.0.json`, `index.json`, `refresh.json`. No other file changes (check with `git status`). README Status line: update counts (28 entries: 22 + 6).

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; Marketplace `scripts/merge-market.js` (3.3 KB, whole); `test/merge-market.test.js` lines 1 to 25 (helpers to reuse); `docs/PUBLISHING.md` paragraph on `refresh.json` (G0a).

## Files to change
New `scripts/refresh-market.js`, `test/refresh-market.test.js` (at most 8 cases), `refresh.json`, the data above, `README.md` (status line). No CI change.

## Tests (at most 8 cases)
Pure cases use in-memory markets with tiny fixtures; two need `CCIS_DIR` and skip without it.
1. A held id with different text and `draft` status is replaced, and `refresh` holds the right `from` and `to`.
2. A non-draft held entry is refused (`REFRESH-NOT-DRAFT`).
3. A new entry is added; an identical one is untouched.
4. The new index loads and is sorted (CCIS code).
5. `checkImmutable` (G0a) accepts the result with the returned `refresh` list and refuses it with an empty list.
6. With `CCIS_DIR`: the committed Marketplace equals base plus plan, byte for byte (index, 4 replaced, 6 added).
7. With `CCIS_DIR`: `checkMarket` passes on the committed market (28 entries).
8. Snake demo files are unchanged (checksums equal the base).
Run: the new test, `check-market` (plain and with `--base origin/main` against a copy of the old tree, to see the allowlist work), then `node --test test/*.test.js` with `CCIS_DIR`; the three `merge-market` cases must pass. At most 3 breakage checks: drop the draft test; swap `from` and `to`; write the index without the new entries.

## Size guard
Script under 80 lines, test about 100 lines. STOP and split if the script passes 100 lines.

## Safety notes
Findings carry a rule id and a path only. Non-draft files are never refreshed. No network, no FHIR. A copy elsewhere that pinned an old `dm` or `ckd` checksum will fail its pin check by design (ED-192); F33c fixtures already use CCIS commit 97a9895, so they match the new content.

## Context impact
G1 (runbook) can then describe one consistent market. `refresh.json` stays in the repo as the record of this refresh.
