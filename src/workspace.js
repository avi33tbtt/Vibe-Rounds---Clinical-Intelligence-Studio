// WORKSPACE MODEL (row F4): the in-memory set of artefacts, saved and loaded as one file. Pure and synchronous: no file,
// network, clock, randomness or browser storage. Prototype. Synthetic data only. Not for clinical use.
//
// A workspace is a frozen value; every function returns a new one. An entry is { artefact, checksum }; the checksum is derived
// here (sha256 of the canonical JSON), never typed in. The model does not validate artefacts against the CCIS layers (F12).
// Text from a loaded file is untrusted data: it is held, never interpreted. Errors are fixed sentences with a code and a path
// and never quote a value.
import { canonicalize, checksumOf } from '../vendor/ccis/ccis-compile.js';
import { ARTEFACT_TYPES } from '../vendor/ccis/ccis-sdk.js';
import { parseSemver, compareSemver } from '../vendor/ccis/ccis-validator.js';

export const FORMAT = 'studio-workspace/1';
export const BANNER = 'Prototype. Synthetic data only. Not for clinical use.';
export const MAX_FILE_CHARS = 5_000_000;
export const WORKSPACE_REFUSALS = Object.freeze([
  { code: 'W-001', sentence: 'The text is not a workspace file.' },
  { code: 'W-002', sentence: 'The workspace file is too large.' },
  { code: 'W-003', sentence: 'The workspace file has a format this version does not read.' },
  { code: 'W-004', sentence: 'An artefact does not match its checksum.' },
  { code: 'W-005', sentence: 'An artefact has a wrong or missing member.' },
  { code: 'W-006', sentence: 'A published version cannot be replaced; make a new version.' },
  { code: 'W-007', sentence: 'The same artefact key appears twice.' },
]);

const ID = /^[a-z][a-z0-9-]*(?:\.[a-z][a-z0-9-]*)*$/;
const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const refuse = (code, path = '') => ({ ok: false, code, sentence: WORKSPACE_REFUSALS.find((r) => r.code === code).sentence, path });

function deepFreeze(v) {
  if (v !== null && typeof v === 'object') { Object.values(v).forEach(deepFreeze); Object.freeze(v); }
  return v;
}
const make = (entries) => Object.freeze({ entries: Object.freeze(entries) });
const copyEntries = (ws) => Object.assign(Object.create(null), ws.entries);

export const emptyWorkspace = () => make(Object.create(null));

// The key of a well-formed artefact, or a refusal.
function keyOf(artefact) {
  const m = isObj(artefact) ? artefact.manifest : null;
  if (!isObj(m)) return refuse('W-005', 'manifest');
  if (typeof m.id !== 'string' || !ID.test(m.id)) return refuse('W-005', 'manifest.id');
  if (parseSemver(m.version) === null) return refuse('W-005', 'manifest.version');
  if (!ARTEFACT_TYPES.includes(m.type)) return refuse('W-005', 'manifest.type');
  return { ok: true, key: `${m.id}@${m.version}` };
}

// Canonical text, a clean plain copy of the artefact and its checksum, or a refusal.
function prepare(artefact) {
  const k = keyOf(artefact);
  if (!k.ok) return k;
  const c = canonicalize(artefact);
  if (!c.ok) return refuse('W-005', c.path ?? '');
  return { ok: true, key: k.key, entry: deepFreeze({ artefact: JSON.parse(c.text), checksum: checksumOf(c.text) }) };
}

export function putArtefact(ws, artefact) {
  const p = prepare(artefact);
  if (!p.ok) return p;
  const old = ws.entries[p.key];
  if (old && old.checksum === p.entry.checksum) return { ok: true, workspace: ws };
  if (old && old.artefact.manifest.status !== 'draft') return refuse('W-006', 'manifest.status');
  const entries = copyEntries(ws);
  entries[p.key] = p.entry;
  return { ok: true, workspace: make(entries), key: p.key };
}

export function removeArtefact(ws, key) {
  if (!(key in ws.entries)) return ws;
  const entries = copyEntries(ws);
  delete entries[key];
  return make(entries);
}

export const getArtefact = (ws, key) => (key in ws.entries ? ws.entries[key].artefact : null);

export function listArtefacts(ws) {
  return Object.entries(ws.entries)
    .map(([key, e]) => ({ key, id: e.artefact.manifest.id, version: e.artefact.manifest.version, type: e.artefact.manifest.type, status: e.artefact.manifest.status ?? null, checksum: e.checksum }))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : compareSemver(a.version, b.version) || (a.key < b.key ? -1 : 1)));
}

// Deterministic: sorted by key, canonical JSON, so the same workspace always gives the same bytes.
export function saveWorkspace(ws) {
  const artefacts = Object.keys(ws.entries).sort().map((key) => ({ key, checksum: ws.entries[key].checksum, artefact: ws.entries[key].artefact }));
  return canonicalize({ format: FORMAT, banner: BANNER, artefacts }).text;
}

// All or nothing: the first problem refuses the whole file.
export function loadWorkspace(text) {
  if (typeof text !== 'string') return refuse('W-001');
  if (text.length > MAX_FILE_CHARS) return refuse('W-002');
  const c = canonicalize(text);
  if (!c.ok) return refuse('W-001');
  const file = JSON.parse(c.text);
  if (!isObj(file) || typeof file.format !== 'string' || !Array.isArray(file.artefacts)) return refuse('W-001');
  if (file.format !== FORMAT) return refuse('W-003', 'format');
  const entries = Object.create(null);
  for (let i = 0; i < file.artefacts.length; i += 1) {
    const row = file.artefacts[i];
    const at = `artefacts[${i}]`;
    if (!isObj(row) || typeof row.key !== 'string' || typeof row.checksum !== 'string') return refuse('W-005', at);
    const p = prepare(row.artefact);
    if (!p.ok) return refuse('W-005', `${at}.artefact${p.path ? `.${p.path}` : ''}`);
    if (p.key !== row.key) return refuse('W-005', `${at}.key`);
    if (p.entry.checksum !== row.checksum) return refuse('W-004', at);
    if (p.key in entries) return refuse('W-007', at);
    entries[p.key] = p.entry;
  }
  return { ok: true, workspace: make(entries) };
}
