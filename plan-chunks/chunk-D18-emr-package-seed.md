# Chunk D18: seed script that imports built packages through the import path

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D9, C16 (DONE). Next: D19. Rules: ED-5, ED-11, ED-20, ED-90 (existing review path), ED-103 (new, below), Studio rules 5, 6, 9, 14; EMR `01-core.md` (no direct SQL for clinical content, no DELETE, signer from the session).

## Probe result (real files)
- Import path: `POST /api/import/packages` (body `{ format: 'ccis-package-bundle/1', artefacts: [{ checksum: 'sha256:..', document }] }`, 409 `already_staged` on a repeat), `POST /api/import/package-proposals/:id/accept` (body `{ rowVersion }`, 409 `already_imported` / `slug_taken`), then the existing set routes `.../submit`, `.../approve` (two reviewers), `.../publish`, then `POST /api/import/package-proposals/:id/accept-pathway` (D8) and the existing pathway publish `POST /api/pathways/:id/versions/:version/publish`.
- `scripts/seed-demo.js` exports `client`, `must`, `publishedSetVersion` (a state loop: draft -> submit -> two approvals -> admin publish). `scripts/seed-longitudinal.js` uses them with its own built-in demo sets (`longitudinal-demo-content.js`); it does not touch the import path.
- No bundle builder exists in this repo (the Studio builder is F27). The real built packages are Marketplace artefacts (22 entries, C16). Bundle fixtures in tests are made by a small `art()` helper in `test/package-import.test.js` lines 1 to 30.
- Pathway review: the pathway draft made by D8 needs its own submit and review before publish; read `pathways.js` route list (grep `/api/pathways`) for the exact steps before writing the loop.

## What to build
New `scripts/seed-packages.js` (about 90 lines, same style and login rules as `seed-demo.js`): exported `seedPackages({ base, password, bundle, log })` and a CLI `node --env-file=.env scripts/seed-packages.js --bundle <file>`. Steps, all through HTTP routes as the seeded users (doctor, admin, informatician1 and 2): stage the bundle; accept every ready set proposal; drive each set to published (state loop as `publishedSetVersion`); accept the pathway; drive it to published. A proposal with blockers is printed (codes only) and skipped; a repeat run is safe (`already_staged`, `already_imported` count as done). It never writes SQL and never prints artefact text. `package.json`: scripts `packages:seed`. Nothing else in `package.json`.
ED-103 (working choice): `longitudinal:seed` is NOT changed; it keeps its built-in demo sets so older tests stay. `packages:seed` is the only way package content enters, and both can run in one database (different slugs). README and `docs/DEMO-RUNBOOK.md` get one line each saying so.

## Files to read
`scripts/seed-demo.js` lines 1 to 70 (helpers); `scripts/seed-longitudinal.js` lines 11 to 40; `package-staging.js` routes only (grep `app.` lines); `pathways.js` route list; `test/package-import.test.js` lines 1 to 30; `test/package-submit.test.js` lines 1 to 30 (harness).

## Files to change
New: `scripts/seed-packages.js`, `test/seed-packages.test.js`. Edit: `package.json` (1 script), `README.md` and `docs/DEMO-RUNBOOK.md` (1 line each), `EMR_TASK_TRACKER.md` (mirror `ECO-D18`).

## Tests (at most 8, need `TEST_DATABASE_URL`, a bundle built in the test)
1. Seed with a valid bundle: sets published, pathway published, source columns kept (`source_checksum` equals the artefact's).
2. Second run changes nothing (counts equal, no error).
3. A proposal with a blocker is skipped and reported by code; the others still import.
4. A bundle with a wrong checksum imports nothing.
5. Every call went through a route: audit rows `import.package_stage` and `import.package_accept` exist.
6. `seedLongitudinal` and `seedPackages` both run in one database.
7. Output and log contain no artefact text (hostile title).
8. No password in the log; a missing seed user gives the same plain message as `seed-demo`.
At most 3 breakage checks (skip the approvals, drop the idempotence branch, log a title). Run: new test, `package-staging`, `package-submit`, `longitudinal-seed`, `safety-routes` (known baseline failure: audit coverage test 7).

## Size guard
1 script, 1 test, 3 one-line edits. STOP and split if the pathway review loop needs a new route or a change to `pathways.js` (split as `D18a`: pathway publish step).

## Safety notes
Demo content only (ED-2); seed users and passwords come from `.env`, never printed. No role shortcuts: each step is done by the role that owns it. Nothing deleted; reset is not offered here.

## Context impact
Reads about 9 KB; adds about 8 KB.
