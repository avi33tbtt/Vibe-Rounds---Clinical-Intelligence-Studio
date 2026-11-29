// Studio page entry (rows F7, F10, F10a, F11b, F16c, F19b): the catalogue, the element editor, the pathway composer and the composition. Prototype. Synthetic data only. Not for clinical use.
// Nothing is stored in the browser. Memory only: the loaded catalogue, the form being edited, the last good build and the workspace.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountCatalogueView, READY } from './catalogue-view.js';
import { listByType } from './catalogue.js';
import { mountElementEditor } from './element-form-view.js';
import { newForm, elementFromForm } from './element-form.js';
import { applyEdit, openFromCatalogue } from './editor-state.js';
import { emptyWorkspace, putArtefact, listArtefacts } from './workspace.js';
import { mountFieldConcepts } from './field-concepts.js';
import { mountCheckPanel } from './check-panel.js';
import { elementsFrom } from './concept-report.js';
import { workspaceDownload, workspaceFromFileText } from './workspace-file.js';
import { mountPathwayComposer } from './pathway-composer.js';
import { mountComposition } from './composition-mount.js';
import { mountRuleBuilder } from './rule-composer.js';

let current = null;
let workspace = emptyWorkspace(); // one workspace shared by the element editor and the pathway composer
let refill = () => {};
let refillComposer = () => {};
let refillComposition = () => {};
let refillRules = () => {};
const status = document.getElementById('status');
const say = (message) => { if (status) status.textContent = message; };
const root = document.getElementById('catalogue');
if (!root) {
  say('The catalogue could not start: its place on the page is missing.');
} else {
  mountCatalogueView({
    document,
    root,
    onState: (state) => {
      current = state.catalogue ?? null;
      refill();
      refillComposer();
      refillComposition();
      refillRules();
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
  const [newBtn, openBtn, saveBtn] = [button('New element'), button('Open'), button('Save to workspace')];
  const pick = el('select');
  pick.setAttribute('aria-label', 'Element in the loaded catalogue');
  const bar = el('div');
  bar.append(newBtn, text(' '), pick, text(' '), openBtn, text(' '), saveBtn);
  const fileBar = el('div');
  const saveFileBtn = button('Save workspace');
  const openFile = el('input');
  openFile.type = 'file';
  openFile.accept = '.json';
  openFile.setAttribute('aria-label', 'Open workspace');
  fileBar.append(saveFileBtn, text(' Open workspace: '), openFile);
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
        say(r.ok ? 'Built the element. It has not been checked against the CCIS layers yet.' : 'The form could not be built.');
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
  const check = mountCheckPanel({ document, root: checkRoot, getBuilt: () => built, getKnown: () => elementsFrom({ catalogue: current, workspace }), say });
  const show = (f) => { form = f; built = null; check.clear(); view.setForm(f); concepts.refresh(); };

  refill = () => {
    const rows = current ? listByType(current).filter((g) => g.type === 'contextual-element').flatMap((g) => g.rows) : [];
    pick.replaceChildren(...rows.map((r) => { const o = el('option', r.key); o.value = r.key; return o; }));
  };
  refill();

  newBtn.addEventListener('click', () => { show(newForm()); say('New element. Fill in the form, then Check and build.'); });
  openBtn.addEventListener('click', () => {
    const r = pick.value === '' ? { ok: false } : openFromCatalogue(current, pick.value);
    if (!r.ok) { say('Choose an element from the loaded catalogue first.'); return; }
    show(r.form);
    say(r.form.editable ? `Opened ${pick.value}.` : `Opened ${pick.value} read-only. Only a draft can be edited.`);
  });
  saveBtn.addEventListener('click', () => {
    if (form !== null && !form.editable) { say('Only a draft can be edited. Nothing was saved.'); return; }
    if (built === null) { say('Build the element first.'); return; }
    const r = putArtefact(workspace, built);
    if (!r.ok) { say(r.sentence); return; }
    workspace = r.workspace;
    say(`Saved ${built.manifest.id}@${built.manifest.version} to the workspace (${listArtefacts(workspace).length} artefacts). Nothing has been published.`);
  });
  saveFileBtn.addEventListener('click', () => {
    const d = workspaceDownload(workspace);
    if (!d.ok) { say(d.sentence); return; }
    const url = URL.createObjectURL(new Blob([d.text], { type: 'application/json' }));
    const a = el('a');
    a.href = url;
    a.download = d.name;
    a.click();
    URL.revokeObjectURL(url);
    say(`Downloaded ${d.name} (${d.count} artefacts). Nothing has been published.`);
  });
  openFile.addEventListener('change', async () => {
    const f = (openFile.files ?? [])[0];
    if (!f) return;
    let r;
    try { r = workspaceFromFileText(await f.text()); } catch { r = { ok: false, sentence: 'The file could not be read.' }; }
    if (!r.ok) { say(`${r.sentence} The workspace was not changed.`); return; }
    const replaced = listArtefacts(workspace).length > 0;
    workspace = r.workspace;
    say(`Opened a workspace with ${r.count} artefacts.${replaced ? ' Your earlier workspace was replaced.' : ''}`);
  });
}
// One save used by the composer and the composition: put in the shared workspace, keep the new workspace, say the count.
const saveToWorkspace = (artefact) => {
  const r = putArtefact(workspace, artefact);
  if (!r.ok) return { ok: false, sentence: r.sentence };
  workspace = r.workspace;
  return { ok: true, sentence: `Saved ${artefact.manifest.id}@${artefact.manifest.version} to the workspace (${listArtefacts(workspace).length} artefacts). Nothing has been published.` };
};
const composerRoot = document.getElementById('composer');
if (composerRoot) {
  const composer = mountPathwayComposer({ document, root: composerRoot, getCatalogue: () => current, getWorkspace: () => workspace, say, onSave: saveToWorkspace });
  refillComposer = composer.refill;
}
const compositionRoot = document.getElementById('composition');
if (compositionRoot) {
  const composition = mountComposition({ document, root: compositionRoot, getCatalogue: () => current, getWorkspace: () => workspace, say, onSave: saveToWorkspace });
  refillComposition = composition.refill;
}
const rulesRoot = document.getElementById('rules');
if (rulesRoot) {
  const rules = mountRuleBuilder({ document, root: rulesRoot, getCatalogue: () => current, getWorkspace: () => workspace, say, onSave: saveToWorkspace });
  refillRules = rules.refill;
}
export const currentCatalogue = () => current;
