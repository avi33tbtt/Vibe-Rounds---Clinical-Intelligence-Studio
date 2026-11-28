# Chunk D7a: an accepted package set goes through the existing review path

Prototype. Synthetic data only. Not for clinical use. EMR repo. Needs: D7 (DONE). Next: D8 (pathway). Decision: ED-90. Rules: standing rule 8 (author never reviews), ED-5; EMR `01-core.md`.

## Probe result (real files)
- `review.js` line 28: `POST /api/element-sets/:id/versions/:version/submit` (`sets:submit`: admin, doctor) already does everything D7a was meant to add: it re-checks the checksum and the definition, runs `lintStored` (line 18), moves a draft to `in_review`, stores `lint_json` and audits. D7 makes an ordinary draft version 1, so this route already accepts it. Approve and reject are at line 71 (`sets:review`, informaticians); publish is `sets:publish` (admin) in `sets.js` line 227.
- Writing a second submit route would copy those rules. ED-90: no new route. D7a becomes a test-only row that proves an imported draft takes the whole existing path and keeps its source columns.

## What to build
1. New `test/package-submit.test.js` (at most 6 cases, needs `TEST_DATABASE_URL`). Fixtures are small synthetic CCIS elements (copy the helpers from `test/package-accept.test.js` lines 1 to 30); each case stages and accepts through the D6 and D7 routes, never by SQL.
2. No production code, no migration. If a case shows the existing path refuses imported content (for example lint errors on every converted set), STOP, do not change `review.js`, and add a new row describing the gap.

## Files to read
`review.js` lines 28 to 70 and 71 to 105; `sets.js` lines 227 to 262; `test/package-accept.test.js` lines 1 to 30; `test/helpers.js` (`reviewers`, `approveVersion`, lines 38 to 60).

## Files to change
New: `test/package-submit.test.js`. Edit: `EMR_TASK_TRACKER.md` (mirror `ECO-D7a`). Nothing else.

## Tests
1. Accepted draft, submitted by the doctor who accepted it: `in_review`, `lint_json` stored, `submitted_by` is the session user; audit `set.submit` has no package text.
2. Nurse, viewer and informatician cannot submit it (403); a second submit of the same version is 409 `not_submittable`.
3. Lint outcome on a converted set: a clean set submits; if a fixture that lint rejects can be built from the converter (try a free-text field named like a dose without a citation), it stays `draft` with 422 `lint_errors`. If none can be built, state that in the notes and test the warnings path only.
4. Full path: submit, approve by an informatician (two if `needsTwoReviewers`), publish by admin; the version is `published` and the checksum is unchanged.
5. After publish the source artefact id, version and checksum still equal the package (insert-only columns) and the concept key is still in the stored definition.
6. The accepting doctor cannot approve or publish their own import (403); the creator is the accepter.
At most 3 breakage checks (e.g. accept stores a wrong source checksum, accept creates the version as `in_review`, drop the source columns). Run: the new test, `package-accept`, `sets`, `review-submit`, `review-rules`, `publish-needs-review`, `safety-routes`. Known baseline failure: one `safety-routes` specimens audit check.

## Size guard
1 test file. No dependency, no production change.

## Safety notes
The review rules are the safety control; this row only shows they apply unchanged to imported content. Demo content (ED-2).
