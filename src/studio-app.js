// Studio page entry (rows F7, F10, F10a, F11b, F16c, F19b): the catalogue, the element editor, the pathway composer and the composition. Prototype. Synthetic data only. Not for clinical use.
// Nothing is stored in the browser. Memory only: the loaded catalogue, the form being edited, the last good build and the workspace.
import { firstLabel, packageLabels, displaysFromElements } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountCatalogueView, READY } from './catalogue-view.js';
import { SAMPLE_LABEL, libraryItems, workspaceText } from './sample.js';
import { listByType } from './catalogue.js';
import { mountElementEditor } from './element-form-view.js';
import { newForm, elementFromForm } from './element-form.js';
import { applyEdit, openFromCatalogue } from './editor-state.js';
import { emptyWorkspace, putArtefact, listArtefacts } from './workspace.js';
import { mountFieldConcepts } from './field-concepts.js';
import { mountCheckPanel } from './check-panel.js';
import { elementsFrom } from './concept-report.js';
import { workspaceDownload, workspaceFromFileText } from './workspace-file.js';
import { mountPageSections } from './page-mounts.js';
import { mountShell } from './studio-shell.js';
import { mountTour } from './tour-panel.js';
import { DEMO_TOUR } from './demo-tour.js';
import { BUILDER_TOUR } from './builder-tour.js';
import * as tourModel from './tour-model.js';
import { mountStartHere } from './start-here-view.js';
import { START_HERE, QUICK_LOOK_TOUR } from './start-here-data.js';
import { mountTermHelp } from './term-help-panel.js';
import * as termHelpModel from './term-help-model.js';
import { GLOSSARY } from './glossary-data.js';
import { describe as describeTerm } from './glossary.js';
import { TERM_HELP } from './glossary-help-data.js';

const shellSteps = document.getElementById('shell-steps');
const shellHelp = document.getElementById('shell-help');
const tour = mountTour({ document, el: makeDom(document).el, model: tourModel });
const startRoot = document.getElementById('start-here');
const TOURS = { demo: DEMO_TOUR, 'builder-pathway': BUILDER_TOUR }; // the tours that exist; the cards' own tours are added by U4.4 to U4.6
if (startRoot) mountStartHere({ document, root: startRoot, config: START_HERE, ready: Object.keys(TOURS), onTour: (id) => { if (TOURS[id]) tour.start(TOURS[id]); }, quick: { id: QUICK_LOOK_TOUR, label: 'Take a quick look at this page' } });
// U4.8a: a "?" after the Catalogue headings opens the glossary meaning. The catalogue redraws its headings, so the helper watches the section.
const catalogueRoot = document.getElementById('catalogue');
if (catalogueRoot) mountTermHelp({ document, el: makeDom(document).el, root: catalogueRoot, items: TERM_HELP, describe: (name) => describeTerm(GLOSSARY, name), model: termHelpModel });
if (shellSteps && shellHelp) mountShell({ document, stepsRoot: shellSteps, helpRoot: shellHelp, onTour: () => tour.start(DEMO_TOUR) });

let current = null;
let workspace = emptyWorkspace(); // one workspace shared by the element editor and the pathway composer
let refill = () => {};
let refillSections = () => {};
const status = document.getElementById('status');
const say = (message) => { if (status) status.textContent = message; };
const root = document.getElementById('catalogue');
if (!root) {
  say('The catalogue could not start: its place on the page is missing.');
} else {
  mountCatalogueView({
    document,
    root,
    // Row U3.3a: the built-in sample. The library goes through the same loader as a picked folder; the sample work file goes through the same reader as Open.
    sample: { label: SAMPLE_LABEL, items: libraryItems, onLoaded: () => { const r = workspaceFromFileText(workspaceText()); if (r.ok) workspace = r.workspace; } },
    onState: (state) => {
      current = state.catalogue ?? null;
      refill();
      refillSections();
      say(state.message);
    },
  });
  say(READY);
}

