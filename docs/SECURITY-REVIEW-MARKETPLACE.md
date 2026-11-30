# Security review checklist for Marketplace content (row G6)

**Prototype. Synthetic data only. Not for clinical use.**
This is a checklist for a person. Claude wrote it from the repos; Claude does not review, and a ticked box here is the reviewer's own statement. It covers the Marketplace (https://github.com/avi33tbtt/Vibe-Rounds---Marketplace), the Studio that makes bundles and the EMR that imports them. It does not cover clinical correctness (ED-2, row G8) or terminology licences (phase I).

The reviewer is never the author of the change (independence rule, row G5). Each line names where the control lives so the reviewer can look at it rather than trust this page.

## 1. Text injection in displayed fields
Artefact text (names, labels, help, messages, prompts) is shown in the Studio, the EMR and CCIS. Hostile text must stay text.
- [ ] No artefact text reaches `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval` or `Function` in the Studio. Control: `test/source-sweep.test.js` (F30a), hostile-string cases in the view tests (F30b, F31). Run `npm test` in the Studio; read the sweep's `UNCOVERED` list (it must be empty).
- [ ] The EMR draws imported text through its escaper. Control: EMR `test/safety-escaping.test.js` and `test/safety-csp.test.js`. Run them.
- [ ] Both pages keep a strict CSP with no inline handlers and `connect-src 'none'` (Studio `index.html`, CCIS rule in `plan-chunks/01-core.md`). Open the built page and read the meta tag.
- [ ] The Marketplace refuses markup in a pack name and other displayed members. Check a pull request for `<`, `>`, `javascript:` and `data:` in any string the lint does not already refuse; add a test in the Marketplace if one slipped through (Studio F26c found one such refusal).
- [ ] Message templates and prompts that fill in values do so as text, never as markup or code (rule packs, F23a to F25b).

## 2. Patient data must not enter a market
- [ ] The patient-data screen ran: `M-004` and lint rules `L-001` to `L-008` in `ccis-market.js`. Read the CI log. The screen is not a proof: skim the diff for names, ids, dates of birth, phone numbers and cohort lists.
- [ ] Fixtures are synthetic and say so. No record from a real case, no cohort membership (core rule, CCIS `plan-chunks/01-core.md`).
- [ ] Nothing in the pull request came from a real EMR export. Exports are never committed to this repo.

## 3. Checksums and pins
- [ ] Every index entry has a `sha256` checksum and the stored bytes match (`M-010`). CI: `node scripts/check-market.js --ccis <dir> --base origin/main`.
- [ ] No file is stored that the index does not list (`M-011`) and no path other than `artefacts/<id>/<version>.json` (`M-010`).
- [ ] Every pin names a checksum (`M-008`) and the checksum matches the published bytes (`M-009`). A pin is never defaulted to the latest version.
- [ ] `.gitattributes` still holds `* -text`, so git does not change line endings and break checksums.
- [ ] A checksum proves the bytes, not the author. Until signing is built (rows G4c, G4d), say so in the review note. Once built: the signature verifies against `trusted-keys.json`, and a change to `trusted-keys.json` is its own pull request you merge.

## 4. Replay of old versions
An old, once-valid file must not be offered as if it were new, and a released file must not change.
- [ ] CI refuses a changed or deleted released file (`C2-IMM-CHANGED`, `C2-IMM-DELETED`) and a changed index entry; same id and version with different bytes is `M-006`.
- [ ] The only exception is `refresh.json` for **draft** files (ED-192, ED-193): each listed refresh has exact `from` and `to` checksums and a reason. Read every line of it. No release may be listed.
- [ ] A pinned version that is rejected or withdrawn blocks use (`M-013`). **Open:** how a release is marked withdrawn is not decided (Marketplace `docs/PUBLISHING.md`). Until it is, a bad release is answered by a newer version and a note, and the reviewer records the gap.
- [ ] When signing exists, check `signedAt` against the release you expect: a validly signed old index is still old. Compare the index checksum with the one in the release notes.

## 5. Concept ownership and references
- [ ] No concept has two owners (`M-014`, ED-12). A new element that uses a concept names the owner.
- [ ] Every reference resolves to a published version (`M-007`); no reference to a draft from a release.

## 6. Imports into the EMR
- [ ] Imported content lands as drafts for local review; nothing is enabled, no rule is switched on (EMR core rules: rules and bands arrive disabled). Check the import screen after a test import.
- [ ] The native path touches no FHIR (ED-20). Control: EMR `test/studio-no-fhir.test.js` (G3d).
- [ ] The envelope and run record are checksummed and the record names the export hash (`x-envelopeSha256`).

## 7. Supply chain of the tools
- [ ] Dependencies are pinned and few (Studio: `esbuild`, `jsdom`, `puppeteer-core`, dev only; the `npm start` server has none, row F37). `npm ci`, not `npm install`, in CI.
- [ ] The vendored CCIS copy matches its pinned commit (Studio `vendor/` staleness test, F2) and the Marketplace CI pins a CCIS commit (`.github/workflows/ci.yml`).

## Reviewer record (fill in; Claude never fills this)
| Date | Reviewer | Author | Change or release | Sections checked | Gaps recorded |
|------|----------|--------|-------------------|------------------|---------------|
| | | | | | |

## What this review does not show
Nothing here shows a package is clinically safe, correct or fit for a patient. A pass means the controls above were looked at on that day, for that change. Real use needs clinician review, privacy and security review, licence checks and the EMR go-live gate (R8e).
