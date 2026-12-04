# Chunk U4.2c: EMR one-click "Load the sample" (split into c1 to c5)

Prototype. Synthetic data only. Not for clinical use. Docs only: this file changes no code. Repo for every sub-row: **EMR only** (clone nothing else; copy the bundle from `test/fixtures/studio/`).

## Why the row was split, and one finding
The old row was one session of work (data, route, page, tests, permission matrix). It is now five rows of one file group each. **Finding:** `scripts/seed-packages.js` logs in as four users (doctor, admin, two informaticians) because a set needs **two different informatician approvals** before the admin can publish it. One admin click cannot do that, and must not (the rule is enforced by the server and the database, migration 009). So the button **stages the package and accepts the ready proposals as drafts, nothing more**. Publishing stays with `node scripts/stack.js setup` (or `npm run packages:seed`) or with people, which is exactly what tour U4.6 teaches. See **D-U7** in the plan.

Design choice that keeps each row small: the page calls the **existing** routes in order (as the stack script does), so there is no refactor of `package-staging.js` and every permission check and audit row stays the same. Only one new server route is added, a read-only one.

## Rows (one per session; do them in order)

**c1 (S) Sample file and accessor, no route, no page.** New `shared/sample-package.json` (byte copy of `test/fixtures/studio/dm-ckd-package-bundle.json`, 35 KB), `shared/SAMPLE-SOURCE.json` (sha256 from `test/fixtures/studio/MANIFEST.json`), `sample-package.js` (`sampleBundle()`, `sampleInfo()` = label "Sample data, synthetic", counts, pathway slugs; no file read at import time except one `fs.readFileSync` of the copy). Test `test/sample-package.test.js` (5 cases, **no database**): copy equals fixture; hash matches; label present; bundle parses and `parsePackage` (from `package-import.js`) finds 10 ready sets and 3 pathways; no URL, name or id number in the data. Read: `test/fixtures/studio/MANIFEST.json`, `package-import.js` exports (`grep -n module.exports`). Breakage check: one added byte fails case 1.

**c2 (S) Read-only route.** `permissions.js`: new `sample:load: ['admin']`. New `sample-route.js` (at most 30 lines): `GET /api/sample/package` -> `{ info, bundle }` (admin only; no body read; the client can never send its own bundle through it). Mount next to `mountCcisCompat` (`app.js` line 404). Matrix row in `test/safety-routes.test.js` (the file lists every route; a new route fails there until added; read lines 1 to 40 and `grep -n "ccis-compat"`). New `test/sample-route.test.js` (4 cases: admin 200; doctor, nurse, signed-out refused; response equals `sampleBundle()`). **Needs PostgreSQL** (`TEST_DATABASE_URL`); say so if it is missing and stop after c1's work.

**c3 (S) Pure orchestrator.** New `modules/97-sample-load.js` (at most 70 lines, one global `EMR_SAMPLE`): `run(api, log)` where `api(method, path, body)` is injected. Steps: GET sample -> `POST /api/import/packages` (a 409 `already_staged` reads `/api/import/packages/:importId`) -> for each `ready` set with status `staged`, `POST .../package-proposals/:id/accept` with its `row_version` -> same for pathways with `.../accept-pathway`. Treat `already_imported` as done. Returns `{ sets, pathways, skipped:[{kind,slug,codes}] }`, codes only. Read `scripts/seed-packages.js` lines 27 to 62 (the same sequence) and nothing else. Test `test/sample-load.test.js` with a **fake api** (6 cases: happy path, repeat run, already staged, one blocker skipped, accept refused, hostile slug stays data). No database. Add the module to the list in `test/modules-wire.test.js` line 15 (before `90-wire.js`) and `emr-enhancer.html`.

**c4 (S) Button and result.** In `modules/91-packages.js` (10 KB; read `renderPackages`, lines 64 to 81 only): an admin-only **Load the sample (synthetic)** button with one sentence: "This adds draft items only. Two reviewers must approve them before anyone can use them." Result block via the safe helpers (`escA`), codes in plain words through `EMR_PLAIN` where a code is known. jsdom test (4 cases: shown for admin only, click calls `EMR_SAMPLE.run`, result text, hostile result text stays text). Extend `test/display-names.test.js` (no old words). `lint.js`.

**c5 (S, waits for D-U7) Sample case.** Only after you answer D-U7. If the sample pathway must be usable at once, the extra step is the stack script's, not the button's. Otherwise this row is **dropped** and U4.4 says "run `stack.js setup` first".

## Per-session rules (keep it cheap)
Clone **only** the EMR. Read only the files named in the row. Run only the new test file, `lint.js` and the files the row says it touched. Do **not** run the full EMR suite (it needs PostgreSQL and has about 22 older failures on record). One zip, `emr-changes.zip`, with `CHANGES.txt`. Tick the row in `INTEGRATION_UX_PLAN.md` and add one Progress log line.

## Size guard
New files at most 90 lines. If a row would pass that, stop and split again. No new dependency. No browser storage. Banner untouched.
