# Contributing to the Clinical Intelligence Studio

**Prototype. Synthetic data only. Not for clinical use.**

## Rules

1. **Synthetic data only.** No patient data in any file, fixture, test or commit message. Fixtures say they are synthetic.
2. **Independence rule (standing rule 8).** An author is never the reviewer of the same artefact. This holds per artefact version: if you wrote or changed it, someone else reviews it. A maintainer who authored a change asks a second person to review it; the author may not approve it and may not merge it on their own approval.
3. **Clinical wording needs a named clinician owner** (ED-2). Until one is named, all clinical wording is demo content and is labelled so. No clinical claim, no thresholds enabled by default (standing rule 3).
4. **Published versions are immutable.** A change is a new version, never an edit of a released file (standing rule 7).
5. **No licensed terminology** (ED-7). Local vocabulary only.
6. **Native path only** (ED-20). Nothing internal is built on FHIR.
7. **Text from a package is untrusted.** Display it as plain text only (standing rule 9).
8. **Dependencies:** a new dependency needs the owner's approval first.

## Pull request checklist

- [ ] CI is green (`npm test`, `npm run build:check`).
- [ ] Reviewer is not the author. Reviewer's name is written in the pull request.
- [ ] Only the intended files changed; `index.html` is rebuilt if `src/` changed.
- [ ] Vendored CCIS files unchanged, or re-vendored with `scripts/vendor-ccis.js` and the staleness test passes.
- [ ] No unsafe sink added (the source sweep test passes).
- [ ] `CHANGELOG.md` line added under `Unreleased`; new decisions go in `DECISIONS.md` (`ED-n`, at most 3 per change).

## Release checklist

Run in order for each tagged release. Each item has a named person; the author of a change does not tick its review item.

1. Full `npm test` run on a clean checkout, result written down (counts of pass, fail, skipped).
2. `npm run build:check` passes: `index.html` matches the source.
3. Real-Chrome smoke test run by the owner (row F32).
4. `docs/LIMITATIONS.md` read against the release: every line still true.
5. Marketplace content used by the release: `check-market` passes and, for a non-draft release, the index signature verifies against `trusted-keys.json`.
6. `docs/SECURITY-REVIEW-MARKETPLACE.md` reviewer record filled in by a reviewer who did not author the content.
7. Clinician owner has reviewed all clinical wording, or the release says in its notes that content is demo only.
8. Version set in `package.json`, `CHANGELOG.md` entry moved from `Unreleased`, tag pushed by the owner.
9. Every other repo the release depends on is tagged at a compatible version (row G9 holds the version table).

## Not covered

Withdrawal or deprecation of a released artefact is not defined yet (see `docs/SECURITY-REVIEW-MARKETPLACE.md`, open gap). Nothing here clears any content for clinical use.
