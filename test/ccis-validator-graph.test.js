// Row 5.3a: every decision-node input routed (CCIS-V5-054, V5-055). Synthetic data only. Not for clinical use.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nodeCoverageChecks, GRAPH_RULES } from '../ccis-validator-graph.js';

const MISSING = ['absent', 'unknown', 'not-collected', 'conflicting'];
const when = (input, is) => ({ input, is });
const node = (outcomes, inputs = [{ key: 'a' }, { key: 'b' }]) => ({ id: 'n1', inputs, outcomes });
const miss = (id, input, kinds = 'missing-data') => MISSING.map((s) => ({ id: `${id}-${s}`, kind: kinds, when: [when(input, s)] }));
const full = () => node([
  { id: 'ok', kind: 'answer', when: [when('a', 'present'), when('b', 'present')] },
  ...miss('a', 'a'), ...miss('b', 'b'),
]);
const rows = (d) => nodeCoverageChecks(d).map((x) => [x.ruleId, x.path]);
const snake = () => JSON.parse(readFileSync(new URL('../ccis/examples/snake/snake-documentation.pathway.json', import.meta.url), 'utf8'));

test('1 a covered second input gives no row; rules are listed as warnings', () => {
  assert.deepEqual(rows({ nodes: [full()] }), []);
  assert.deepEqual(GRAPH_RULES.map((r) => [r.ruleId, r.severity]), [['CCIS-V5-054', 'warning'], ['CCIS-V5-055', 'warning']]);
});

test('2 an uncovered missing state of a later input: 054 names the input and the states, one row', () => {
  const n = full(); n.outcomes = n.outcomes.filter((o) => !['b-unknown', 'b-conflicting'].includes(o.id));
  const r = nodeCoverageChecks({ nodes: [n] });
  assert.deepEqual(r.map((x) => [x.ruleId, x.path, x.severity]), [['CCIS-V5-054', '/nodes/0/outcomes', 'warning']]);
  assert.match(r[0].message, /"b".*"unknown", "conflicting"/);
});

test('3 the first input is left to V5-005, never flagged by 054', () => {
  const n = full(); n.outcomes = n.outcomes.filter((o) => !o.id.startsWith('a-'));
  assert.deepEqual(rows({ nodes: [n] }), []);
});

test('4 a node with one input gives no 054', () => {
  assert.deepEqual(rows({ nodes: [node([{ id: 'ok', kind: 'answer', when: [when('a', 'present')] }], [{ key: 'a' }])] }), []);
});

test('5 an answer outcome on a missing state only gives 055', () => {
  const n = full(); n.outcomes.push({ id: 'bad', kind: 'answer', when: [when('a', 'absent')] });
  assert.deepEqual(rows({ nodes: [n] }), [['CCIS-V5-055', `/nodes/0/outcomes/${n.outcomes.length - 1}`]]);
});

test('6 an answer mixing a value test and a missing state gives no 055', () => {
  const n = full(); n.outcomes.push({ id: 'mix', kind: 'answer', when: [when('a', 'present'), when('b', 'absent')] });
  assert.deepEqual(rows({ nodes: [n] }), []);
});

test('7 malformed nodes, inputs and outcomes are skipped without throwing', () => {
  const d = { nodes: [null, 'x', { id: 'n', inputs: [null, 7, { key: 3 }, { key: 'b' }], outcomes: [null, 4, { kind: 'answer', when: [null] }] }, { id: 'm' }] };
  assert.doesNotThrow(() => nodeCoverageChecks(d));
  assert.doesNotThrow(() => nodeCoverageChecks(null));
  assert.deepEqual(nodeCoverageChecks({}), []);
});

test('8 byte-identical runs, input unchanged; the shipped snake pathway gives three 054 warnings; the module is not wired into the validator yet', () => {
  const d = snake(); const before = JSON.stringify(d);
  const a = JSON.stringify(nodeCoverageChecks(d)); const b = JSON.stringify(nodeCoverageChecks(d));
  assert.equal(a, b); assert.equal(JSON.stringify(d), before);
  const r = nodeCoverageChecks(d);
  assert.deepEqual(r.map((x) => [x.ruleId, x.path]), [['CCIS-V5-054', '/nodes/0/outcomes'], ['CCIS-V5-054', '/nodes/0/outcomes'], ['CCIS-V5-054', '/nodes/1/outcomes']]);
  assert.ok(r.every((x) => x.severity === 'warning'));
  assert.equal(readFileSync(new URL('../ccis-validator.js', import.meta.url), 'utf8').includes('ccis-validator-graph'), false);
});
