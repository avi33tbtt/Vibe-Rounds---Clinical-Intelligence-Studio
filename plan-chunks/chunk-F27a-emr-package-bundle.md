# Chunk F27a: EMR package bundle (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
ED-80 says the EMR reads `{ format: 'ccis-package-bundle/1', artefacts: [ { checksum, document } ] }` (at most 60 artefacts, 1 MB canonical text, `sha256:` over `canonicalize(document)`) and that the shape is reconciled when the Studio writes bundles. Read on 2026-11-30: the Marketplace `docs/PUBLISHING.md` does not mention this format. The Marketplace takes a plain market folder (`index.json` plus `artefacts/<id>/<version>.json`) through `scripts/merge-market.js --from`; the F28 download builds that folder from F27's `entries` and `files` (`indexText` over the entries). So the package bundle is an EMR-facing file only, written from the same artefacts. Its only unread authority is the EMR reader (EMR row D5).

## What exists
- `src/publish-bundle.js` (F27): `buildPublishBundle` returns `{ ok, files: { path: canonicalText }, entries, manifest, manifestChecksum }` for the new artefacts only.
- `vendor/ccis/ccis-compile.js`: `canonicalize`, `checksumOf`.
- ED-80 (above). EMR parser: not read. Do not guess its checks.

## What to build (1 module, 1 test)
New `src/package-bundle.js`, pure, about 60 lines: `buildPackageBundle({ bundle, catalogue = null })` returns `{ ok, bundle: { format, artefacts }, text, sentence? }`.
- Documents come from F27's `files` (parsed canonical text), in `entries` order (id, then semver). Each item is `{ checksum, document }` with `checksum` equal to the market entry checksum (the test asserts it equals `checksumOf(canonicalize(document).text)`; if it does not, STOP and add an ED row).
- Refused with a fixed sentence: a bundle that is not `ok`, more than 60 artefacts, or canonical text over 1 MB (limits from ED-80, checked against the EMR reader when read).
- Dependencies: whether the EMR needs the pinned elements of a pathway inside the same bundle is read from the EMR parser. Default if the reader resolves pins from its own stored sets: new artefacts only. If it needs them in the bundle: add them from `catalogue.market` through `resolve`, within the 60 limit.
- `text` is `canonicalize(bundle).text`; no clock.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/publish-bundle.js`; from a read-only `git clone --depth 1` of the EMR repo (named here as the one other repo): the D5 package parser, found with `grep -rn "ccis-package-bundle" src`, only the line ranges that check the shape and limits; `DECISIONS.md` ED-80 (read above).

## Files to change
New: `src/package-bundle.js`, `test/package-bundle.test.js`. Edit: `CHANGELOG.md`, tracker rows, `DECISIONS.md` (ED-181: the EMR reader facts used). No EMR change, no mirror row. No dependency, no page change.

## Tests (at most 8 cases; no DOM)
1 shape and order: format, artefacts sorted, each item has `checksum` and `document`. 2 each checksum equals the market entry checksum and `checksumOf(canonicalize(document).text)`. 3 same bundle, same `text` (deterministic). 4 a bundle that is not ok is refused with the fixed sentence. 5 61 artefacts are refused. 6 text over the size limit is refused (small injected limit). 7 dependency rule from the EMR reader (one case, either way). 8 input bundle not changed; hostile text never appears in a sentence.

## Tests to run
New test, `publish-bundle`, then `node --test`, `npm run build:check`. At most 3 breakage checks: wrong order (case 1); checksum over the wrong text (case 2); drop the 60 limit (case 5). Restore each.

## Size guard
Module about 60 lines. If the EMR parser needs more than the shape and limits (for example signed fields or a schema file), STOP and split F27a1 for that part.

## Safety notes
Untrusted text only moves as canonical JSON. Nothing is sent or signed. No FHIR (ED-20). The EMR still lands everything as a draft for local review.

## Context impact
G1's runbook uses this file for the EMR import step; F28 and F29 (the market folder download) do not depend on it.
