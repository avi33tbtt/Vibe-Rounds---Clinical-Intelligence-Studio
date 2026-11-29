# Chunk F31: hostile-string sweep over the file-fed views (Studio repo)

Prototype. Synthetic data only. Not for clinical use.

## Why this row exists
F30a and F30b guard the source and the model-fed views one at a time. Two doors let outside text into the page: a picked market folder (catalogue) and an opened workspace file. Today the hostile cases sit in separate tests (`catalogue-view` case 4, `catalogue` case 5, `workspace` case 7, `workspace-file` case 6) and only look at one view each. F31 runs hostile files through the built page and checks the whole page after each step, including the views that read the loaded data later (editor, composer, composition, rules, publish).

## What to build (1 test file, no module)
New `test/file-fed-hostile.test.js`, at most 8 cases, built `index.html` in jsdom, with the same guard stubs as `test/workspace-file.test.js` lines 11 to 30 (fetch, storage, object URL). A helper `pageClean()` asserts: no `img`, `iframe`, `object`, `embed`, `[onerror]`, `[onclick]`, and `script` count equals the 1 build script (`wire-catalogue` case 7 counts it). Call it after every step.
1. Catalogue: a picked folder whose file path is `<img src=x onerror=alert(1)>.json`: the refusal box shows the text, `pageClean()`.
2. Catalogue: a market the gate refuses for markup in an artefact (CCIS-V6-002, as `catalogue.test.js` case 5 notes): refusal id and sentence shown as text, nothing loaded.
3. Catalogue: a market the gate accepts with the non-markup hostile string (`{{CSP}} $& __proto__ \u202e`) in purpose and a field label: Open from the catalogue puts it in the editor as `.value` text, Check and build still works, `pageClean()`.
4. Workspace load: a valid file whose artefact carries `<img src=x onerror=alert(1)>` in purpose and field label (the workspace accepts it, `workspace` case 7): status says "Opened a workspace", `pageClean()`.
5. After case 4, press Build in the publish section and Open in the editor: any refusal or value is text only, `pageClean()`.
6. Workspace load: an artefact id of `__proto__` or `Bad Id <script>` (W-005): refused with a fixed sentence plus "The workspace was not changed.", the earlier workspace is kept, status has none of the file text.
7. Workspace load: a file that is not JSON, one over `MAX_FILE_CHARS`, and one whose `format` field holds markup: each refused, status has none of the file text.
Fewer cases are fine if one repeats another.

## Files to read (5 at most)
This tracker; `plan-chunks/01-core.md`; `test/workspace-file.test.js` lines 8 to 35 and 98 to 105 (helpers and the existing hostile case); `test/wire-catalogue.test.js` lines 1 to 40 (market folder helpers); `src/catalogue-view.js` lines 41 to 60. Use `grep -n` for the rest.

## Files to change
New: `test/file-fed-hostile.test.js`. Edit: `CHANGELOG.md`, tracker rows. If markup reaches the DOM from a loaded file, STOP: say which view and add a row; do not fix a view here. No dependency, no page change, `index.html` unchanged.

## Tests to run
New test, `wire-catalogue`, `workspace-file`, `source-sweep`, then `node --test` and `npm run build:check`. At most 3 breakage checks: render a refusal detail with `innerHTML` (case 1); set an editor value through markup (case 3); put the file name into the status text (case 6). Restore each.

## Size guard
One test file, about 120 lines; the harness is copied from `workspace-file.test.js` and may be trimmed. No new module.

## Safety notes
Synthetic strings only. A scan of text is not proof of safety, so this adds dynamic cases to the F30a source scan. F32 (real Chrome) still runs after this. No FHIR (ED-20).

## Context impact
F32 adds one real-Chrome smoke test and the `puppeteer-core` pin, which needs your OK.
