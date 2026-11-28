# Chunk D20a: extract the case loader from `context.js` (tracker D20a)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D20 (DONE). Next: D20b (the rule-run route needs the same snapshot and envelope). Rules: ED-119, ED-120 and ED-121 (new), Studio rules 6, 9, 13; EMR `01-core.md` (server enforces; never export what the schema withholds).

## Why
`context.js` (91 lines) reads one consistent snapshot of a case inline inside `GET /api/cases/:id/context` (lines 20 to 60) and then calls `buildEnvelope` (lines 66 to 72). D20b must read the same snapshot and build the same envelope. Copying 40 lines of SQL into a second route would let the two drift. This row only moves code. **No behaviour change.**

## Probe result (real files, 2026-11-29)
- The snapshot is `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` on a pooled client; 404 when the case is missing; ten row sets: `sets, pathways, observations, events, problems, allergies, medicationOrders, investigationOrders, results, administrations`. Selected columns keep names, drugs, doses, reasons and notes out (R3i, R4j, R5h comments in the file).
- After the snapshot the route checks `observations.length > MAX_OBSERVATIONS` (413) and the secret length (503), then calls `buildEnvelope(...)`, where `EnvelopeError` becomes 422. Export row and audit stay in the route (`context_exports`, `context.export`).
- Tests that exercise it: `context.test.js` (18), `envelope-source.test.js` (8), `envelope-versions.test.js` (6), `envelope.test.js` (24, pure), `context-page.test.js`, `demo-seed.test.js`, `safety-routes.test.js` (matrix and audit).

## What to build
1. `case-context.js` (at most 75 lines, CommonJS), exports:
   - `loadCaseContext(pool, caseId)`: the snapshot code moved unchanged; returns `null` when the case does not exist, else `{ administrations, sets, pathways, observations, events, problems, allergies, medicationOrders, investigationOrders, results }`. Rolls back on error, always releases the client.
   - `buildCaseEnvelope(rows, { caseId, now, producerVersion, secret })`: the `buildEnvelope` call moved unchanged; may throw `EnvelopeError`.
   - `MAX_OBSERVATIONS` (50000).
2. `context.js` shrinks to the route: params check, `loadCaseContext`, 404, 413, 503, `buildCaseEnvelope` with the 422 catch, hash, export row, audit, send. Same status codes, same bodies, same headers.
3. No migration, permission, matrix row, page, dependency or new test file.

## Files to read at build
`context.js` (whole, 91 lines); `envelope.js` lines 204 to end (exports); `test/context.test.js` lines 20 to 60 (what the route tests pin).

## Proof of "no behaviour change" (instead of a new test file)
1. Before editing, save the 10 SQL strings and the `buildEnvelope` call text from `context.js`; after the move, check with a short script that each string occurs unchanged in `case-context.js` (record in the notes).
2. Run `context`, `envelope-source`, `envelope-versions`, `envelope`, `context-page`, `demo-seed`, `safety-routes`, `safety-data`, `safety-migrations`. Baseline failures (`safety-routes` 7, `safety-data` 1) are named, not fixed.
3. At most 3 breakage checks: drop a column from one SELECT in the loader (context test fails), remove the ROLLBACK on error, return rows for a missing case (404 test fails). Restore each.

## Size guard
1 new module, 1 route edit. STOP and split if `case-context.js` passes 75 lines or any existing test needs editing (that would mean behaviour changed).

## Safety notes
Synthetic demo content (ED-2). The SELECT lists must not grow: no label, substance, reaction, drug, dose, reason or note text may leave the database. The new file never reads `audit_log` or writes anything.

## Decisions (added to `DECISIONS.md` with this chunk)
ED-120: `loadCaseContext` returns the raw row sets (not an envelope) so D20b can also read the pinned set definitions for the concept map; envelope building stays in `buildCaseEnvelope`. ED-121: no new test file; equality is shown by unchanged SQL text plus the existing route tests.
