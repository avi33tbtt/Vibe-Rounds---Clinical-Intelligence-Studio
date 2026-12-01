// COMPOSITION MOUNT (row F19a): the inputs and results views joined to the F17 composition model, with New, Compose and Save.
// Prototype. Synthetic data only. Not for clinical use. Text only through textContent and .value; nothing is stored, published
// or sent. Not on the page yet (F19b).
import { displaysFromElements } from './concept-label.js';
import { elementsFrom } from './concept-report.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { mountCompositionInputs } from './composition-view.js';
import { mountCompositionResults } from './composition-results-view.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, pickPathway, removePathway, chooseOwner, clearChoice, pathwaysFrom, composeAll } from './composition.js';

export const START_FIRST = 'Start a composition first: New composition.';
export const COMPOSE_FIRST = 'Compose first.';
export const CANNOT_SAVE = 'Compose a ready group and a built pathway first. Nothing was saved.';
export const NOT_APPLIED = 'That edit was not applied.';

export function mountComposition({ document, root, getCatalogue, getWorkspace, onSave, say }) {
  const { el, text } = makeDom(document);
  const button = (title) => { const b = el('button', title); b.type = 'button'; return b; };
  const [newBtn, composeBtn, saveBtn] = [button('New composition'), button('Compose'), button('Save to work file')];
  const bar = el('div');
  bar.append(newBtn);
  const [inputsRoot, actionRoot, resultsRoot] = [el('div'), el('div'), el('div')];
  actionRoot.append(composeBtn, text(' '), saveBtn);
  root.append(bar, inputsRoot, actionRoot, resultsRoot);

  let c = null;
  let result = null;
  const sources = () => ({ catalogue: getCatalogue(), workspace: getWorkspace() });
  const inputs = mountCompositionInputs({ document, root: inputsRoot, onEdit: (e) => onEdit(e) });
  const results = mountCompositionResults({ document, root: resultsRoot, onEdit: (e) => onEdit(e), getConceptLabel: () => displaysFromElements(elementsFrom(sources())) });
  const redraw = () => inputs.setComposition(c, { available: pathwaysFrom(sources()) });

  function compose() {
    result = composeAll(c, sources());
    results.setResult({ result, choices: c.choices });
    const g = result.group;
    const line = g.ok === false ? (g.sentence ?? 'The group is blocked.') : g.ready ? 'The group is ready.' : 'The group is not ready: owner revisions are open.';
    say(`${line} ${result.pathway === null ? (result.pathwayNote?.sentence ?? '') : result.pathway.ok ? 'The pathway was built.' : 'The pathway is blocked.'}`.trim());
  }
  const show = (next) => { c = next; result = null; results.clear(); inputs.showNote(''); redraw(); };

  function onEdit(edit) {
    if (c === null) return;
    const k = edit?.kind;
    let r;
    if (k === 'text') r = setCompositionText(c, edit.name, edit.value);
    else if (k === 'exclusions') r = setCompositionExclusions(c, edit.value);
    else if (k === 'pathway-exclusions') r = setPathwayExclusions(c, edit.value);
    else if (k === 'pick') r = pickPathway(c, edit.key, pathwaysFrom(sources()));
    else if (k === 'unpick') r = removePathway(c, edit.key);
    else if (k === 'choose') r = chooseOwner(c, edit.concept, edit.element, edit.key);
    else if (k === 'clear-choice') r = clearChoice(c, edit.concept);
    else { say(NOT_APPLIED); return; }
    if (!r.ok) { inputs.showNote(r.sentence ?? NOT_APPLIED); say(r.sentence ?? NOT_APPLIED); return; }
    c = r.composition;
    inputs.showNote('');
    if (k === 'choose' || k === 'clear-choice') { if (result !== null) compose(); return; }
    result = null;
    results.clear();
    if (k === 'pick' || k === 'unpick') redraw();
  }

  newBtn.addEventListener('click', () => { show(newComposition()); say('New composition. Fill in the texts and pick at least two pathways, then Compose.'); });
  composeBtn.addEventListener('click', () => { if (c === null) { say(START_FIRST); return; } compose(); });
  saveBtn.addEventListener('click', () => {
    if (result === null) { say(COMPOSE_FIRST); return; }
    const g = result.group;
    if (!(g.ok === true && g.ready === true && result.pathway?.ok === true)) { say(CANNOT_SAVE); return; }
    const a = onSave(g.group);
    if (!a?.ok) { say(a?.sentence ?? NOT_APPLIED); return; }
    const b = onSave(result.pathway.pathway);
    say(`${a.sentence} ${b?.sentence ?? NOT_APPLIED}`);
  });

  return { refill: () => { if (c !== null) redraw(); }, show };
}
