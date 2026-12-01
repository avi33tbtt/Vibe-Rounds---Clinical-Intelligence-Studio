// PUBLISH VIEW (row F28): lists the files of a publish bundle and downloads them as real files. Not wired (F29 does that).
// Prototype. Synthetic data only. Not for clinical use.
// Text reaches the page only through textContent (vendored ccis-app-dom.js). Artefact text is untrusted: it is only file content.
// Nothing is published here: a pull request on the Marketplace does that. A checksum proves bytes, not the publisher (signing is G4).
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { indexText } from '../vendor/ccis/ccis-market.js';
import { checksumOf } from '../vendor/ccis/ccis-compile.js';
import { BUNDLE_SENTENCES } from './publish-bundle.js';
import { shareFile } from './publish-share.js';
import { plainErrorNode } from './plain-error-node.js';

export const SHARE_BUTTON = 'Download one file for the shared library';
export const ALL_BUTTON = 'Download all as separate files';
export const EMPTY_PUBLISH = 'Nothing has been built yet. Build a share package first.';
export const PACKAGE_FILE_NAME = 'ccis-package-bundle.json';
// Display words for the file kinds; the kind values themselves ('market', 'emr') are unchanged.
const KIND_WORDS = Object.freeze({ market: 'shared library', emr: 'EMR' });
const HEAD = ['File', 'Kind', 'Characters', 'Fingerprint'];

// -> [{ name, path, text, kind }]: index.json, one file per new entry (entry order), then the EMR file when it was built.
export function publishFiles(bundle, packageResult = null) {
  if (!bundle || bundle.ok !== true || !Array.isArray(bundle.entries)) return [];
  const files = [{ name: 'index.json', path: 'index.json', text: indexText({ index: { entries: bundle.entries } }), kind: 'market' }];
  for (const e of bundle.entries) files.push({ name: e.path, path: e.path, text: bundle.files[e.path], kind: 'market' });
  if (packageResult && packageResult.ok === true && typeof packageResult.text === 'string') files.push({ name: PACKAGE_FILE_NAME, path: PACKAGE_FILE_NAME, text: packageResult.text, kind: 'emr' });
  return files;
}

// A download name holds no folder: the folder is rebuilt by hand from the path (see the pull request step, F29).
export const downloadName = (file) => String(file.path).replace(/\//g, '__');

export function defaultDownload(document) {
  return (file) => {
    const w = document.defaultView;
    const url = w.URL.createObjectURL(new w.Blob([file.text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadName(file);
    document.body.append(a);
    a.click();
    a.remove();
    w.setTimeout(() => w.URL.revokeObjectURL(url), 1000); // revoking at once can cancel the download in Chrome
  };
}

export function renderPublishView(document, { result = null, packageResult = null, download = defaultDownload(document) } = {}) {
  const { el } = makeDom(document);
  const root = el('div');
  if (!result) { root.append(el('p', EMPTY_PUBLISH)); return root; }
  root.append(el('p', result.sentence ?? EMPTY_PUBLISH));
  const files = publishFiles(result, packageResult);
  if (files.length === 0) {
    if (Array.isArray(result.results) && result.results.length) {
      const ul = el('ul');
      for (const r of result.results) {
        const li = el('li', `${r.key}: ${r.outcome}`);
        if (r.code) li.append(plainErrorNode(el, { code: r.code, sentence: r.sentence }, Array.isArray(r.detail) ? r.detail : []));
        ul.append(li);
      }
      root.append(ul);
    }
    return root;
  }
  root.append(el('p', `Manifest fingerprint ${result.manifestChecksum}.`));
  const table = el('table');
  const head = el('tr');
  for (const t of [...HEAD, 'Download']) head.append(el('th', t));
  table.append(el('thead'), el('tbody'));
  table.tHead.append(head);
  for (const f of files) {
    const tr = el('tr');
    for (const v of [f.name, KIND_WORDS[f.kind] ?? f.kind, f.text.length, checksumOf(f.text)]) tr.append(el('td', v));
    const b = el('button', 'Download');
    b.addEventListener('click', () => download(f));
    const td = el('td');
    td.append(b);
    tr.append(td);
    table.tBodies[0].append(tr);
  }
  root.append(table);
  const share = shareFile(result);
  const one = el('button', SHARE_BUTTON);
  one.addEventListener('click', () => download(share));
  const all = el('button', ALL_BUTTON);
  all.addEventListener('click', () => { for (const f of files) download(f); });
  root.append(one, all, el('p', BUNDLE_SENTENCES.published));
  return root;
}
