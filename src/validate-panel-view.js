// VALIDATE PANEL VIEW (row F13): draws a validatePanel result. Not wired into index.html (F13a does that).
// Prototype. Synthetic data only. Not for clinical use.
// Nothing is interactive. Text reaches the page only through textContent (vendored ccis-app-dom.js); no HTML is parsed.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { plainErrorNode } from './plain-error-node.js';

export const EMPTY_PANEL = 'Nothing has been checked yet.';
export const PLACES_NOTE = 'The places to change are listed under Details.';
const HEAD = ['Layer', 'Name', 'Outcome', 'Errors', 'Warnings', 'Reason'];

export function renderValidatePanel(document, result) {
  const { el } = makeDom(document);
  const root = el('div');
  if (!result || result.ok !== true) { root.append(el('p', result && result.sentence ? result.sentence : EMPTY_PANEL)); return root; }
  const s = result.subject ?? {};
  root.append(el('p', `Checked ${s.id}@${s.version}: ${result.outcome}. ${result.summary.errors} errors, ${result.summary.warnings} warnings.`));

  const table = el('table');
  const head = el('tr');
  for (const t of HEAD) head.append(el('th', t));
  table.append(el('thead'), el('tbody'));
  table.tHead.append(head);
  for (const l of result.layers) {
    const tr = el('tr');
    for (const v of [l.number, l.name, l.outcome === 'not-run' ? 'not run' : l.outcome, l.errors, l.warnings, l.reason ?? '']) tr.append(el('td', v));
    table.tBodies[0].append(tr);
  }
  const wrap = el('div', undefined, 'table-wrap');
  wrap.append(table);
  root.append(wrap);

  for (const g of result.byRule) {
    // Plain words first; the rule id, the places and the program's own wording sit inside Details.
    const lines = [`Severity: ${g.severity}. Found ${g.count} time${g.count === 1 ? '' : 's'}.`, ...g.items.map((i) => `${i.path}: ${i.message} ${i.hint}`.trim())];
    root.append(el('strong', g.severity === 'error' ? `Must fix (${g.count})` : `Worth a look (${g.count})`), plainErrorNode(el, { code: g.ruleId }, lines), el('p', PLACES_NOTE, 'muted'));
  }

  const c = result.compile;
  if (c.ok) {
    root.append(el('p', `Compiled. Fingerprint ${c.checksum}, ${c.bytes} bytes.`));
    for (const w of c.warnings) root.append(plainErrorNode(el, { code: w.ruleId, where: w.path }));
  } else if (typeof c.code === 'string') {
    root.append(plainErrorNode(el, { code: c.code, sentence: c.sentence }));
  } else {
    root.append(el('p', c.sentence));
  }
  root.append(el('p', result.note, 'muted'));
  return root;
}

export function mountValidatePanel({ document, root }) {
  root.setAttribute('aria-live', 'polite');
  const clear = () => root.replaceChildren(renderValidatePanel(document, null));
  clear();
  return { show: (result) => root.replaceChildren(renderValidatePanel(document, result)), clear };
}
