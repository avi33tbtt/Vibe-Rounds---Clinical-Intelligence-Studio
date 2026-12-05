// CONCEPT REPORT (row F11a): who owns each concept, who uses it, and a warning before a second owner. Not wired (F13).
// Prototype. Synthetic data only. Not for clinical use. Ownership comes from the vendored CCIS `conceptOwners` (B2a, ED-12),
// never from a label or a key. Element text is untrusted: textContent only. Pure apart from the view.
import { conceptText } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { conceptOwners } from '../vendor/ccis/ccis-concept-owners.js';
import { listByType, artefactOf } from './catalogue.js';
import { listArtefacts, getArtefact } from './workspace.js';

export const EMPTY_REPORT = 'No question set in the work file or the catalogue carries a clinical item.';
export const KEYS_NOTE = 'Different field keys for one clinical item are information, not an error: an owner and its users may use different keys.';
const isElement = (a) => a !== null && typeof a === 'object' && a.manifest?.type === 'contextual-element';
const freeze = (v) => { if (v !== null && typeof v === 'object') { Object.values(v).forEach(freeze); Object.freeze(v); } return v; };

// Contextual elements of the catalogue and the workspace, keyed id@version; the workspace copy wins at the same key.
export function elementsFrom({ catalogue = null, workspace = null } = {}) {
  const byKey = new Map();
  if (catalogue) {
    for (const g of listByType(catalogue).filter((x) => x.type === 'contextual-element')) {
      for (const row of g.rows) { const r = artefactOf(catalogue, row.key); if (r.ok && isElement(r.artefact)) byKey.set(row.key, r.artefact); }
    }
  }
  if (workspace) {
    for (const row of listArtefacts(workspace)) { const a = getArtefact(workspace, row.key); if (isElement(a)) byKey.set(row.key, a); }
  }
  return [...byKey.values()];
}

export function ownershipReport(artefacts) {
  const rows = conceptOwners(artefacts).map((r) => ({
    ...r,
    flags: [...(r.status === 'second-owner' ? ['second-owner'] : []), ...(r.status === 'needs-owner' ? ['needs-owner'] : []), ...(r.keys.length > 1 ? ['different-keys'] : [])],
  }));
  return freeze({ rows, summary: { concepts: rows.length, secondOwner: rows.filter((r) => r.status === 'second-owner').length, needsOwner: rows.filter((r) => r.status === 'needs-owner').length } });
}

// `candidate` is a built element. Its own older versions are ignored; two owner fields in one element are not a second owner.
export function secondOwnerWarnings(artefacts, candidate, labelOf) {
  if (!isElement(candidate)) return [];
  const id = candidate.manifest.id;
  const rows = conceptOwners([...(Array.isArray(artefacts) ? artefacts : []).filter((a) => isElement(a) && a.manifest.id !== id), candidate]);
  const out = [];
  for (const r of rows) {
    if (!r.owners.some((o) => o.element === id)) continue;
    const other = r.owners.find((o) => o.element !== id);
    if (other) out.push(`Clinical item ${conceptText(labelOf, r.concept)} is already owned by ${other.element}.${other.key}. Make this field a user of it, or choose another clinical item.`);
  }
  return out;
}

const names = (list) => list.map((x) => `${x.element}.${x.key}`).join(', ');
const FLAG_WORDS = { 'second-owner': 'second owner', 'needs-owner': 'needs owner', 'different-keys': 'different keys' };

export function renderOwnershipReport(document, report, labelOf) {
  const { el } = makeDom(document);
  const root = el('div');
  if (report.rows.length === 0) { root.append(el('p', EMPTY_REPORT)); return root; }
  root.append(el('p', `${report.summary.concepts} clinical items; ${report.summary.secondOwner} with a second owner; ${report.summary.needsOwner} without an owner.`), el('p', KEYS_NOTE, 'muted'));
  const wrap = el('div', undefined, 'table-wrap');
  const table = el('table');
  const head = el('tr');
  for (const t of ['Clinical item', 'Owner', 'Users', 'Field keys', 'Flags']) head.append(el('th', t));
  table.append(el('thead'), el('tbody'));
  table.tHead.append(head);
  for (const r of report.rows) {
    const tr = el('tr');
    const cell = (kind, text, list) => { const td = el('td'); if (list.length > 0) td.append(el('span', kind, 'badge badge-info'), el('span', ` ${text}`)); else td.append(el('span', text)); return td; };
    const flags = el('td');
    r.flags.forEach((f, i) => { if (i > 0) flags.append(el('span', ' ')); flags.append(el('span', FLAG_WORDS[f], f === 'different-keys' ? 'badge badge-info' : 'badge badge-warn')); });
    tr.append(el('td', conceptText(labelOf, r.concept)), cell('defines', names(r.owners), r.owners), cell('uses', names(r.users), r.users), el('td', r.keys.join(', ')), flags);
    table.tBodies[0].append(tr);
  }
  wrap.append(table);
  root.append(wrap);
  return root;
}

export function renderWarnings(document, warnings) {
  const { el } = makeDom(document);
  const list = el('ul');
  for (const w of warnings) list.append(el('li', w));
  return list;
}
