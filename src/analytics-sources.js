// ANALYTICS SOURCES (row F22): the analytics packages the Studio holds, and the runtime description for the static check.
// Pure: no DOM, clock, network, randomness or storage. Prototype. Synthetic data only. Not for clinical use.
import { ENGINE, OPERATOR_SET } from '../vendor/ccis/ccis-exec.js';
import { STANDARD_VERSION } from '../vendor/ccis/ccis-validation-record.js';
import { listByType, artefactOf } from './catalogue.js';
import { listArtefacts, getArtefact } from './workspace.js';

const isPackage = (a) => a !== null && typeof a === 'object' && a.manifest?.type === 'analytics-package';
const major = (v) => Number(String(v).split('.')[0]);

// Analytics packages of the catalogue and the workspace, keyed id@version; the workspace copy wins at the same key.
export function packagesFrom({ catalogue = null, workspace = null } = {}) {
  const byKey = new Map();
  if (catalogue) {
    for (const g of listByType(catalogue).filter((x) => x.type === 'analytics-package')) {
      for (const row of g.rows) { const r = artefactOf(catalogue, row.key); if (r.ok && isPackage(r.artefact)) byKey.set(row.key, r.artefact); }
    }
  }
  if (workspace) {
    for (const row of listArtefacts(workspace)) { const a = getArtefact(workspace, row.key); if (isPackage(a)) byKey.set(row.key, a); }
  }
  return [...byKey.values()];
}

// What this Studio tells the static check about the CCIS runtime. The limits are ceilings chosen here (ED-169), not executor defaults.
export const STUDIO_RUNTIME = Object.freeze({
  engine: ENGINE,
  operatorSet: Object.freeze({ name: OPERATOR_SET.name, majors: Object.freeze([major(OPERATOR_SET.version)]) }),
  limits: Object.freeze({ maxSteps: 100000, maxDepth: 256, maxOutputBytes: 100000 }),
  standardMajors: Object.freeze([major(STANDARD_VERSION)]),
});
