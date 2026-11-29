// Studio page entry (rows F7, F10): the catalogue and the element editor. Prototype. Synthetic data only. Not for clinical use.
// Nothing is stored in the browser. Memory only: the loaded catalogue, the form being edited, the last good build and the workspace.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountCatalogueView, READY } from './catalogue-view.js';
import { listByType } from './catalogue.js';
import { mountElementEditor } from './element-form-view.js';
import { newForm, elementFromForm } from './element-form.js';
import { applyEdit, openFromCatalogue } from './editor-state.js';
import { emptyWorkspace, putArtefact, listArtefacts } from './workspace.js';

let current = null;
let refill = () => {};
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
  let workspace = emptyWorkspace();
  const button = (title) => { const b = el('button', title); b.type = 'button'; return b; };
  const [newBtn, openBtn, saveBtn] = [button('New element'), button('Open'), button('Save to workspace')];
  const pick = el('select');
  pick.setAttribute('aria-label', 'Element in the loaded catalogue');
  const bar = el('div');
  bar.append(newBtn, text(' '), pick, text(' '), openBtn, text(' '), saveBtn);
  const viewRoot = el('div');
  editorRoot.append(bar, viewRoot);

  const view = mountElementEditor({
    document,
    root: viewRoot,
    onEdit: (edit) => {
      if (form === null) return;
      if (edit.kind === 'build') {
        const r = elementFromForm(form);
        built = r.ok ? r.artefact : null;
        view.showResult(r);
        say(r.ok ? 'Built the element. It has not been checked against the CCIS layers yet.' : 'The form could not be built.');
        return;
      }
      const a = applyEdit(form, edit);
      if (!a.ok) return;
      form = a.form;
      built = null;
      if (a.redraw) view.setForm(form);
    },
  });
  const show = (f) => { form = f; built = null; view.setForm(f); };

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
}
export const currentCatalogue = () => current;
