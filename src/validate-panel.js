// Row F12: validate panel model. Pure: no DOM, no clock, no network, nothing stored.
// Prototype. Synthetic data only. Not for clinical use.
import { validateArtefact, LAYER_NAMES } from '../vendor/ccis/ccis-validator.js';
import { compileArtefact } from '../vendor/ccis/ccis-compile.js';

const NOTE = 'These are software checks. They say nothing about clinical safety.';
const NONE = 'There is no built question set to check. Build the question set first.';

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = (p) => (isObj(p) ? `line ${p.line}, column ${p.column}` : p === '' ? 'the top level' : String(p ?? ''));
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const freeze = (v) => {
  if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const k of Object.keys(v)) freeze(v[k]); }
  return v;
};
const item = (d) => ({ path: text(d.path), message: String(d.message ?? ''), hint: String(d.hint ?? '') });

export function validatePanel(artefact, { known = [], strictOwnership = false } = {}) {
  if (!isObj(artefact)) return freeze({ ok: false, sentence: NONE });
  const options = { known, strictOwnership };
  const result = validateArtefact(artefact, options);

  const layers = LAYER_NAMES.map((name, i) => {
    const l = result.layers[name];
    const out = { number: i + 1, name, outcome: l.outcome };
    if (l.reason) out.reason = l.reason;
    out.errors = l.diagnostics.filter((d) => d.severity === 'error').length;
    out.warnings = l.diagnostics.filter((d) => d.severity === 'warning').length;
    return out;
  });

  const groups = new Map();
  for (const d of result.diagnostics) {
    const key = `${d.ruleId}\u0000${d.severity}`;
    if (!groups.has(key)) groups.set(key, { ruleId: d.ruleId, severity: d.severity, count: 0, items: [] });
    const g = groups.get(key);
    g.count += 1;
    g.items.push(item(d));
  }
  const byRule = [...groups.values()].sort((a, b) => cmp(a.ruleId, b.ruleId) || cmp(a.severity, b.severity));

  const firstBad = layers.find((l) => l.outcome !== 'passed');
  const passed = result.outcome === 'no-errors-so-far' && !firstBad;

  let compile;
  if (!passed) {
    const l = firstBad ?? layers.find((x) => x.errors > 0);
    compile = { ok: false, sentence: l ? `Nothing was compiled: layer ${l.number} (${l.name}) did not pass.` : 'Nothing was compiled: the checks did not pass.' };
  } else {
    const c = compileArtefact(artefact, options);
    compile = c.ok
      ? { ok: true, checksum: c.compiled.checksum, bytes: c.compiled.canonical.length, warnings: c.compiled.warnings.map((w) => ({ ruleId: w.ruleId, path: text(w.path) })) }
      : { ok: false, sentence: String(c.reason), code: typeof c.code === 'string' ? c.code : undefined };
  }

  const m = isObj(artefact.manifest) ? artefact.manifest : {};
  return freeze({
    ok: true,
    subject: { id: m.id, type: m.type, version: m.version },
    outcome: passed ? 'passed' : 'failed',
    layers,
    byRule,
    summary: { errors: layers.reduce((n, l) => n + l.errors, 0), warnings: layers.reduce((n, l) => n + l.warnings, 0) },
    compile,
    note: NOTE,
  });
}
