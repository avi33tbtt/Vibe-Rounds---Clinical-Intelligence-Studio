// Row F30b: hostile-string cases for src/field-concepts.js, mounted directly in jsdom. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { newForm, setText, setField, addField } from '../src/element-form.js';
import { mountFieldConcepts, NO_FORM } from '../src/field-concepts.js';

const H = '<img src=x onerror=alert(1)>';
const pkgDoc = (concepts) => ({
  manifest: { id: 'demo.local-terms', name: 'Demo terms', type: 'terminology-package', version: '0.1.0', publisher: { name: 'Synthetic' }, standard: { version: '0.1.0' }, status: 'draft' },
  codeSystem: { id: 'local', version: '0.1.0' },
  concepts,
  provenance: { origin: 'Synthetic', basis: 'Demo' },
});
const GOOD = [{ key: 'glucose', display: 'Glucose', category: 'test' }, { key: 'creatinine', display: 'Creatinine', category: 'test' }];
const form = (keys) => {
  let f = newForm();
  for (const [n, v] of Object.entries({ id: 'demo.element', name: 'Demo', version: '0.1.0', publisherName: 'Synthetic', purpose: 'P.', setting: 'S.', population: 'Q.', rationale: 'R.', origin: 'O', basis: 'B' })) f = setText(f, n, v).form ?? f;
  keys.forEach((k, i) => {
    if (i > 0) f = addField(f).form ?? f;
    f = setField(f, i, 'key', k).form ?? f;
  });
  return f;
};
const open = (state = {}) => {
  const dom = new JSDOM('<div id="r"></div>');
  const { document } = dom.window;
  const log = { said: [], changed: [] };
  const box = { form: state.form === undefined ? form(['demoKey']) : state.form };
  const view = mountFieldConcepts({ document, root: document.getElementById('r'), getForm: () => box.form, onChange: (f) => log.changed.push(f), say: (s) => log.said.push(s) });
  const load = async (text) => {
    const input = document.querySelector('input[type="file"]');
    Object.defineProperty(input, 'files', { value: [{ text: async () => text }], configurable: true });
    input.dispatchEvent(new dom.window.Event('change'));
    await new Promise((r) => setTimeout(r, 20));
  };
  const concept = () => document.querySelector('select[aria-label="Clinical item"]');
  const pick = (v) => { const s = concept(); s.value = v; s.dispatchEvent(new dom.window.Event('change')); };
  const clean = () => assert.equal(document.querySelectorAll('img, script, [onerror], [onclick]').length, 0);
  return { document, view, log, box, load, concept, pick, clean };
};

test('1 a hostile field key is option text only', () => {
  const t = open({ form: form([H]) });
  const opts = [...t.document.querySelectorAll('select[aria-label="Field for the clinical item"] option')];
  assert.equal(opts.length, 1);
  assert.equal(opts[0].textContent, `Field 1: ${H}`);
  t.clean();
});

test('2 a package with a hostile concept key or display is refused by the CCIS checks and shown as text only', async () => {
  for (const c of [{ key: H, display: H, category: 'test' }, { key: 'glucose', display: H, category: 'test' }]) {
    const t = open();
    await t.load(JSON.stringify(pkgDoc([c])));
    assert.equal(t.document.querySelector('p').textContent, 'The package did not pass the CCIS checks. The loaded package was not changed.');
    assert.equal(t.concept().options.length, 1);
    t.clean();
  }
});

test('3 a hostile file text leaves the loaded package unchanged', async () => {
  const t = open();
  await t.load(JSON.stringify(pkgDoc(GOOD)));
  const before = [...t.concept().options].map((o) => o.textContent);
  await t.load(H);
  assert.match(t.document.querySelector('p').textContent, /The loaded package was not changed\.$/);
  assert.deepEqual([...t.concept().options].map((o) => o.textContent), before);
  t.clean();
});

test('4 with no form a pick says to start or open one and changes nothing', async () => {
  const t = open({ form: null });
  await t.load(JSON.stringify(pkgDoc(GOOD)));
  t.pick('glucose');
  assert.deepEqual(t.log.said, [NO_FORM]);
  assert.deepEqual(t.log.changed, []);
  assert.equal(t.document.querySelectorAll('select[aria-label="Field for the clinical item"] option').length, 0);
});

test('5 a good pick reports a sentence and a changed form; a key outside the package changes nothing', async () => {
  const t = open();
  await t.load(JSON.stringify(pkgDoc(GOOD)));
  t.pick('glucose');
  assert.equal(t.log.changed.length, 1);
  assert.equal(t.log.said.at(-1), 'Set clinical item Glucose (glucose) on field 1.');
  const o = t.document.createElement('option'); o.value = H; o.textContent = 'x'; t.concept().append(o);
  t.pick(H);
  assert.equal(t.log.changed.length, 1);
  assert.match(t.log.said.at(-1), /not in the package or is deprecated/);
  assert.ok(!t.log.said.at(-1).includes('<'));
  t.clean();
});

test('6 the field select follows the form: a shorter form falls back to field 1', () => {
  const t = open({ form: form(['a', 'b']) });
  const sel = t.document.querySelector('select[aria-label="Field for the clinical item"]');
  assert.equal(sel.options.length, 2);
  sel.value = '1';
  t.box.form = form(['a']);
  t.view.refresh();
  assert.equal(sel.options.length, 1);
  assert.equal(sel.value, '0');
});

test('7 the source draws through makeDom with no innerHTML or createElement', () => {
  const src = readFileSync(new URL('../src/field-concepts.js', import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  assert.match(src, /import \{ makeDom \} from '\.\.\/vendor\/ccis\/ccis-app-dom\.js'/);
  assert.doesNotMatch(src, /innerHTML|outerHTML|createElement|insertAdjacentHTML/);
});
