// CCIS VALIDATOR, row 5.3a: layer 5 checks that every decision-node input routes its missing and conflicting states. Prototype. Synthetic data only.
// Pure. Layout and logic only: no clinical number, no recommendation. A node or input that is not an object is skipped, never guessed.
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const arr = (x) => (Array.isArray(x) ? x : []);
const diag = (severity, ruleId, path, message, hint) => ({ severity, ruleId, path, message, hint });

export const MISSING_STATES = ['absent', 'unknown', 'not-collected', 'conflicting'];

export const GRAPH_RULES = [
  { ruleId: 'CCIS-V5-054', layer: 5, severity: 'warning', summary: 'No outcome of a node handles a missing or conflicting state of an input other than the first.' },
  { ruleId: 'CCIS-V5-055', layer: 5, severity: 'warning', summary: 'An answer outcome tests only missing states, so missing data would be answered as a finding.' },
];

export function nodeCoverageChecks(doc) {
  const out = [];
  arr(isObj(doc) ? doc.nodes : []).forEach((node, i) => {
    if (!isObj(node)) return;
    const base = `/nodes/${i}`;
    const outcomes = arr(node.outcomes).filter(isObj);
    const inputs = arr(node.inputs).filter(isObj);
    inputs.slice(1).forEach((inp) => {
      if (typeof inp.key !== 'string') return;
      const seen = new Set();
      outcomes.forEach((o) => arr(o.when).forEach((w) => isObj(w) && w.input === inp.key && seen.add(w.is)));
      const gaps = MISSING_STATES.filter((s) => !seen.has(s));
      if (gaps.length) {
        out.push(diag('warning', 'CCIS-V5-054', `${base}/outcomes`,
          `No outcome of node "${node.id}" handles the input "${inp.key}" when it is in the state ${gaps.map((s) => `"${s}"`).join(', ')}.`,
          'Add an outcome for each missing state. Missing data must never fall through as normal.'));
      }
    });
    arr(node.outcomes).forEach((o, j) => {
      if (!isObj(o) || o.kind !== 'answer') return;
      const when = arr(o.when);
      if (when.length && when.every((w) => isObj(w) && MISSING_STATES.includes(w.is))) {
        out.push(diag('warning', 'CCIS-V5-055', `${base}/outcomes/${j}`,
          `The answer outcome "${o.id}" of node "${node.id}" tests only missing states, so missing data would be answered as if it were a finding.`,
          'Use a missing-data, conflicting or indeterminate outcome for missing states.'));
      }
    });
  });
  return out;
}
