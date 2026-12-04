// SAMPLE DATA ACCESS (task U4.2a): the built-in synthetic work file and shared library, as the same inputs the existing loaders take.
// Pure: no DOM, clock, network, randomness or browser storage. Prototype. Synthetic data only. Not for clinical use.
// Nothing here loads anything: the caller passes `libraryItems()` to `loadCatalogue` (src/catalogue.js) and `workspaceText()` to
// `workspaceFromFileText` (src/workspace-file.js), so every check those loaders make still runs. The data is built by
// scripts/build-sample.js; it is not wired to any screen yet (task U3.3a).
import { SAMPLE_DATA } from './sample-data.js';

export const SAMPLE_LABEL = SAMPLE_DATA.label;
export const SAMPLE_FOLDER = SAMPLE_DATA.library.folder;

// -> [{ path, text }] with the folder name first, as the browser's folder picker gives them.
export const libraryItems = () => Object.entries(SAMPLE_DATA.library.files).map(([path, text]) => ({ path: `${SAMPLE_FOLDER}/${path}`, text }));

// -> the text of a work file (`studio-workspace/1`).
export const workspaceText = () => SAMPLE_DATA.workspaceText;

// -> a fixed summary for a screen: what the sample is called and how many files it has.
export function sampleInfo() {
  const workCount = JSON.parse(SAMPLE_DATA.workspaceText).artefacts.length;
  return { label: SAMPLE_LABEL, workFileItems: workCount, libraryFiles: Object.keys(SAMPLE_DATA.library.files).length - 1 };
}
