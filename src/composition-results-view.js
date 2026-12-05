// COMPOSITION VIEW, CHOICES AND RESULTS (row F18b): the shared-concept table, an owner choice per second-owner concept, blockers,
// revisions, notes and the group and pathway outcomes. Not wired into index.html (F19 does that). Prototype. Synthetic data only. Not for clinical use.
//
// The view holds no state and calls no model function: it renders the `composeAll` result it is given and reports each choice
// through `onEdit`. Text reaches the page only through textContent or a control's .value. One change-free click listener; no inline handlers.
import { conceptText } from './concept-label.js';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';

export const HINT_NOTE = 'A hint only: not shared until the authors agree.';
const arr = (x) => (Array.isArray(x) ? x : []);
const ref = (r) => (r ? `${r.element}.${r.key ?? r.field}` : 'none');

export function mountCompositionResults({ document, root, onEdit = () => {}, getConceptLabel = () => undefined }) {
  const { el } = makeDom(document);
  const area = el('div');
  root.append(area);

  const mark = (node, edit, concept) => { node.setAttribute('data-edit', edit); node.setAttribute('data-concept', concept); return node; };
  const button = (title, edit, concept) => { const b = mark(el('button', title), edit, concept); b.type = 'button'; return b; };

  function rowsOf(group) {
    if (group.ok === true) return arr(group.group?.sharedConcepts).map((s) => ({ concept: s.concept, status: 'ok', owner: s.owner, users: arr(s.fields), unit: null, shown: s.meaning }));
    return arr(group.report?.concepts);
  }

  function setResult({ result, choices = {} } = {}) {
    if (!result || !result.group) { area.replaceChildren(el('p', 'Nothing composed yet.', 'muted')); return; }
    const { group, pathway, pathwayNote } = result;
    const tbody = el('tbody');
    const rows = rowsOf(group);
    const statusCell = (st) => { const td = el('td'); td.append(el('span', st, st === 'ok' ? 'badge badge-ok' : 'badge badge-warn')); return td; };
    for (const r of rows) {
      const tr = el('tr', undefined, r.status === 'possible-duplicate' ? 'hint' : undefined);
      const users = arr(r.users).map(ref).join(', ');
      tr.append(el('td', conceptText(getConceptLabel(), r.concept)), statusCell(r.status), el('td', ref(r.owner)), el('td', users), el('td', r.unit ?? ''));
      const act = el('td');
      if (r.status === 'second-owner') {
        const select = mark(el('select'), 'pick', r.concept);
        for (const u of arr(r.users)) { const o = el('option', ref(u)); o.value = `${u.element}\u0000${u.key}`; select.append(o); }
        const cur = choices[r.concept];
        if (cur) select.value = `${cur.element}\u0000${cur.key}`;
        act.append(select, button('Choose', 'choose', r.concept), button('Clear choice', 'clear-choice', r.concept));
      } else if (r.status === 'possible-duplicate') act.append(el('span', HINT_NOTE));
      else if (choices[r.concept]) act.append(el('span', `Chosen owner: ${ref(choices[r.concept])} `), button('Clear choice', 'clear-choice', r.concept));
      tr.append(act);
      tbody.append(tr);
    }
    const head = el('thead'); const hr = el('tr');
    for (const h of ['Clinical item', 'Status', 'Owner', 'Users', 'Unit', 'Choice']) hr.append(el('th', h));
    head.append(hr);
    const table = el('table'); table.append(head, tbody);
    const list = (items, cls) => { const u = el('ul'); for (const t of items) u.append(el('li', t, cls)); return u; };
    const blockers = [...arr(group.blockers), ...arr(pathway?.blockers)].map((b) => `${b.status}: ${b.message}`);
    const revisions = arr(group.revisions).map((v) => `${ref(v)} becomes a user of ${ref(v.owner)}`);
    const notes = [...arr(group.notes), ...arr(pathway?.notes)];
    const groupLine = group.ok === true ? (group.ready ? 'Ready' : 'Not ready: owner revisions are open') : 'Blocked';
    const pathLine = pathway === null || pathway === undefined ? (pathwayNote?.sentence ?? 'Not built') : (pathway.ok ? 'Built' : 'Blocked');
    const kids = [el('p', `Group: ${groupLine}`), el('p', `Pathway: ${pathLine}`)];
    if (group.ok === false && group.sentence) kids.push(el('p', group.sentence, 'error'));
    kids.push(table);
    const seen = new Set(rows.map((r) => r.concept));
    for (const concept of Object.keys(choices).filter((k) => !seen.has(k))) { const p = el('p', `Choice for ${conceptText(getConceptLabel(), concept)} is not used. `); p.append(button('Clear choice', 'clear-choice', concept)); kids.push(p); }
    kids.push(list(blockers, 'error'), list(revisions), list(notes, 'muted'));
    area.replaceChildren(...kids);
  }

  root.addEventListener('click', (e) => {
    const t = e.target;
    if (!t || t.tagName !== 'BUTTON') return;
    const kind = t.getAttribute('data-edit'), concept = t.getAttribute('data-concept');
    if (kind === 'clear-choice') onEdit({ kind, concept });
    else if (kind === 'choose') {
      const s = [...root.querySelectorAll('select')].find((x) => x.getAttribute('data-concept') === concept);
      if (s && s.value !== '') { const [element, key] = s.value.split('\u0000'); onEdit({ kind, concept, element, key }); }
    }
  });

  return { setResult, clear: () => area.replaceChildren() };
}
