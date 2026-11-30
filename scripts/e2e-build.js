// Task U1.3, part 1: build the publish files the way the Studio does, from code, with no browser. Synthetic data only. Not for clinical use.
// It is the F33c flow (CCIS scripts/build-ecosystem-dm-ckd.js; Studio test/run-bundle.test.js) made reusable:
// ten elements and the dm and ckd pathways go into a workspace, are composed into the dm-ckd pathway, and are published as
//   shareText   the one file for the Marketplace (`studio-market-files/1`, task U1.2)
//   packageText the one file for the EMR (`ccis-package-bundle/1`, with the CCIS terminology package, F27c)
// Reads: Studio `test/fixtures/ecosystem/` (author text), and a CCIS checkout (`market-ecosystem/` analytics, the terms file).
// No network, no clock, no randomness. Errors name a code and an id, never artefact text.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { newComposition, setCompositionText, setCompositionExclusions, setPathwayExclusions, pickPathway, chooseStages, chooseStandard, addExtraAnalytics, composeAll } from '../src/composition.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { buildPackageBundle } from '../src/package-bundle.js';
import { shareFile } from '../src/publish-share.js';
import { loadMarket, indexText } from '../vendor/ccis/ccis-market.js';

export const FIXTURES = new URL('../test/fixtures/ecosystem/', import.meta.url);
export const TERMS_PATH = 'ccis/examples/ecosystem/ecosystem.local-terms.terminology-package.json';
export const ELEMENTS = ['core.presentation', 'core.examination', 'core.assessment-plan', 'core.vitals', 'core.fluid-balance', 'core.event-times', 'dm.core', 'dm.glycaemic-monitoring', 'ckd.core', 'ckd.kidney-function'];
export const sha256 = (text) => createHash('sha256').update(text).digest('hex');

const fail = (code, id = '') => { throw new Error(`E2E-BUILD ${code}${id ? ` ${String(id).slice(0, 80).replace(/[^\w.@/-]/g, '?')}` : ''}`); };
const read = (url) => JSON.parse(readFileSync(url, 'utf8'));

// -> { shareText, packageText, entries: [{ id, version, type }], catalogueEntries, counts }
export function buildStudioFiles({ ccisDir, fixtures = FIXTURES }) {
  const rd = (name) => read(new URL(name, fixtures));
  const DM = rd('dm.pathway.json');
  let w = emptyWorkspace();
  const put = (a) => { const r = putArtefact(w, a); if (!r.ok) fail('PUT', a && a.manifest && a.manifest.id); w = r.workspace; };
  for (const a of [...ELEMENTS.map((id) => rd(`${id}.element.json`)), DM, rd('ckd.pathway.json')]) put(a);

  let c = newComposition();
  const text = { id: 'dm-ckd.group', name: 'Diabetes and kidney disease elements', version: '0.1.0', publisherName: 'Synthetic test publisher', purpose: 'Demo composition of two pathways.', setting: 'Any demo setting.', population: 'Synthetic people only.', rationale: 'Demonstration only.', origin: 'Synthetic demonstration.', basis: 'None. No clinical source.', pathwayId: 'dm-ckd', pathwayName: 'Diabetes and kidney disease documentation', pathwayVersion: '0.1.0', scope: 'Documentation of the information recorded for a person with diabetes and chronic kidney disease in the synthetic demo. Describes information needed only.', intendedUse: DM.intendedUse };
  for (const [name, value] of Object.entries(text)) c = setCompositionText(c, name, value).composition;
  c = setPathwayExclusions(setCompositionExclusions(c, ['No treatment choice.']).composition, DM.exclusions).composition;
  const avail = [{ key: 'dm@0.1.0' }, { key: 'ckd@0.1.0' }];
  for (const a of avail) c = pickPathway(c, a.key, avail).composition;
  c = addExtraAnalytics(chooseStandard(chooseStages(c, 'dm@0.1.0').composition, '0.2.0').composition, rd('dm-ckd.paired-renal-glycaemic-documentation.analytics.json'), 'optional', '^0.1.0').composition;
  const composed = composeAll(c, { workspace: w });
  if (!composed || !composed.group || !composed.pathway) fail('COMPOSE');
  put(composed.group.group); put(composed.pathway.pathway);

  // The catalogue is what a Studio user has loaded as "the market": the analytics packages of the CCIS ecosystem market.
  const eco = join(ccisDir, 'market-ecosystem');
  const catalogueEntries = read(join(eco, 'index.json')).entries.filter((e) => e.type === 'analytics-package');
  const files = Object.fromEntries(catalogueEntries.map((e) => [e.path, readFileSync(join(eco, e.path), 'utf8')]));
  const loaded = loadMarket({ indexText: indexText({ index: { entries: catalogueEntries } }), files });
  if (!loaded.ok) fail('CATALOGUE');
  const catalogue = { market: loaded.market };

  const bundle = buildPublishBundle({ workspace: w, catalogue });
  if (!bundle.ok) fail('BUNDLE');
  const share = shareFile(bundle);
  if (!share) fail('SHARE');
  const pkg = buildPackageBundle({ bundle, catalogue, terminology: readFileSync(join(ccisDir, TERMS_PATH), 'utf8') });
  if (!pkg.ok) fail('PACKAGE', pkg.code);
  return {
    shareText: share.text, packageText: pkg.text,
    entries: bundle.entries.map((e) => ({ id: e.id, version: e.version, type: e.type })),
    catalogueEntries,
    counts: { published: bundle.entries.length, packaged: pkg.bundle.artefacts.length },
  };
}
