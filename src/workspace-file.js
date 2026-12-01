// Row F10a: workspace file name, download text and file-text loading. Pure, no DOM. Prototype. Synthetic data only. Not for clinical use.
import { saveWorkspace, loadWorkspace, listArtefacts } from './workspace.js';

export const WORKSPACE_FILE_NAME = 'studio-workspace.json';
export const EMPTY_SENTENCE = 'The work file is empty. Save a question set to it first.';

export function workspaceDownload(ws) {
  if (listArtefacts(ws).length === 0) return { ok: false, sentence: EMPTY_SENTENCE };
  return { ok: true, name: WORKSPACE_FILE_NAME, text: saveWorkspace(ws), count: listArtefacts(ws).length };
}

// Only fixed sentences come back on a refusal; file content is never echoed.
export function workspaceFromFileText(text) {
  const r = loadWorkspace(text);
  if (!r.ok) return { ok: false, sentence: r.sentence };
  return { ok: true, workspace: r.workspace, count: listArtefacts(r.workspace).length };
}
