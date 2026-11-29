# Chunk F24b: rule builder view, rules (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F24 was split in F24a (basics, DONE), F24b (rules, this row) and F24c (tests and coverage). F24b draws the rules list of the same form, as a separate mount beside `mountRuleBasics`. Not wired (F26).

## What exists
`src/rule-form-rules.js` (F23a): `FORM_RULE_KINDS` (`missing`, `conflicting`), `RULE_EDIT_NAMES` (`id`, `severity`, `template`), `MAX_RULES` 20, `addRule(form, kind, inputIds)`, `setRule`, `setRuleInputs`, `removeRule`, `ruleShape(rule)` (null for any other shape), `ruleInputs(rule)`. Severity is `info` or `attention`. Errors `{ code, where, sentence }` with `where` as `rules.<i>`. Pattern to copy: `src/rule-form-view.js` (F24a, 110 lines): `mountRuleBasics({ document, root, onEdit })` returns `{ setForm, showErrors, clear }`; `data-edit`, `data-name`, `data-where`; one `change` and one `click` listener; text only through `textContent` or `.value`.

## What to build (1 module, 1 test)
New `src/rule-form-rules-view.js` (about 100 lines), `mountRuleList({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`:
- `setForm(form)`: one row per rule with `id` (input), `severity` (select: info, attention), `template` (textarea), the input ids it reads as selects built from `form.inputs` (one for `missing`, two for `conflicting`), a kind label and a Remove button. A rule of any other shape (`ruleShape` null) is shown as read-only text "Kept as it is. It can only be removed." with Remove only.
- Add rule: a kind select (missing, conflicting) and an Add rule button; hidden when 20 rules exist; disabled with a line "Declare inputs first." when `form.inputs` has none (two needed for conflicting).
- Fixed line: "A rule describes what to check. It never changes data." (rule 4). No control for a condition, number or literal (rule 3).
- Read-only form (`editable` false): controls disabled, "Only a draft can be edited." (reuse `READ_ONLY` from F24a).
- `showErrors(errors)`: each sentence next to the row named by `where`; plain text.
- Edits reported: `{ kind: 'add-rule', ruleKind, inputs }`, `{ kind: 'rule', index, name, value }`, `{ kind: 'rule-inputs', index, inputs }`, `{ kind: 'remove-rule', index }`. The view applies nothing.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/rule-form-view.js` (all, 110 lines); `src/rule-form-rules.js` lines 1 to 30; `test/rule-form-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/rule-form-rules-view.js`, `test/rule-form-rules-view.test.js`. Edit: `CHANGELOG.md`, tracker row F24b. `index.html` unchanged. No dependency. At most 1 `DECISIONS.md` row (ED-174).

## Tests (at most 8 cases, jsdom)
1 draws a missing and a conflicting rule with one and two input selects drawn from `form.inputs`; 2 id, severity and template edits report the right shape; 3 changing an input select reports `rule-inputs` with the full id list; 4 add and remove report their kinds; Add rule is hidden at 20 rules and disabled with no inputs; 5 an other-shaped rule shows the kept line and only Remove; 6 hostile strings in id, template and input ids never become markup; 7 a non-editable form disables controls and shows the sentence; 8 `showErrors` marks `rules.0` and `form`, a second call clears the first, `clear` empties the area, `setForm` twice leaves one set.

## Tests to run
New test, `rule-form-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a template with `innerHTML` (case 6); skip the disabled state (case 7); allow Add rule at 20 (case 4). Restore each.

## Size guard
About 100 lines. If it passes 140, STOP and move the add-rule control to F24b1.

## Safety notes
Text is untrusted (rule 9). No condition, threshold or number can be typed (rule 3). No clinical wording beyond the fixed lines. No FHIR (ED-20).

## Context impact
F24c draws tests and coverage over the same form; F25 runs a rule; F26 wires the mounts.
