# Chunk D22: rule prompts panel in the case screen (tracker D22)

Prototype. Synthetic data only. Not for clinical use. Repo: EMR. Needs: D21, D22a (both DONE). Next: D24 (browser acceptance; D23 stays LOCKED). Rules: ED-6, ED-118, ED-125, ED-126; Studio rules 4, 6, 12, 13; EMR `01-core.md` (server enforces; the page only shows).

## What to build
1. `modules/83-rule-prompts.js` (at most 90 lines, classic script, nothing runs at load), modelled on `modules/82-insights.js`:
   - state `RULES={caseId,ok,fires:[]}`; `rulesLoad(c)` calls `GET /api/cases/:id/rule-fires` when `c.serverId` and `srvCan('context:read')`; ignores the reply if another case was opened meanwhile.
   - `renderRules()`: panel `#rulesBox` shown only for a registered case with the permission; banner "Synthetic data, prototype. Not for clinical use. A prompt is a data-quality note, not advice."; one block per logged prompt: rule id, pack version, checksum (first 12 characters), the records read (the refs, e.g. `ob-3`), fired time and by whom; a dismissed prompt shows who, when and the reason and has no form; an open prompt has a reason input (maxlength 1000) and a Dismiss button. Prompts for an archived case are shown, with no form and no Run button. Empty state: "No rule prompt has been logged for this case." and a separate line when the list could not load.
   - `rulesRun()`: `POST /api/cases/:id/rule-run` (no body), then reload and render; shows how many packs ran and prompts were found, or the server message. `rulesDismiss(id)`: `POST /api/rule-fires/:id/dismiss` with `{ reason }` only; empty reason shows a toast and sends nothing.
   - Every string from the server goes through `escA`; ids in handlers through the numeric `Number()` form as in `ccisToggle`. Nothing is kept in the browser.
2. `emr-enhancer.html`: panel markup after `#ccisBox` (button "Run data-quality rules", `#rulesList`) and one `<script src="modules/83-rule-prompts.js">` line before `90-wire.js`.
3. `modules/50-cases.js`: one line calling `renderRules()` beside `renderCcis()` (line 109).
4. `modules/90-wire.js`: two actions `rulesRun`, `rulesDismiss` (the dismiss reads `#rule_reason_<id>`).

## Files to read at build (5 max)
`modules/82-insights.js` (pattern); `emr-enhancer.html` lines 205 to 222 and 525 to 548; `modules/90-wire.js` lines 195 to 208; `test/ccis-page.test.js` lines 1 to 40 (page harness); `test/modules-wire.test.js` (grep for the module list or load order it pins). Use `grep -n` for the rest.

## Files to change
New: `modules/83-rule-prompts.js`, `test/rule-prompts-page.test.js`. Edit: `emr-enhancer.html`, `modules/50-cases.js`, `modules/90-wire.js`, and a module-order or size test only if `test/modules-*.test.js` pins the script list (then the edit is one line and is named in the notes), `EMR_TASK_TRACKER.md` mirror row.

## Tests: `test/rule-prompts-page.test.js` (at most 8 cases)
Real page (jsdom) plus real server and PostgreSQL, as `ccis-page.test.js`; fixture (pathway, approved pin, case) copied from `test/rule-dismiss.test.js`. 1 doctor sees the panel and the banner, empty state first; 2 Run shows a prompt with rule id, version, records and the run counts; 3 Dismiss with a reason shows who, when and the reason and removes the form; 4 an empty reason sends no request (check the fetch log); 5 a nurse does not see the panel; 6 an archived case has no Run button and no dismiss form; 7 hostile text (a `<img onerror>` reason and a rule id with markup stored through the owner connection) renders as text; 8 a second Run adds a new, undismissed prompt. Test files stay under 8 cases.

## Size guard
1 module, 1 test file, small edits to 3 existing files. STOP and split if the module passes 90 lines (for example if message wording from the pack is wanted: that is a new row).

## Safety notes
Synthetic content (ED-2). The panel shows ids, versions, refs and the clinician's own dismissal text; no patient value or label. It never edits a rule, pack or pin, and offers no way to enable a parameter (D23 is LOCKED).

## Decisions to add on build (at most 3, prefix ED-)
ED-128: version 1 of the panel shows ids and the records read, not message wording; rebuilding wording from the pinned pack is a later row if wanted (ED-125 allows it).
