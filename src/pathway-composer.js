// PATHWAY COMPOSER MOUNT (row F16b): the three composer views joined to the F16a state, with New, Open, Build, Check and Save.
// Prototype. Synthetic data only. Not for clinical use. Text only through textContent and .value; nothing is stored, published
// or sent. Not on the page yet (F16c).
import { displaysFromElements } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountPathwayBasics } from './pathway-form-view.js';
import { mountPathwaySections } from './pathway-sections-view.js';
import { mountPathwayContexts } from './pathway-contexts-view.js';
import { mountAnalyticsAttach } from './analytics-attach-view.js';
import { attachReport } from './analytics-attach.js';
import { packagesFrom, STUDIO_RUNTIME } from './analytics-sources.js';
import { mountCheckPanel } from './check-panel.js';
import { newPathwayForm, pathwayFromForm } from './pathway-form.js';
import { contextReport } from './pathway-contexts.js';
import { applyPathwayEdit, availableFor, openPathwayFromCatalogue } from './pathway-state.js';
import { elementsFrom } from './concept-report.js';
import { listByType } from './catalogue.js';

export const BUILD_FIRST = 'Build the pathway first.';
export const NOT_CHECKED = 'Built the pathway. It has not been checked against the CCIS layers yet.';
export const START_FIRST = 'Start a pathway first: New or Open.';
export const BUILD_FAILED = 'The pathway could not be built.';
export const NOT_APPLIED = 'That edit was not applied.';
export const CANNOT_SAVE = 'Only a draft can be edited. Nothing was saved.';
export const PICK_FIRST = 'Choose a pathway from the loaded catalogue first.';

// Build errors go to the view that owns the control they name; `form` and the rest go to the basics.
export const partOf = (e) => (/^sections(\.|$)/.test(e?.where) ? 1 : /^contexts(\.|$)/.test(e?.where) ? 2 : /^analytics(\.|$)/.test(e?.where) ? 3 : 0);

export function mountPathwayComposer({ document, root, getCatalogue, getWorkspace, onSave, say }) {
  const { el, text } = makeDom(document);
  const button = (title) => { const b = el('button', title); b.type = 'button'; return b; };
  const [newBtn, openBtn, saveBtn, buildBtn] = [button('New pathway'), button('Open'), button('Save to workspace'), button('Build pathway')];
  const pick = el('select');
  pick.setAttribute('aria-label', 'Pathway in the loaded catalogue');
  const bar = el('div');
  bar.append(newBtn, text(' '), pick, text(' '), openBtn, text(' '), saveBtn);
  const [basicsRoot, sectionsRoot, contextsRoot, analyticsRoot, buildRoot, checkRoot] = [el('div'), el('div'), el('div'), el('div'), el('div'), el('div')];
  buildRoot.append(buildBtn);
  root.append(bar, basicsRoot, sectionsRoot, contextsRoot, analyticsRoot, buildRoot, checkRoot);

  let form = null;
  let built = null;
  let report = null; // the static analytics report of the last Build, cleared by any edit
  const elements = () => elementsFrom({ catalogue: getCatalogue(), workspace: getWorkspace() });
  const packages = () => packagesFrom({ catalogue: getCatalogue(), workspace: getWorkspace() });
  const check = mountCheckPanel({ document, root: checkRoot, getBuilt: () => built, getKnown: elements, say, getConceptLabel: () => displaysFromElements(elements()) });
  const views = [
    mountPathwayBasics({ document, root: basicsRoot, onEdit: (e) => onEdit(e) }),
    mountPathwaySections({ document, root: sectionsRoot, onEdit: (e) => onEdit(e) }),
    mountPathwayContexts({ document, root: contextsRoot, onEdit: (e) => onEdit(e) }),
    mountAnalyticsAttach({ document, root: analyticsRoot, onEdit: (e) => onEdit(e) }),
  ];
  const showErrors = (errors) => views.forEach((v, i) => v.showErrors(errors.filter((e) => partOf(e) === i)));
  const drawAnalytics = () => views[3].setForm(form, { available: availableFor(form, packages()), report });
  const redrawAll = () => {
    const known = elements();
    views[0].setForm(form, { available: availableFor(form, known) });
    views[1].setForm(form);
    views[2].setForm(form, { report: contextReport(form, known) });
    drawAnalytics();
  };
  const show = (f) => { form = f; built = null; report = null; check.clear(); redrawAll(); };

  function onEdit(edit) {
    if (form === null) return;
    const a = applyPathwayEdit(form, edit, elements(), packages());
    if (!a.ok) { say(a.sentence ?? NOT_APPLIED); return; }
    form = a.form;
    built = null;
    check.clear();
    const had = report !== null;
    report = null;
    if (a.redraw) redrawAll();
    else if (had) drawAnalytics();
  }

  const refill = () => {
    const cat = getCatalogue();
    const rows = cat ? listByType(cat).filter((g) => g.type === 'pathway').flatMap((g) => g.rows) : [];
    pick.replaceChildren(...rows.map((r) => { const o = el('option', r.key); o.value = r.key; return o; }));
  };
  refill();

  newBtn.addEventListener('click', () => { show(newPathwayForm()); say('New pathway. Fill in the form, then Build.'); });
  openBtn.addEventListener('click', () => {
    const r = pick.value === '' ? { ok: false } : openPathwayFromCatalogue(getCatalogue(), pick.value);
    if (!r.ok) { say(PICK_FIRST); return; }
    show(r.form);
    say(r.form.editable ? `Opened ${pick.value}.` : `Opened ${pick.value} read-only. Only a draft can be edited.`);
  });
  buildBtn.addEventListener('click', () => {
    if (form === null) { say(START_FIRST); return; }
    const r = pathwayFromForm(form);
    built = r.ok ? r.artefact : null;
    check.clear();
    report = r.ok && form.analytics.length > 0 ? attachReport(form, [...elements(), ...packages()], STUDIO_RUNTIME) : null;
    drawAnalytics();
    showErrors(r.ok ? [] : r.errors);
    say(r.ok ? NOT_CHECKED : BUILD_FAILED);
  });
  saveBtn.addEventListener('click', () => {
    if (form !== null && !form.editable) { say(CANNOT_SAVE); return; }
    if (built === null) { say(BUILD_FIRST); return; }
    const r = onSave(built);
    say(r?.sentence ?? NOT_APPLIED);
  });
  return { refill, show };
}
