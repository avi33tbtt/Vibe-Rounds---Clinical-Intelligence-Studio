# Limitations (Studio 0.1.0)

Prototype. Synthetic data only. Not for clinical use.

Every line names the decision, row or file it comes from. A line with no source would not belong here.

## Clinical use
- Nothing here has had clinical review. No clinician owner is named yet, so all wording is demo content (ED-2; row G8 is yours).
- Rules are data-quality rules only: `missing` and `conflicting`. Clinical prompts wait for ED-6 and ED-2. Every parameter is disabled, and the rule tester runs with all of them disabled (ED-6, ED-176).
- A pathway describes information needed. It never authorises or automates treatment (`plan-chunks/01-core.md`, rule 4).

## Terminology and exchange
- Local codes only. No SNOMED CT, LOINC or other licensed system (ED-7, ED-22; phase I is locked).
- No FHIR anywhere in the Studio. Files are native CCIS artefacts (ED-20; phase H is locked).

## Contract and content
- The vendored CCIS code is pinned by commit `97a98951`, reports version 0.1.0 and has no tag (ED-151, `vendor/ccis/PIN.json`).
- New elements and pathways are written at standard `0.1.0` (ED-156). A composition can choose `0.2.0` for its group and pathway; unset keeps `0.1.0` (ED-191).
- Stages cannot be edited. A new pathway has one placeholder stage, and a composition can copy the stages of one source pathway (ED-163, ED-189).
- Extra analytics on a composition are references only, and the Studio does not check their fit (ED-190). The static fit report for a single pathway uses runtime ceilings chosen here, not CCIS defaults (ED-168, ED-169).
- The composition screen has no control yet for stages, extra analytics or the standard version: the model supports them, the page does not (rows F33a, F33b, F33d).
- Rules of kind `stale` and `interval-documentation` are not built (rows F23c and B14b, locked).
- AI-assisted drafting is not built (row F34, locked).

## Publishing
- The publish step makes files to download. A person puts them in a folder and opens a pull request on the Marketplace by hand (ED-182, `docs/PUBLISH-TO-MARKETPLACE.md`). Nothing is sent anywhere.
- A checksum proves the bytes, not who published them. A release tag can carry a detached Ed25519 signature that proves a key in `trusted-keys.json` approved those index bytes (G4a to G4c, ED-205 to ED-207). Pull requests are unsigned, the key is held offline by you, and a signature says nothing about clinical safety or who the key holder is.
- The Marketplace `docs/PUBLISHING.md` is still out of date about this flow (row G5).

## Browser page
- Nothing is kept in the browser. Work is saved and loaded as one file; unsaved work is lost on reload (ED-4, ED-153).
- The page is one generated file of about 2 MB (ED-152).
- Real-Chrome behaviour is checked by `test/studio-browser.test.js`. Its two download cases failed in the build sandbox; you run them in Chrome (row F32, ED-186).

## Acceptance
- The `dm-ckd` composition matches the CCIS-authored files byte for byte and by checksum (row F33c). The CCIS files are copies in `test/fixtures/ecosystem/`: the test shows the copies still match their manifest, not that CCIS has not changed since (ED-187).
- The end-to-end path through the Marketplace, the EMR and CCIS is not run yet (rows G1 to G3 are locked).
- The full `npm test` and the `v0.1.0` tag are yours (row F36).
