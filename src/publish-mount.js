// PUBLISH MOUNT (row F29a): Build publish bundle over the shared workspace and catalogue, the EMR package file, and the F28 view.
// Prototype. Synthetic data only. Not for clinical use. Nothing is published, sent or stored; files are built in memory and
// downloaded only on a click. The files shown are a snapshot of the moment of the click. Not on the page yet (F29c).
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { buildPublishBundle } from './publish-bundle.js';
import { buildPackageBundle } from './package-bundle.js';
import { renderPublishView } from './publish-view.js';

export const BUILT_NOTE = 'Build again after any change.';

export function mountPublish({ document, root, getCatalogue, getWorkspace, say, download }) {
  const { el } = makeDom(document);
  const btn = el('button', 'Build publish bundle');
  btn.type = 'button';
  const bar = el('div');
  bar.append(btn);
  const area = el('div');
  root.append(bar, area);

  const clear = () => area.replaceChildren();
  btn.addEventListener('click', () => {
    const workspace = getWorkspace(), catalogue = getCatalogue();
    const result = buildPublishBundle({ workspace, catalogue });
    const packageResult = result.ok ? buildPackageBundle({ bundle: result, catalogue }) : null;
    const view = renderPublishView(document, { result, packageResult, download });
    if (packageResult && !packageResult.ok) view.append(el('p', packageResult.sentence));
    area.replaceChildren(view);
    say(result.ok ? `${result.sentence} Built from ${result.results.length} workspace artefacts. ${BUILT_NOTE}` : result.sentence);
  });
  return { refill: clear, clear };
}
