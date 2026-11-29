# Chunk F13: validate panel view (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F12 gives a pure result: eight layers, diagnostics grouped by rule id, compile and checksum. F13 draws it. The original F13 (view, Check button, ownership report, rebuild) was over the size guard, so it is split: F13 is the view with a jsdom test, not wired; new row F13a wires it (and shows the F11a ownership report and `known`). Nothing is stored, no clock, no network.

## What exists
`validatePanel(artefact, { known, strictOwnership })` returns a frozen `{ ok, sentence }` or `{ ok, subject, outcome, layers [{ number, name, outcome, reason?, errors, warnings }], byRule [{ ruleId, severity, count, items [{ path, message, hint }] }], summary, compile { ok, checksum, bytes, warnings [{ ruleId, path }] | sentence }, note }`. The F11a view (`renderOwnershipReport`) is the pattern: `makeDom` from vendored `ccis-app-dom.js`, text only through `textContent`, classes `table-wrap` and `muted` already in `studio-app.css`.

## What to build (1 module, 1 test, not wired)
`src/validate-panel-view.js`, pure DOM (about 80 lines):
- `renderValidatePanel(document, result)` returns one `div`:
  - `ok: false`: one `p` with `result.sentence`.
  - otherwise: a `p` "Checked <id>@<version>: <outcome>. <errors> errors, <warnings> warnings."; a table of the eight layers (columns Layer, Name, Outcome, Errors, Warnings, Reason; "not-run" shown as text "not run"); for each `byRule` group a `p` "<ruleId> (<severity>, <count>)" and a `ul` with "<path>: <message> <hint>" per item; a compile `p`: "Compiled. Checksum <checksum>, <bytes> bytes." plus a `ul` of warnings "<ruleId> at <path>", or the refusal sentence; the `note` as a `p` with class `muted`.
  - Nothing is interactive: no buttons, links or inputs. No HTML from the result is ever parsed.
- `mountValidatePanel({ document, root })` returns `{ show(result), clear() }`; `root` gets `aria-live="polite"`; `show` replaces the whole content.
- Fixed text exported: `EMPTY_PANEL = 'Nothing has been checked yet.'` shown by `clear()` and at mount.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `src/validate-panel.js` (the shape); `src/concept-report.js` lines 49 to 79 (view pattern); `test/concept-report.test.js` lines 1 to 12 and the jsdom case at the end (test pattern).

## Files to change
New: `src/validate-panel-view.js`, `test/validate-panel-view.test.js`. Edit: `CHANGELOG.md`, tracker rows. `index.html`, CSS and `studio-app.js` unchanged (F13a). No dependency, no `DECISIONS.md` row needed.

## Tests (at most 8 cases; jsdom; results come from `validatePanel` on synthetic elements built with the SDK `element()`, except case 6)
1 a good draft: outcome passed, eight layer rows, the checksum text equals the model's; 2 a broken element: failed, later layers say not run with their reasons, the compile sentence shown; 3 diagnostics: one heading per rule group with its count and one list item per item; 4 a passed result with a second-owner warning lists the warning; 5 `{ ok: false, sentence }` shows only the sentence; 6 a hand-made result whose message, path, hint, id and checksum are `<img src=x onerror=alert(1)>` strings: no `img`, `script` or any child element beyond the expected ones, and the text is present as text; 7 `show` twice replaces the content, `clear` gives `EMPTY_PANEL`; 8 no `button`, `a`, `input`, `select` or `[onclick]` anywhere, and the note line is present.

## Tests to run
The new test, `validate-panel`, `concept-report`, then `node --test` and `npm run build:check`. At most 3 breakage checks: set `innerHTML` for the message (case 6); skip the reason cell (case 2); show only the first rule group (case 3). Restore each.

## Size guard
One module of about 80 lines, one test. If it passes 110 lines, STOP and report which part to split.

## Safety notes
Diagnostic text comes from the validator and reaches the page only through `textContent` (rule 9). Software checks are not clinical validation (rule 4, ED-2). All content synthetic. No FHIR (ED-20).

## Context impact
F13a mounts this view under the element editor, adds a Check button after Build, passes `known` from `elementsFrom` (and the raw concept package when loaded), shows the F11a report and second-owner warnings, adds CSS if needed, and rebuilds `index.html`.
