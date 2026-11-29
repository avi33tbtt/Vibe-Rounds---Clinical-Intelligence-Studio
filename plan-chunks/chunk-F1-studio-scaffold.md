# Chunk F1: Studio scaffold (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
Phase F builds the Clinical Intelligence Studio. ED-4 (answered): static and serverless like CCIS, one hashed inline script and a strict CSP. F1 only makes the repo a Node project with a test runner, CI and a README with the banners, so F2 (vendor CCIS) and F3 (build) have a place to land. No screen, no vendored code, no dependency yet.

## What to build (all in the Studio repo)
- `package.json`: `name` `clinical-intelligence-studio`, `version` `0.0.0` (the tag `v0.1.0` is F36), `private`, `type` `module`, `engines.node` `>=22`, scripts `test` = `node --test` (the CCIS runner), no `dependencies`, no `devDependencies`. `esbuild` arrives in F3 with your OK; `puppeteer-core` in F32.
- `.gitignore`: `node_modules/`, `.env`, `*.log`, `dist/` (CCIS list plus `dist/`).
- `.github/workflows/ci.yml`: as CCIS (checkout v4, setup-node v4, Node 22, `permissions: contents: read`), runs `npm test`. No `npm ci` yet: there is no lockfile until F3 adds a dependency; F3 adds the step. No secrets, no deploy.
- `README.md`: the banner "Prototype. Synthetic data only. Not for clinical use." at the top; one paragraph on what the Studio is (authoring tool for elements, pathways, analytics and rule packs; output is checksummed CCIS artefacts); how to run (`node >=22`, `npm test`); the file-only rule (nothing in the browser store; work is one saved file); links to `STUDIO_TASK_TRACKER.md`, `plan-chunks/01-core.md`, `DECISIONS.md`, `docs/ECOSYSTEM-PLAN.html`; the CCIS repo as the source of the contract (vendored from F2). No claim of a working Studio.
- `CHANGELOG.md`: heading `Unreleased` and one line: scaffold (F1).
- `test/scaffold.test.js`, at most 8 cases: package fields as above; the test script is `node --test`; no dependency of any kind; CI file runs `npm test` on Node 22 with read-only permissions; README starts with the banner and links the three docs; `.gitignore` has `node_modules/`; `CHANGELOG.md` has `Unreleased`; no file in the new set contains a network address other than the repo links or the Actions `uses:` lines; the test file itself has no clock, network or randomness.

## Files to read (5 at most)
This tracker, `plan-chunks/01-core.md`, CCIS `package.json` and `.github/workflows/ci.yml` (seen), the first 12 lines of CCIS `README.md` (seen). Nothing else.

## Files to change
Only the six new files above, and the tracker row. Mirror rule does not apply (Studio row; no CCIS or EMR change). At most 1 `DECISIONS.md` row, only if a choice was made (for example no `npm ci` in CI until F3).

## Tests to run
`node --test` in the repo (the new test only). At most 3 breakage checks: add a dependency, drop the banner, remove the CI test step; each must fail, then restore.

## Size guard
6 small files and 1 test; no module, no script, no dependency. If a lockfile or a build seems needed, STOP: that is F3.

## Safety notes
No clinical content, no data, no network call. The README states the prototype status in the first line.

## Context impact
F2 adds `scripts/vendor-ccis.js` and `vendor/ccis/` to this layout; F3 adds esbuild and the `npm ci` CI step.
