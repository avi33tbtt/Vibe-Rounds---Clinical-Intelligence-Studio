// Task U1.4: would the EMR "CCIS insights" panel show every result of a stored run record? Synthetic data only. Not for clinical use.
// Pure. `panelText` is a copy of `ccisValue` in the EMR `modules/82-insights.js` (the panel is inline page code and cannot be imported):
// keep the two in step. The status words are NOT copied here (plan row U1.6): the caller passes the `statuses` list read from the EMR's
// `shared/ccis-status-words.json`, the same file the panel reads. Without it a state is shown as stored (dashes to spaces). The panel lists only the kinds below; any other kind would be left out of the screen without a warning.
// Output names outputIds and codes only, never a value.
export const PANEL_KINDS = ['value', 'classification', 'table'];

export function panelText(r, statuses = []) {
  if (r.state !== undefined) {
    const st = statuses.find((x) => x.state !== null && x.state === r.state);
    if (!st) return String(r.state).replace(/-/g, ' ');
    return st.label + (r.state === 'parameter-not-enabled' && r.dependsOnParameters ? ` (needs parameter: ${r.dependsOnParameters.join(', ')})` : '');
  }
  const v = r.value || {};
  if (r.kind === 'classification') return String(v.label);
  if (v.time) return String(v.time.value || v.time.state || '') + (v.time.zone ? ` (zone: ${v.time.zone})` : '');
  return `${v.amount} ${v.unit}`;
}

const isTable = (r) => r.kind === 'table' && r.value && r.state === undefined;

// -> [{ code, outputId }]; empty when the panel can show the whole record.
export function panelProblems(record, statuses = []) {
  const out = [];
  const results = record && Array.isArray(record.results) ? record.results : [];
  if (!record || !record.package || typeof record.package.id !== 'string' || typeof record.package.version !== 'string') out.push({ code: 'PANEL-PACKAGE', outputId: '' });
  if (!record || !record.engine || typeof record.engine.version !== 'string') out.push({ code: 'PANEL-ENGINE', outputId: '' });
  for (const r of results) {
    const id = String(r.outputId).slice(0, 80);
    if (!PANEL_KINDS.includes(r.kind)) { out.push({ code: 'PANEL-KIND', outputId: id }); continue; }
    if (isTable(r)) { if (!Array.isArray(r.value.columns) || !Array.isArray(r.value.rows)) out.push({ code: 'PANEL-TABLE', outputId: id }); continue; }
    if (/undefined/.test(panelText(r, statuses))) out.push({ code: 'PANEL-TEXT', outputId: id });
  }
  return out;
}
