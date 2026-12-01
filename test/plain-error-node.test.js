// Task U2.5b: refusals show what happened, why it matters and what to do next, with the code in a collapsed Details. Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { makeDom } from '../vendor/ccis/ccis-app-dom.js';
import { plainErrorNode, DETAILS_LABEL } from '../src/plain-error-node.js';
import { UNKNOWN } from '../src/plain-errors.js';
import { renderRefusal } from '../src/catalogue-view.js';
import { renderPublishView } from '../src/publish-view.js';

const doc = () => new JSDOM('<!doctype html><body></body>').window.document;
const EVIL = '<img src=x onerror=alert(1)> <script>x</script> \u202e';

test('1 a known code gives three sentences, then a collapsed Details with the code, the program wording and the place', () => {
  const d = doc(); const { el } = makeDom(d);
  const n = plainErrorNode(el, { code: 'W-004', sentence: 'An item does not match its fingerprint.', where: 'items.2' });
  d.body.append(n);
  const ps = [...n.children].filter((c) => c.tagName === 'P').map((p) => p.textContent);
  assert.equal(ps.length, 3);
  assert.match(ps[0], /fingerprint/);
  const details = n.querySelector('details');
  assert.equal(details.open, false);
  assert.equal(details.querySelector('summary').textContent, DETAILS_LABEL);
  const inside = [...details.querySelectorAll('p')].map((p) => p.textContent);
  assert.deepEqual(inside, ['Code: W-004', 'Program wording: An item does not match its fingerprint.', 'Place: items.2']);
  assert.ok(!ps.join(' ').includes('W-004'), 'the code is not in the first-level text');
});

test('2 an unknown code gets the general sentence; the code and wording stay in Details', () => {
  const d = doc(); const { el } = makeDom(d);
  const n = plainErrorNode(el, { code: 'Z-123', sentence: 'Odd.' });
  assert.equal(n.querySelector('p').textContent, UNKNOWN.what);
  assert.match(n.querySelector('details').textContent, /Code: Z-123/);
});

test('3 hostile code, wording, place and extra lines stay text: no element, no handler', () => {
  const d = doc(); const { el } = makeDom(d);
  d.body.append(plainErrorNode(el, { code: EVIL, sentence: EVIL, where: EVIL }, [EVIL]));
  d.body.append(renderRefusal(d, { id: EVIL, sentence: EVIL, detail: [EVIL] }));
  assert.equal(d.querySelectorAll('img, script').length, 0);
  assert.equal([...d.querySelectorAll('*')].some((x) => x.getAttributeNames().some((a) => a.startsWith('on'))), false);
  assert.ok(d.body.textContent.includes('<img src=x onerror=alert(1)>'));
});

test('4 the shared-library refusal and the publish table show plain text first, the code only inside Details', () => {
  const d = doc();
  const r = renderRefusal(d, { id: 'M-006', sentence: 'Releases are immutable.', detail: ['demo.a@0.1.0'] });
  const firstLevel = [...r.querySelectorAll(':scope > strong, :scope > p, :scope > div > p')].map((x) => x.textContent).join(' ');
  assert.match(firstLevel, /already in the shared library with different content/);
  assert.ok(!firstLevel.includes('M-006'));
  assert.match(r.querySelector('details').textContent, /Code: M-006/);
  assert.match(r.querySelector('details').textContent, /demo\.a@0\.1\.0/);
  const v = renderPublishView(d, { result: { ok: false, sentence: 'Refused.', results: [{ key: 'demo.b@0.1.0', outcome: 'skipped', code: 'type-not-publishable' }] } });
  const li = v.querySelector('li');
  assert.match(li.firstChild.textContent, /^demo\.b@0\.1\.0: skipped$/);
  assert.match(li.querySelector('details').textContent, /Code: type-not-publishable/);
  assert.ok(!li.querySelector('div > p').textContent.includes('type-not-publishable'));
});

test('5 no Studio view prints a bare code as its message: the old "${code}: ${sentence}" forms are gone', () => {
  const bad = [];
  for (const f of readdirSync(new URL('../src/', import.meta.url)).filter((x) => x.endsWith('.js') && x !== 'plain-errors.js')) { // plain-errors.js builds the Details line on purpose
    const s = readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
    if (/\$\{\w+\.code\}|\$\{refusal\.id\}/.test(s)) bad.push(f);
  }
  assert.deepEqual(bad, []);
});
