// CHECK PANEL (row F13a): the Check button, the F13 result view and the F11a concept ownership report, for the built element.
// Prototype. Synthetic data only. Not for clinical use. Text only through textContent; nothing is stored, published or sent.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { validatePanel } from './validate-panel.js';
import { mountValidatePanel } from './validate-panel-view.js';
import { ownershipReport, secondOwnerWarnings, renderOwnershipReport, renderWarnings } from './concept-report.js';

export const BUILD_FIRST = 'Build the question set first.';
export const PACKAGE_NOTE = 'The clinical item package is not part of this check.';

const idOf = (a) => a?.manifest?.id;

// Owner elements the built element names that are not loaded: CCIS skips their owner check (ED-161).
export function unresolvedOwners(built, known) {
  const have = new Set((Array.isArray(known) ? known : []).map(idOf));
  const seen = [];
  for (const f of Array.isArray(built?.fields) ? built.fields : []) {
    const id = f?.ownedBy?.element;
    if (typeof id === 'string' && !have.has(id) && !seen.includes(id)) seen.push(id);
  }
  return seen.map((id) => `Owner question set ${id} is not loaded, so its owner check was skipped.`);
}

export function mountCheckPanel({ document, root, getBuilt, getKnown, say, getConceptLabel = () => undefined }) {
  const { el, text } = makeDom(document);
  const button = el('button', 'Check');
  button.type = 'button';
  const resultRoot = el('div');
  const details = el('details');
  details.append(el('summary', 'Who defines this question'));
  const ownership = el('div');
  details.append(ownership);
  root.append(button, text(' '), resultRoot, details, el('p', PACKAGE_NOTE, 'muted'));
  const view = mountValidatePanel({ document, root: resultRoot });
  const clear = () => { view.clear(); ownership.replaceChildren(); };
  clear();

  button.addEventListener('click', () => {
    const built = getBuilt();
    if (!built) { say(BUILD_FIRST); return; }
    const known = (getKnown() ?? []).filter((a) => idOf(a) !== idOf(built));
    const result = validatePanel(built, { known });
    view.show(result);
    const sentences = [...secondOwnerWarnings(known, built, getConceptLabel()), ...unresolvedOwners(built, known)];
    ownership.replaceChildren(renderWarnings(document, sentences), renderOwnershipReport(document, ownershipReport([...known, built]), getConceptLabel()));
    say(result.ok ? `Checked: ${result.outcome}, ${result.summary.errors} errors, ${result.summary.warnings} warnings. Software checks only.` : result.sentence);
  });
  return { clear };
}
