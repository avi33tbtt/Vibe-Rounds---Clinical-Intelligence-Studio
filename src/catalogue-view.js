// CATALOGUE VIEW (row F6): folder picker and grouped tables for a loaded market. Not wired into index.html (F7 does that).
// Prototype. Synthetic data only. Not for clinical use.
//
// Text from a market is untrusted: it reaches the page only through textContent (vendored ccis-app-dom.js). One change
// listener added with addEventListener, no inline handlers. Nothing is kept: no browser storage, no network, no clock.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { loadCatalogue, listByType } from './catalogue.js';
import { plainErrorNode } from './plain-error-node.js';
import { statusBadge, typeLabel } from './catalogue-badges.js';
import { GLOSSARY } from './glossary-data.js';

export const READY = 'Ready. No shared library is loaded and nothing has been run.';
export const EMPTY = 'This shared library holds no items.';
export const FIRST_RUN = 'New here? Load the built-in sample to look around. It is made-up data for learning, and nothing is published.';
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
        if (key === 'status') {
          // Icon + word + colour (never colour alone). The stored status is the badge's tooltip; an unknown status is shown as stored.
          const b = statusBadge(row.status, row.deprecated === true);
          const badge = el('span', `${b.icon} ${b.word}`, b.cls);
          badge.title = String(row.status ?? '');
          const td = el('td');
          td.append(badge);
          tr.append(td);
          continue;
        }
        tr.append(el('td', String(row[key] ?? '')));
      }
      table.tBodies[0].append(tr);
    }
    wrap.append(table);
    const t = typeLabel(g.type, GLOSSARY);
    const h = el('h3', t.label);
    if (t.label !== t.id) h.append(el('span', ` (${t.id})`, 'muted'));
    root.append(h, wrap);
  }
  return root;
}

export function renderRefusal(document, refusal) {
  const { el } = makeDom(document);
  const box = el('div', undefined, 'refusal');
  box.setAttribute('role', 'alert');
  const detail = Array.isArray(refusal.detail) ? refusal.detail : [];
  box.append(el('strong', 'The shared library was refused.'), plainErrorNode(el, { code: refusal.id, sentence: refusal.sentence }, detail));
  box.append(el('p', 'Nothing was loaded.'));
  return box;
}

// `sample` (row U3.3a, optional): { label, items(), onLoaded?() }. items() gives [{ path, text }] for the same loader the folder picker uses.
export function mountCatalogueView({ document, root, onState = () => {}, sample = null }) {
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
  // First-run card: one sentence and one button, shown until a shared library is loaded. Text is fixed here; the label comes from the sample file but goes in as text.
  const firstRun = el('div', undefined, 'note first-run');
  if (sample) {
    const go = el('button', 'Load the built-in sample');
    go.type = 'button';
    firstRun.append(el('p', FIRST_RUN), el('p', String(sample.label ?? ''), 'muted'), go);
    go.addEventListener('click', () => { void applyOutcome(Promise.resolve().then(() => loadCatalogue(sample.items())), true); });
  } else firstRun.hidden = true;
  root.append(el('h2', 'Catalogue'), firstRun, label, text(' '), clear, result);

  let ticket = 0;
  const report = (s) => onState({ loaded: false, entries: 0, refused: false, message: READY, ...s });

  const showCard = (on) => { if (sample) firstRun.hidden = !on; };
  async function applyOutcome(pending, fromSample = false) {
    const mine = ++ticket;
    let outcome;
    try { outcome = await pending; } catch {
      outcome = { ok: false, refusal: { id: 'M-001', sentence: 'The picked files could not be read.', detail: [] } };
    }
    if (mine !== ticket) return; // a newer pick or Clear came first
    if (outcome.ok) {
      const n = outcome.catalogue.rows.length;
      result.replaceChildren(renderCatalogue(document, outcome.catalogue));
      showCard(false);
      if (fromSample && typeof sample.onLoaded === 'function') { try { sample.onLoaded(); } catch { /* the library is loaded either way */ } }
      report({ loaded: true, entries: n, message: `Shared library loaded: ${n} entries. Nothing has been run.`, catalogue: outcome.catalogue });
    } else {
      result.replaceChildren(renderRefusal(document, outcome.refusal));
      showCard(true);
      report({ refused: true, message: 'Shared library refused. Nothing was loaded.' });
    }
  }
  input.addEventListener('change', () => {
    void applyOutcome((async () => {
      const items = [];
      for (const f of Array.from(input.files ?? [])) items.push({ path: f.webkitRelativePath || f.name, text: await f.text() });
      return loadCatalogue(items);
    })());
  });
  clear.addEventListener('click', () => {
    ticket += 1;
    input.value = '';
    result.replaceChildren();
    showCard(true);
    report({});
  });
  return { reset: () => { ticket += 1; input.value = ''; result.replaceChildren(); showCard(true); } };
}
