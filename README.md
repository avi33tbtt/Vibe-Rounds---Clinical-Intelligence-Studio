# Clinical Intelligence Studio (prototype)

Prototype. Synthetic data only. Not for clinical use. Nothing here has had clinical review.

The Studio is the planned authoring tool for the Vibe Rounds ecosystem: elements, pathways, analytics and rule packs, written as checksummed CCIS artefacts that the Marketplace, the EMR Enhancer and CCIS can use. It is not built yet: this repository holds the plan and the scaffold (phase F of the tracker). The contract it follows comes from CCIS and is vendored into `vendor/ccis/` with a pinned commit (row F2).

## Run the tests

Needs Node 22 or newer. No network, no database, no server.

```
npm test
```

The real-browser test (`test/studio-browser.test.js`) needs Chrome. It is skipped when none is found; set `CHROME_PATH` to point at one. In CI it is required and fails without Chrome.

## Build the page

Run `npm ci` once, then `npm run build` writes `index.html` (one inline script, strict content security policy); `npm run build:check` fails if it is out of date. Source is in `src/`; `index.html` is generated, do not edit it.

## Rules the Studio follows

- Static and serverless, like CCIS: one hashed inline script and a strict content security policy (ED-4).
- Nothing is kept in the browser. Work is saved and loaded as one file.
- Synthetic data only. No patient data in any artefact.

## Where things are

- [`vendor/ccis/`](vendor/ccis/README.md): copied CCIS code, pinned in `PIN.json`; do not edit, regenerate with `scripts/vendor-ccis.js`.
- [`STUDIO_TASK_TRACKER.md`](STUDIO_TASK_TRACKER.md): the master task list and the agent protocol.
- [`plan-chunks/01-core.md`](plan-chunks/01-core.md): conventions.
- [`DECISIONS.md`](DECISIONS.md): decisions.
- [`docs/ECOSYSTEM-PLAN.html`](docs/ECOSYSTEM-PLAN.html): the ecosystem plan.
- [`docs/PUBLISH-TO-MARKETPLACE.md`](docs/PUBLISH-TO-MARKETPLACE.md): from a publish bundle to a Marketplace pull request.
- CCIS, the source of the contract: https://github.com/avi33tbtt/Vibe-Rounds---CCIS
