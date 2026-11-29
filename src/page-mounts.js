// PAGE MOUNTS (rows F29b, F29c): the pathway composer, the composition, the rule builder and publish on the page, with the one shared save.
// Moved out of studio-app.js with no change in behaviour. Prototype. Synthetic data only. Not for clinical use.
// Each section is mounted only if its place on the page exists. Nothing is stored, sent or published.
import { putArtefact, listArtefacts } from './workspace.js';
import { mountPathwayComposer } from './pathway-composer.js';
import { mountComposition } from './composition-mount.js';
import { mountRuleBuilder } from './rule-composer.js';
import { mountPublish } from './publish-mount.js';

const SECTIONS = [['composer', mountPathwayComposer], ['composition', mountComposition], ['rules', mountRuleBuilder], ['publish', mountPublish]];

export function mountPageSections({ document, getCatalogue, getWorkspace, setWorkspace, say }) {
  // One save: put in the shared workspace, keep the new workspace, say the count.
  const save = (artefact) => {
    const r = putArtefact(getWorkspace(), artefact);
    if (!r.ok) return { ok: false, sentence: r.sentence };
    setWorkspace(r.workspace);
    return { ok: true, sentence: `Saved ${artefact.manifest.id}@${artefact.manifest.version} to the workspace (${listArtefacts(r.workspace).length} artefacts). Nothing has been published.` };
  };
  const mounted = [];
  for (const [id, mount] of SECTIONS) {
    const root = document.getElementById(id);
    if (root) mounted.push(mount({ document, root, getCatalogue, getWorkspace, say, onSave: save }));
  }
  return { refill: () => { for (const m of mounted) m.refill(); }, save };
}
