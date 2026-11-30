# Clinical Intelligence Studio (prototype)

Prototype. Synthetic data only. Not for clinical use. Nothing here has had clinical review.

The Studio is an authoring tool for the Vibe Rounds ecosystem. It writes elements, pathways, analytics references and rule packs as checksummed CCIS artefacts that the Marketplace, the EMR Enhancer and CCIS can use. Everything runs in one static page with no server. The contract comes from CCIS and is vendored into `vendor/ccis/` with a pinned commit.

## What it does

- Open a market folder and browse its artefacts by type and version (catalogue).
- Edit elements, pick concepts from the local vocabulary, see who owns each concept, and run the eight validation layers with checksums.
- Compose a pathway from elements, sections and contexts; attach analytics; compose several pathways into an element group and a composed pathway, with an owner choice for each shared concept.
- Build rule packs (`missing` and `conflicting` rules) and try them on a synthetic sample context.
- Save and open the whole workspace as one file; build a publish bundle to download and take to a Marketplace pull request.

What it does not do is in [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md). Read it before relying on anything here.

## Run the tests

Needs Node 22 or newer. No network, no database, no server.

```
npm test
```

The real-browser test (`test/studio-browser.test.js`) needs Chrome. It is skipped when none is found; set `CHROME_PATH` to point at one. In CI it is required and fails without Chrome.

## Build the page

Run `npm ci` once, then `npm run build` writes `index.html` (one inline script, strict content security policy); `npm run build:check` fails if it is out of date. Source is in `src/`; `index.html` is generated, do not edit it.

## Run the whole stack on one machine

Put the Studio, CCIS, EMR and Marketplace checkouts side by side in one folder, install Node 22 or newer and Docker, then:

```
node scripts/stack.js check     # look only: what is missing
node scripts/stack.js setup     # install, database, migrate, demo users, sample package, start the EMR
node scripts/stack.js start     # next time
node scripts/stack.js stop      # stop the database (data is kept)
```

`setup` creates the EMR `.env` with random demo secrets if there is none, and never edits one that exists. It prints the addresses and the demo user names; the password is the `SEED_PASSWORD` line in that `.env` (never printed). Options: `--root`, `--emr`, `--ccis`, `--marketplace`, `--bundle <file>`, `--no-start`, `--reinstall`. Task U1.1 in [`INTEGRATION_UX_PLAN.md`](INTEGRATION_UX_PLAN.md).

## Prove the whole path in one command

With the EMR running (`node scripts/stack.js setup` or `start`):

```
node scripts/e2e.js
```

It builds the Studio files from code, merges them into a scratch market with the Marketplace script, imports the package into the EMR through the real import and review routes, records a synthetic case, exports the real envelope, runs the real CCIS command line, imports the run record back, acknowledges it, checks the EMR panel can show every result, and checks 15 of 15 results against the hand-calculated file. It prints one `ok` line per step, stops at the first failure with a plain sentence, and is safe to run again. Options: `--root`, `--emr`, `--ccis`, `--marketplace`, `--pathway dm-ckd` (the only one so far), `--base <EMR url>`, `--out <folder>`. At the end it acknowledges the run and tells you where to see it in the EMR (patient, case, "CCIS insights" panel). The files it writes (including [`E14-COMPARISON.md`](docs/E14-COMPARISON.md) for that run) go to the `--out` folder. Task U1.3 in [`INTEGRATION_UX_PLAN.md`](INTEGRATION_UX_PLAN.md).

## Rules the Studio follows

- Static and serverless, like CCIS: one hashed inline script and a strict content security policy (ED-4).
- Nothing is kept in the browser. Work is saved and loaded as one file.
- Synthetic data only. No patient data in any artefact.

## Where things are

- [`vendor/ccis/`](vendor/ccis/README.md): copied CCIS code, pinned in `PIN.json`; do not edit, regenerate with `scripts/vendor-ccis.js`.
- [`STUDIO_TASK_TRACKER.md`](STUDIO_TASK_TRACKER.md): the master task list and the agent protocol.
- [`plan-chunks/01-core.md`](plan-chunks/01-core.md): conventions.
- [`DECISIONS.md`](DECISIONS.md): decisions.
- [`docs/LIMITATIONS.md`](docs/LIMITATIONS.md): what this version does not do, each line with its source.
- [`docs/ECOSYSTEM-PLAN.html`](docs/ECOSYSTEM-PLAN.html): the ecosystem plan.
- [`docs/PUBLISH-TO-MARKETPLACE.md`](docs/PUBLISH-TO-MARKETPLACE.md): from a publish bundle to a Marketplace pull request.
- CCIS, the source of the contract: https://github.com/avi33tbtt/Vibe-Rounds---CCIS
