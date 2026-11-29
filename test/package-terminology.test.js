// Row F27c: the EMR package file may carry a terminology package (ED-198). Synthetic data only. Not for clinical use.
// The package here is inline and synthetic; the real CCIS package is read by the EMR parser in G3a.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checksumOf, canonicalize } from '../vendor/ccis/ccis-compile.js';
import { emptyWorkspace, putArtefact } from '../src/workspace.js';
import { buildPublishBundle } from '../src/publish-bundle.js';
import { buildPackageBundle, PACKAGE_SENTENCES } from '../src/package-bundle.js';

const DM = JSON.parse(readFileSync(new URL('./fixtures/ecosystem/dm.core.element.json', import.meta.url), 'utf8')); // field dmType names ecosystem.dm-type@0.1.0
const terms = (valueSets = [{ id: 'ecosystem.dm-type', version: '0.1.0' }], id = 'demo.terms') => JSON.stringify({ manifest: { id, name: 'Terms', type: 'terminology-package', version: '0.1.0' }, valueSets });
const bundle = () => {
  const r = putArtefact(emptyWorkspace(), DM); assert.ok(r.ok, JSON.stringify(r));
  const b = buildPublishBundle({ workspace: r.workspace }); assert.ok(b.ok, JSON.stringify(b.results));
  return b;
};

test('1 with a package that holds the value set: ok, the package is in the file, sorted by id, checksum of its canonical text', () => {
  const r = buildPackageBundle({ bundle: bundle(), terminology: terms() });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.deepEqual(r.bundle.artefacts.map((a) => a.document.manifest.id), ['demo.terms', 'dm.core']);
  const t = r.bundle.artefacts[0];
  assert.equal(t.document.manifest.type, 'terminology-package');
  assert.equal(t.checksum, checksumOf(canonicalize(t.document).text));
});

test('2 terminology null or omitted: one artefact, no value-set check, same text either way', () => {
  const a = buildPackageBundle({ bundle: bundle() }), b = buildPackageBundle({ bundle: bundle(), terminology: null });
  assert.equal(a.ok, true);
  assert.equal(a.bundle.artefacts.length, 1);
  assert.equal(b.text, a.text);
});

test('3 a document that is not a terminology package is refused', () => {
  const r = buildPackageBundle({ bundle: bundle(), terminology: JSON.stringify({ manifest: { id: 'x', type: 'pathway', version: '0.1.0' }, valueSets: [] }) });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'terminologyType');
  assert.equal(r.sentence, PACKAGE_SENTENCES.terminologyType);
});

test('4 unreadable text, a JSON array and a document without id or version are refused', () => {
  for (const bad of ['{not json', '[]', '"text"', '{}', JSON.stringify({ manifest: { type: 'terminology-package' } })]) {
    const r = buildPackageBundle({ bundle: bundle(), terminology: bad });
    assert.equal(r.code, 'terminologyUnreadable', bad);
    assert.equal(r.bundle, null);
  }
});

test('5 an element names a value set the package lacks: refused, and the sentence quotes no id', () => {
  const r = buildPackageBundle({ bundle: bundle(), terminology: terms([{ id: 'other.set', version: '0.1.0' }]) });
  assert.equal(r.ok, false);
  assert.equal(r.code, 'valueSetMissing');
  assert.ok(!r.sentence.includes('ecosystem') && !r.sentence.includes('other.set'));
});

test('6 the same id and version already in the bundle is kept and not added twice (its value sets count)', () => {
  const b = bundle();
  const path = 'artefacts/demo.terms/0.1.0.json';
  const held = { ...b, entries: [...b.entries, { id: 'demo.terms', type: 'terminology-package', version: '0.1.0', path }], files: { ...b.files, [path]: terms() } };
  const r = buildPackageBundle({ bundle: held, terminology: terms([]) });
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.bundle.artefacts.filter((a) => a.document.manifest.id === 'demo.terms').length, 1);
  assert.equal(r.bundle.artefacts.length, 2);
});

test('7 the package counts toward the artefact and byte limits', () => {
  assert.equal(buildPackageBundle({ bundle: bundle(), terminology: terms(), limits: { artefacts: 1, bytes: 1000000 } }).code, 'tooMany');
  const alone = buildPackageBundle({ bundle: bundle() });
  const size = canonicalize(alone.bundle.artefacts[0].document).text.length;
  assert.equal(buildPackageBundle({ bundle: bundle(), terminology: terms(), limits: { artefacts: 60, bytes: size + 5 } }).code, 'tooLarge');
});

test('8 inputs are not changed; hostile text never reaches a sentence; the same input gives the same text', () => {
  const b = bundle(), before = JSON.stringify(b);
  const hostile = terms([{ id: '<script>alert(1)</script>', version: '1' }], '<img src=x onerror=alert(1)>');
  const r = buildPackageBundle({ bundle: b, terminology: hostile });
  assert.equal(JSON.stringify(b), before);
  assert.equal(r.ok, false);
  assert.ok(!/script|onerror|img/.test(r.sentence));
  const a1 = buildPackageBundle({ bundle: b, terminology: terms() }), a2 = buildPackageBundle({ bundle: b, terminology: terms() });
  assert.equal(a1.text, a2.text);
});
