# Chunk F21: analytics attach view (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F20 built the attach model (`src/analytics-attach.js`: `attachAnalytics`, `setRequirement`, `detachAnalytics`, `attachReport`). F21 draws it: the attached packages, a way to attach another, and the static compatibility report. Same pattern as F15a to F15c: the view holds no form state and calls no model function; F22 computes `available` and `report` and passes them in. Not wired, nothing stored, no clock, no network.

## What exists
`src/pathway-contexts-view.js` (F15c, 107 lines) is the pattern: `mountPathwayContexts({ document, root, onEdit })` returns `{ setForm, showErrors, clear }`; controls carry `data-edit` and `data-*`; one `change` and one `click` listener on `root`; text only through `textContent` or `.value` via `makeDom` (vendored `ccis-app-dom.js`); `READ_ONLY` comes from `src/pathway-form-view.js`; disabled controls when `!form.editable`. F20 form member: `form.analytics = [{ ref: { type, id, range|version }, requirement, kept }]`. Report shape (F20): `{ ok, packages: [{ id, requirement, outcome, outcomeLabel, needed, blocks }], pathway: { outcomeLabel }, dataReadiness, blocked }` or `{ ok: false, errors }`.

## What to build (1 new module, 1 test)
New `src/analytics-attach-view.js` (about 85 lines): `mountAnalyticsAttach({ document, root, onEdit })` returns `{ setForm, showErrors, clear }`.
- `setForm(form, { available = [], report = null })`; `available` is `[{ id, version }]`.
- One row per attached package: id, `ref.range ?? ref.version`, a requirement select (optional, required), a Detach button, and, when a report row exists for that id, its `outcomeLabel` and `needed` lines; a `blocks` row gets the sentence `BLOCKS`.
- Add control: a select of `available` ids not yet attached, a requirement select, an Attach button (sends nothing when none is chosen).
- Report area: pathway `outcomeLabel`, "Data readiness: Not assessed", and when `blocked` a line `BLOCKED`. Fixed sentence `STATIC_NOTE`: "Static check: the pieces fit, nothing more. It does not say a result is valid or may run." When `report.ok === false`, show its error sentences and nothing else.
- `onEdit` events: `{ kind: 'attach', id, requirement }`, `{ kind: 'requirement', id, requirement }`, `{ kind: 'detach', id }`. Exports: `STATIC_NOTE`, `BLOCKS`, `BLOCKED`.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/pathway-contexts-view.js`; `test/pathway-contexts-view.test.js` lines 1 to 40 (jsdom setup and element helper); `src/analytics-attach.js` (F20, for names only).

## Files to change
New: `src/analytics-attach-view.js`, `test/analytics-attach-view.test.js`. Edit: `CHANGELOG.md`, tracker row. `index.html` unchanged (the module is not imported by the page until F22; confirm with `build:check`). Any CSS is F22. No dependency. No new `DECISIONS.md` row unless a choice is made.

## Tests (at most 8 cases, jsdom, forms built with F14 and F20)
1 empty form: "No analytics attached." and the add control lists only `available`; 2 attached rows show id, version and requirement, `ref.version` also read; 3 Attach, requirement change and Detach send the exact events; Attach with nothing chosen sends nothing; 4 report rows show outcome label, `needed` and `BLOCKS` only for a blocking row; 5 `blocked` shows `BLOCKED`, data readiness reads "Not assessed", `STATIC_NOTE` always present; 6 `report.ok === false` shows the error sentences and no rows from a report; 7 read-only form disables every control and shows `READ_ONLY`; 8 hostile strings (`<img onerror>`, script text) in ids and `needed` stay text, no element is created, `showErrors` marks a place, no inline handlers or storage.

## Tests to run
The new test, `pathway-contexts-view` (shared helpers), then `node --test` and `npm run build:check`. At most 3 breakage checks: send Attach with an empty choice (case 3); show `BLOCKS` on every row (case 4); build one hostile id with `innerHTML` (case 8). Restore each.

## Size guard
Module about 85 lines, one test. If the module passes 110 lines, STOP and split the report area into F21a.

## Safety notes
The view only draws and reports; it never blocks or advises beyond the fixed sentences (rule 4). Package ids and `needed` text are untrusted: plain text only (rule 9). No FHIR (ED-20).

## Context impact
F22 wires it: mounts under the composer, computes `available` from the catalogue and workspace (analytics packages only), calls F20 on each event, passes `attachReport` output, adds CSS, rebuilds.
