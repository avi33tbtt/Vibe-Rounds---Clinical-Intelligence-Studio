// CATALOGUE VIEW (row F6): folder picker and grouped tables for a loaded market. Not wired into index.html (F7 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// Text from a market is untrusted: it reaches the page only through textContent (vendored ccis-app-dom.js). One change
// listener added with addEventListener, no inline handlers. Nothing is kept: no browser storage, no network, no clock.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { loadCatalogue, listByType } from './catalogue.js';

export const READY = 'Ready. No shared library is loaded and nothing has been run.';
export const EMPTY = 'This shared library holds no items.';
export const NOTICE = 'A loaded shared library is not a trusted one: a fingerprint shows the same bytes, not who published them or that they are safe. Validation records are software checks, not clinical safety.';
const COLUMNS = [['id', 'ID'], ['version', 'Version'], ['status', 'Status'], ['checksumShort', 'Fingerprint'], ['validationSummary', 'Validation record'], ['warningCount', 'Warnings']];

export function renderCatalogue(document, catalogue) {
  const { el } = makeDom(document);
  const groups = listByType(catalogue);
  const root = el('div');
  if (groups.length === 0) { root.append(el('p', EMPTY)); return root; }
  root.append(el('p', `Loaded ${catalogue.rows.length} entries in ${groups.length} groups. Every file matched its fingerprint in the index.`), el('p', NOTICE, 'muted'));
  for (const g of groups) {
    const wrap = el('div', undefined, 'table-wrap');
    const table = el('table');
    const head = el('tr');
    for (const [, title] of COLUMNS) head.append(el('th', title));
    table.append(el('thead'), el('tbody'));
    table.tHead.append(head);
    for (const row of g.rows) {
      const tr = el('tr');
      for (const [key] of COLUMNS) {
        const value = key === 'status' && row.deprecated ? `${row.status} (deprecated)` : row[key];
        tr.append(el('td', String(value ?? '')));
      }
      table.tBodies[0].append(tr);
    }
    wrap.append(table);
    root.append(el('h3', g.type), wrap);
  }
  return root;
}

export function renderRefusal(document, refusal) {
  const { el } = makeDom(document);
  const box = el('div', undefined, 'refusal');
  box.setAttribute('role', 'alert');
  box.append(el('strong', `Shared library refused (${refusal.id})`), el('p', refusal.sentence));
  const detail = Array.isArray(refusal.detail) ? refusal.detail : [];
  if (detail.length) {
    const list = el('ul');
    for (const d of detail) list.append(el('li', d));
    box.append(list);
  }
  box.append(el('p', 'Nothing was loaded.'));
  return box;
}

export function mountCatalogueView({ document, root, onState = () => {} }) {
  const { el, text } = makeDom(document);
  const input = el('input');
  input.type = 'file';
  input.multiple = true;
  input.setAttribute('webkitdirectory', '');
  input.setAttribute('aria-label', 'Choose shared library folder');
  const clear = el('button', 'Clear');
  clear.type = 'button';
  const result = el('div');
  result.setAttribute('aria-live', 'polite');
  const label = el('label', 'Shared library folder (a copy of the shared library folder on this device): ');
  label.append(input);
  root.append(el('h2', 'Catalogue'), label, text(' '), clear, result);

  let ticket = 0;
  const report = (s) => onState({ loaded: false, entries: 0, refused: false, message: READY, ...s });

  input.addEventListener('change', async () => {
    const mine = ++ticket;
    let outcome;
    try {
      const items = [];
      for (const f of Array.from(input.files ?? [])) items.push({ path: f.webkitRelativePath || f.name, text: await f.text() });
      outcome = loadCatalogue(items);
    } catch {
      outcome = { ok: false, refusal: { id: 'M-001', sentence: 'The picked files could not be read.', detail: [] } };
    }
    if (mine !== ticket) return; // a newer pick or Clear came first
    if (outcome.ok) {
      const n = outcome.catalogue.rows.length;
      result.replaceChildren(renderCatalogue(document, outcome.catalogue));
      report({ loaded: true, entries: n, message: `Shared library loaded: ${n} entries. Nothing has been run.`, catalogue: outcome.catalogue });
    } else {
      result.replaceChildren(renderRefusal(document, outcome.refusal));
      report({ refused: true, message: 'Shared library refused. Nothing was loaded.' });
    }
  });
  clear.addEventListener('click', () => {
    ticket += 1;
    input.value = '';
    result.replaceChildren();
    report({});
  });
  return { reset: () => { ticket += 1; input.value = ''; result.replaceChildren(); } };
}
