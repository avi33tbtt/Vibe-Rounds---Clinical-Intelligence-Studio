// PUBLISH MOUNT (row F29a): Build publish bundle over the shared workspace and catalogue, the EMR package file, and the F28 view.
// Prototype. Synthetic data only. Not for clinical use. Nothing is published, sent or stored; files are built in memory and
// downloaded only on a click. The files shown are a snapshot of the moment of the click. The optional terminology package file
// (F27d) is read in the browser from the person's own choice, kept in memory only and judged by F27c at Build.
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { buildPublishBundle } from './publish-bundle.js';
import { buildPackageBundle, PACKAGE_LIMITS } from './package-bundle.js';
import { renderPublishView } from './publish-view.js';
import { renderPublishSteps } from './publish-steps-view.js';

export const BUILT_NOTE = 'Build again after any change.';
export const TERMS_NOTES = Object.freeze({
  none: 'No terminology package is chosen. The EMR file will list value-set problems to fix first for code fields.',
  chosen: 'A terminology package is chosen. Build again to use it.',
  tooLarge: 'That terminology file is too large. The earlier choice was not changed.',
  read: 'That terminology file could not be read. The earlier choice was not changed.',
});

export function mountPublish({ document, root, getCatalogue, getWorkspace, say, download }) {
  const { el } = makeDom(document);
  const input = el('input');
  input.type = 'file';
  input.accept = '.json';
  input.setAttribute('aria-label', 'Terminology package file');
  const note = el('p', TERMS_NOTES.none, 'muted');
  let terminology = null; // the chosen file's text, memory only
  input.addEventListener('change', async () => {
    const f = (input.files ?? [])[0];
    if (!f) { terminology = null; note.textContent = TERMS_NOTES.none; return; }
    if (f.size > PACKAGE_LIMITS.bytes) { note.textContent = TERMS_NOTES.tooLarge; return; }
    try { terminology = await f.text(); note.textContent = TERMS_NOTES.chosen; } catch { note.textContent = TERMS_NOTES.read; }
  });
  const btn = el('button', 'Build share package');
  btn.type = 'button';
  const bar = el('div');
  bar.append(el('span', 'Terminology package (for the EMR file): '), input, note, btn);
  const strip = el('div');
  const area = el('div');
  root.append(bar, strip, area);
  const showSteps = (state) => strip.replaceChildren(renderPublishSteps(document, state));
  showSteps({});

  const clear = () => { area.replaceChildren(); showSteps({}); };
  btn.addEventListener('click', () => {
    const workspace = getWorkspace(), catalogue = getCatalogue();
    const result = buildPublishBundle({ workspace, catalogue });
    const packageResult = result.ok ? buildPackageBundle({ bundle: result, catalogue, terminology }) : null;
    const view = renderPublishView(document, { result, packageResult, download });
    if (packageResult && !packageResult.ok) view.append(el('p', packageResult.sentence));
    area.replaceChildren(view);
    // The build runs its own checks, so a good build means the check passed; a refusal means it found problems or stopped.
    showSteps({ checked: result.ok, built: result.ok ? 'ok' : 'refused', fileCount: result.ok ? result.entries.length : 0 });
    say(result.ok ? `${result.sentence} Built from ${result.results.length} work file items. ${BUILT_NOTE}` : result.sentence);
  });
  return { refill: clear, clear };
}
