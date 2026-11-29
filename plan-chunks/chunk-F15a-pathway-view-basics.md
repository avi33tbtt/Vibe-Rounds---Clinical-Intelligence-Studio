# Chunk F15a: pathway composer view, basics (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F15 (the whole composer view) is over the size guard: text, exclusions, elements, sections with moves, and contexts with a report would be about 250 lines (the element view alone is 133). It is split: F15a basics (this row), F15b sections, F15c contexts and report. Each view is a separate mount in its own container, so F16 can wire them together. Not wired here; `index.html` unchanged.

## What exists
`src/pathway-form.js` (model: `setText`, `setExclusions`, `pickElement`, `removeElement`, `PATHWAY_TEXT_NAMES`, `PATHWAY_FORM_REFUSALS`). Pattern to copy: `src/element-form-view.js` (F9, 133 lines): `mountElementEditor({ document, root, onEdit })` returns `{ setForm, showResult, clear }`; the view holds no form state, calls no model function, reports edits through `onEdit`, draws only with `textContent` and `.value` through the vendored `ccis-app-dom.js` `makeDom`, one change and one click listener, `data-edit` / `data-name` attributes.

## What to build (1 module, 1 test)
New `src/pathway-form-view.js` (about 90 lines), `mountPathwayBasics({ document, root, onEdit })`, returns `{ setForm, showErrors, clear }`:
- `setForm(form, { available })`: draws six text controls (`id`, `name`, `version`, `publisherName`; `scope` and `intendedUse` as textareas), an exclusions textarea (one per line), the picked elements as a list (id, range, a Remove button), and an Add element select built from `available` (a list of `{ id, version }` for elements not yet picked; the view filters out picked ids) with an Add button.
- Read-only form (`editable` false): controls disabled and the sentence "Only a draft can be edited." shown. A note "Also holds members this form does not edit." when `kept` has any member; a count line "Stages: n (not edited here)."
- `showErrors(errors)`: puts each error sentence next to the control named by `where` (`text.<name>`, `elements.<i>`, `form`); plain text only.
- Edits reported: `{ kind: 'text', name, value }`, `{ kind: 'exclusions', value: [lines] }`, `{ kind: 'remove-element', id }`, `{ kind: 'add-element', id }`. The view never applies them.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/element-form-view.js` lines 1 to 60 and 100 to 133; `src/pathway-form.js` lines 34 to 46; `test/element-form-view.test.js` lines 1 to 30 (jsdom setup).

## Files to change
New: `src/pathway-form-view.js`, `test/pathway-form-view.test.js`. Edit: `CHANGELOG.md`, tracker rows (F15 becomes SPLIT; add F15a, F15b, F15c; F16 needs F15c). No dependency (jsdom already present). At most 1 `DECISIONS.md` row.

## Tests (at most 8 cases, jsdom)
1 draws the six texts, exclusions, two elements and the Add select without the picked ids; 2 a text edit and an exclusions edit call `onEdit` with the right shape and the view applies nothing; 3 Remove and Add report `remove-element` and `add-element`; 4 a non-editable form disables controls and shows the sentence; 5 `showErrors` marks `text.id`, `elements.1` and `form`; 6 hostile strings (`<img onerror>`, `<script>`) in every text, id and range appear as text, no element created; 7 `setForm` twice replaces the old controls and keeps one listener; 8 no inline handler attribute, no `innerHTML`, no `localStorage` in the module source.

## Tests to run
The new test, `element-form-view`, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a text with `innerHTML` (case 6); stop filtering picked ids from the select (case 1); skip the disabled state (case 4). Restore each.

## Size guard
Module about 90 lines. If it passes 120 lines, STOP and split the element list into F15d.

## Safety notes
Everything displayed comes from a package or an author and is untrusted (rule 9): plain text only, escaped, no URLs followed. Prototype banner stays on the page (F3 template). No FHIR (ED-20).

## Context impact
F15b draws sections into its own container; F15c draws contexts and the report. F16 mounts all three and applies edits with the model functions.
