# Chunk D19e: approve or reject a rule pack pin, plus two read routes (tracker D19e)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D19d (DONE). Next: D20. Rules: ED-6, ED-111 to ED-113, ED-114 to ED-116 (new), Studio rules 5, 6, 8, 13; EMR `01-core.md`.

## Probe result (real files, 2026-11-29)
- `rule_pack_pins` (039): id, `rule_pack_id`, `pathway_version_id`, `concepts`, `created_by` (the pinner), unique on the two ids. `rule_packs` (038): `created_by` is the accepter; no pack body in any list so far (ED-106).
- Reviewer pattern: migration 009 trigger `element_set_review_guard` (role `informatician`, never author or submitter, reason 1 to 1000 chars, UNIQUE per reviewer, forbid UPDATE, DELETE, TRUNCATE). Permission `sets:review` is informatician only. Next migration: **040**.
- Reads in this area are audited (`import.rule_packs_view`); reads need a guard that informaticians hold (`import:write` is admin and doctor only), so use `sets:read` (confirm at build in `permissions.js`).

## What to build
1. `migrations/040_rule_pack_pin_reviews.sql`: `rule_pack_pin_reviews` (id, `pin_id` FK UNIQUE, `reviewer_id` FK, `decision` approve or reject, `reason` 1 to 1000 chars, `created_at`). Insert trigger refuses a reviewer who is not an `informatician`, the pin's `created_by`, or the pack's `created_by`. UPDATE, DELETE, TRUNCATE refused by `forbid_change`; emr_app has SELECT and INSERT only. One decision per pin; a reject is final (a new pin needs a new pathway version or pack, ED-115).
2. `rule-pack-review.js` (at most 70 lines, `mountRulePackReview(app, pool)`): `POST /api/rule-pack-pins/:id/approve` and `/reject`, guard `sets:review`, body `{ reason }` only (400 `unknown_field` otherwise). One transaction: 404 unknown pin; 409 `already_decided`; 403-style refusal `own_pin` or `own_accept` (409) before the trigger; insert; audit `rule_pack_pin.approve` or `.reject` (ids and decision only, never the reason text) and `rule_pack_pin.review_refused`. Response `{ reviewId }`. Approving enables nothing and runs nothing.
3. `rule-pack-reads.js` (at most 70 lines, `mountRulePackReads`): `GET /api/rule-packs` (list: id, slug, title, source ids, pin count, approved pin count; no pack body) and `GET /api/rule-packs/:id` (pack, and each pin with `state`: `pinned`, `approved` or `rejected`, derived from the review row; reviewer name and reason). Guard `sets:read`; each read audited (`rule_pack.view`, `rule_packs.view`).
4. Small edits: `app.js` (two mounts), `test/safety-routes.test.js` (4 matrix rows, audit cases), `test/safety-data.test.js` (list `rule_pack_pin_reviews`), `EMR_TASK_TRACKER.md` (mirror `ECO-D19e`).

## Files to read at build
`review.js` lines 60 to 105 (decide route pattern); `rule-pack-pin.js` (whole, 41 lines); `rule-pack-staging.js` lines 60 to 106 (audited list and read); `test/rule-pack-pin.test.js` lines 12 to 64 (fixtures to reuse); `permissions.js` lines 5 to 20.

## Tests (new `test/rule-pack-review.test.js`, at most 8, PostgreSQL)
1 approve: row has reviewer from the session; read shows `approved`. 2 reject: read shows `rejected`; reason returned by the read, absent from the audit. 3 second decision on the same pin: `already_decided`. 4 the pinner and the pack accepter are refused (`own_pin`, `own_accept`), no row. 5 doctor, nurse 403; signed out 401; extra body field 400 (a body naming a user); empty or over-long reason 400. 6 list has counts and no pack body; read-one has the body and pin states. 7 a pin with no decision reads `pinned`, never approved. 8 database: no UPDATE, DELETE or TRUNCATE; emr_app SELECT and INSERT only; trigger refuses a non-informatician.
At most 3 breakage checks (drop the own-pin check, make "approved" true without a review row, put the reason in the audit). Run: the new test, `rule-pack-pin`, `rule-pack-accept`, `safety-routes`, `safety-data`, `safety-migrations`. Old baseline failures (safety-routes 7, safety-data 1) are named, not fixed.

## Size guard
1 migration, 2 modules, 1 test, small edits. STOP and split if either module passes 70 lines.

## Safety notes
Synthetic demo content (ED-2). Approval is a review of the pin, not an enabling: parameters stay disabled and nothing runs (D20 reads, D23 enables). An author is never the reviewer (rule 8).

## Decisions (added to `DECISIONS.md` with this chunk)
ED-114: a pin is approved by exactly one informatician decision, never the pinner or the pack's accepter; the state is derived, not stored. ED-115: a reject is final for that pin; a new pin needs another pathway version or pack. ED-116: reads use `sets:read` so informaticians can see what they review; the list never carries the pack body.