const editorRoot = document.getElementById('editor');
if (editorRoot) {
  const { el, text } = makeDom(document);
  let form = null;
  let built = null;
  const button = (title) => { const b = el('button', title); b.type = 'button'; return b; };
  const [newBtn, openBtn, saveBtn] = [button('New question set'), button('Open'), button('Save to work file')];
  const pick = el('select');
  pick.setAttribute('aria-label', 'Question set in the loaded catalogue');
  const bar = el('div');
  bar.append(newBtn, text(' '), pick, text(' '), openBtn, text(' '), saveBtn);
  const fileBar = el('div');
  const saveFileBtn = button('Save work file');
  const openFile = el('input');
  openFile.type = 'file';
  openFile.accept = '.json';
  openFile.setAttribute('aria-label', 'Open work file');
  fileBar.append(saveFileBtn, text(' Open work file: '), openFile);
  const conceptRoot = el('div');
  const viewRoot = el('div');
  const checkRoot = el('div');
  editorRoot.append(bar, fileBar, conceptRoot, viewRoot, checkRoot);

  const view = mountElementEditor({
    document,
    root: viewRoot,
    onEdit: (edit) => {
      if (form === null) return;
      if (edit.kind === 'build') {
        const r = elementFromForm(form);
        built = r.ok ? r.artefact : null;
        check.clear();
        view.showResult(r);
        say(r.ok ? 'Built the question set. It has not been checked against the CCIS layers yet.' : 'The form could not be built.');
        return;
      }
      const a = applyEdit(form, edit);
      if (!a.ok) return;
      form = a.form;
      built = null;
      check.clear();
      if (a.redraw) { view.setForm(form); concepts.refresh(); }
      if (edit.kind === 'field' && edit.name === 'key') concepts.refresh();
    },
  });
  const concepts = mountFieldConcepts({ document, root: conceptRoot, getForm: () => form, onChange: (f) => { form = f; built = null; check.clear(); }, say });
  const check = mountCheckPanel({ document, root: checkRoot, getBuilt: () => built, getKnown: () => elementsFrom({ catalogue: current, workspace }), say,
    getConceptLabel: () => firstLabel(packageLabels(concepts.package()), displaysFromElements(elementsFrom({ catalogue: current, workspace }))) });
  const show = (f) => { form = f; built = null; check.clear(); view.setForm(f); concepts.refresh(); };

  refill = () => {
    const rows = current ? listByType(current).filter((g) => g.type === 'contextual-element').flatMap((g) => g.rows) : [];
    pick.replaceChildren(...rows.map((r) => { const o = el('option', r.key); o.value = r.key; return o; }));
  };
  refill();

  newBtn.addEventListener('click', () => { show(newForm()); say('New question set. Fill in the form, then Check and build.'); });
  openBtn.addEventListener('click', () => {
    const r = pick.value === '' ? { ok: false } : openFromCatalogue(current, pick.value);
    if (!r.ok) { say('Choose a question set from the loaded catalogue first.'); return; }
    show(r.form);
    say(r.form.editable ? `Opened ${pick.value}.` : `Opened ${pick.value} read-only. Only a draft can be edited.`);
  });
  saveBtn.addEventListener('click', () => {
    if (form !== null && !form.editable) { say('Only a draft can be edited. Nothing was saved.'); return; }
    if (built === null) { say('Build the question set first.'); return; }
    const r = putArtefact(workspace, built);
    if (!r.ok) { say(r.sentence); return; }
    workspace = r.workspace;
    say(`Saved ${built.manifest.id}@${built.manifest.version} to the work file (${listArtefacts(workspace).length} items). Nothing has been published.`);
  });
  saveFileBtn.addEventListener('click', () => {
    const d = workspaceDownload(workspace);
    if (!d.ok) { say(d.sentence); return; }
    const url = URL.createObjectURL(new Blob([d.text], { type: 'application/json' }));
    const a = el('a');
    a.href = url;
    a.download = d.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // revoking at once can cancel the download in Chrome
    say(`Downloaded ${d.name} (${d.count} items). Nothing has been published.`);
  });
  openFile.addEventListener('change', async () => {
    const f = (openFile.files ?? [])[0];
    if (!f) return;
    let r;
    try { r = workspaceFromFileText(await f.text()); } catch { r = { ok: false, sentence: 'The file could not be read.' }; }
    if (!r.ok) { say(`${r.sentence} The work file was not changed.`); return; }
    const replaced = listArtefacts(workspace).length > 0;
    workspace = r.workspace;
    say(`Opened a work file with ${r.count} items.${replaced ? ' Your earlier work file was replaced.' : ''}`);
  });
}
const sections = mountPageSections({ document, getCatalogue: () => current, getWorkspace: () => workspace, setWorkspace: (w) => { workspace = w; }, say });
refillSections = sections.refill;
export const currentCatalogue = () => current;
