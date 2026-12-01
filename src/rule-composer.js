// RULE BUILDER MOUNT (row F26b): the three rule views and the rule tester joined to the F26a state, with New, Open, Build, Check and Save.
// Prototype. Synthetic data only. Not for clinical use. Text only through textContent and .value; nothing is stored, published
// or sent. No parameter value, threshold or enabled state can be set here (rule 3). Not on the page yet (F26c).
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountRuleBasics } from './rule-form-view.js';
import { mountRuleList } from './rule-form-rules-view.js';
import { mountRuleTests } from './rule-form-tests-view.js';
import { mountRuleTester } from './rule-tester-view.js';
import { mountCheckPanel } from './check-panel.js';
import { newRuleForm, rulePackFromForm } from './rule-form.js';
import { testCoverage } from './rule-form-tests.js';
import { applyRuleEdit, availablePathways, openRuleFormFromCatalogue } from './rule-state.js';
import { listByType, artefactOf } from './catalogue.js';
import { listArtefacts, getArtefact } from './workspace.js';

export const BUILD_FIRST = 'Build the record checks first.';
export const NOT_CHECKED = 'Built the record checks. They have not been checked against the CCIS layers yet.';
export const START_FIRST = 'Start a set of record checks first: New or Open.';
export const BUILD_FAILED = 'The record checks could not be built.';
export const NOT_APPLIED = 'That edit was not applied.';
export const CANNOT_SAVE = 'Only a draft can be edited. Nothing was saved.';
export const PICK_FIRST = 'Choose record checks from the loaded catalogue first.';

// Build errors go to the view that owns the control they name; everything else goes to the basics.
export const partOf = (e) => (/^rules(\.|$)/.test(e?.where) ? 1 : /^tests(\.|$)/.test(e?.where) ? 2 : 0);

export function mountRuleBuilder({ document, root, getCatalogue, getWorkspace, onSave, say }) {
  const { el, text } = makeDom(document);
  const button = (title) => { const b = el('button', title); b.type = 'button'; return b; };
  const [newBtn, openBtn, saveBtn, buildBtn] = [button('New record checks'), button('Open'), button('Save to work file'), button('Build record checks')];
  const pick = el('select');
  pick.setAttribute('aria-label', 'Record checks in the loaded catalogue');
  const bar = el('div');
  bar.append(newBtn, text(' '), pick, text(' '), openBtn, text(' '), saveBtn);
  const [basicsRoot, rulesRoot, testsRoot, buildRoot, checkRoot, testerRoot] = [el('div'), el('div'), el('div'), el('div'), el('div'), el('div')];
  buildRoot.append(buildBtn);
  root.append(bar, basicsRoot, rulesRoot, testsRoot, buildRoot, checkRoot, testerRoot);

  let form = null;
  let built = null;
  const pathways = () => {
    const byKey = new Map();
    const cat = getCatalogue();
    if (cat) for (const g of listByType(cat).filter((x) => x.type === 'pathway')) for (const row of g.rows) { const r = artefactOf(cat, row.key); if (r.ok) byKey.set(row.key, r.artefact); }
    const ws = getWorkspace();
    if (ws) for (const row of listArtefacts(ws)) { const a = getArtefact(ws, row.key); if (a?.manifest?.type === 'pathway') byKey.set(row.key, a); }
    return [...byKey.values()];
  };
  const check = mountCheckPanel({ document, root: checkRoot, getBuilt: () => built, getKnown: () => [], say });
  const mountTester = () => mountRuleTester({ document, root: testerRoot, getForm: () => form });
  const tester = { clear: () => { testerRoot.replaceChildren(); mountTester(); } };
  mountTester();
  const onEdit = (e) => edit(e);
  const views = [mountRuleBasics({ document, root: basicsRoot, onEdit }), mountRuleList({ document, root: rulesRoot, onEdit }), mountRuleTests({ document, root: testsRoot, onEdit })];
  const showErrors = (errors) => views.forEach((v, i) => v.showErrors(errors.filter((e) => partOf(e) === i)));
  const redrawAll = () => {
    views[0].setForm(form, { available: availablePathways(form, pathways()) });
    views[1].setForm(form);
    views[2].setForm(form, { coverage: testCoverage(form) });
  };
  const show = (f) => { form = f; built = null; check.clear(); tester.clear(); redrawAll(); };

  function edit(e) {
    if (form === null) return;
    const a = applyRuleEdit(form, e, pathways());
    if (!a.ok) { say(a.sentence ?? NOT_APPLIED); return; }
    form = a.form;
    built = null;
    check.clear();
    if (a.redraw) redrawAll();
  }

  const refill = () => {
    const cat = getCatalogue();
    const rows = cat ? listByType(cat).filter((g) => g.type === 'rule-pack').flatMap((g) => g.rows) : [];
    pick.replaceChildren(...rows.map((r) => { const o = el('option', r.key); o.value = r.key; return o; }));
  };
  refill();

  newBtn.addEventListener('click', () => { show(newRuleForm()); say('New record checks. Fill in the form, then Build.'); });
  openBtn.addEventListener('click', () => {
    const r = pick.value === '' ? { ok: false } : openRuleFormFromCatalogue(getCatalogue(), pick.value);
    if (!r.ok) { say(PICK_FIRST); return; }
    show(r.form);
    say(r.form.editable ? `Opened ${pick.value}.` : `Opened ${pick.value} read-only. Only a draft can be edited.`);
  });
  buildBtn.addEventListener('click', () => {
    if (form === null) { say(START_FIRST); return; }
    const r = rulePackFromForm(form);
    built = r.ok ? r.artefact : null;
    check.clear();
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
