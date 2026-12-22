import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REFUND_CASES, POINT_CHOICES, solve, grade, explain } from '../refund-cases.js';

for (const c of REFUND_CASES) {
  test(`refund case ${c.id}: engine agrees with the answer key`, () => {
    const s = solve(c);
    assert.deepEqual([...s.points].sort(), [...c.expected.points].sort());
    assert.equal(s.money, c.expected.money);
    assert.equal(s.form, c.expected.form);
  });
  test(`refund case ${c.id}: the answer key grades as perfect, and explain() has text`, () => {
    assert.equal(grade(c, c.expected).perfect, true);
    const lines = explain(c);
    assert.ok(lines.length >= 3);
    for (const l of lines) assert.ok(!/undefined|NaN/.test(l), l);
  });
}

test('every expected point is offered as a choice', () => {
  const offered = new Set(POINT_CHOICES.map(x => x[0]));
  for (const c of REFUND_CASES) for (const p of c.expected.points) assert.ok(offered.has(p), p);
});

test('the set covers all three money outcomes and both forms', () => {
  assert.deepEqual(new Set(REFUND_CASES.map(c => c.expected.money)), new Set(['refund', 'none', 'owes']));
  assert.deepEqual(new Set(REFUND_CASES.map(c => c.expected.form)), new Set(['135', '1301']));
});

test('a wrong answer is caught part by part', () => {
  const neta = REFUND_CASES.find(c => c.id === 'neta');
  const g = grade(neta, { points: ['resident', 'woman'], money: 'refund', form: '1301' });
  assert.equal(g.pointsOk, false); assert.equal(g.moneyOk, true); assert.equal(g.formOk, false); assert.equal(g.perfect, false);
});

test('numbers in the explanation (sanity, 2025 brackets)', () => {
  const ori = REFUND_CASES.find(c => c.id === 'ori');
  assert.equal(solve(ori).r.refund, 3000); // 2 soldier points cover all tax on 96,000
  const roni = REFUND_CASES.find(c => c.id === 'roni');
  assert.equal(solve(roni).r.owes, 6858); // 19,392 - 2.25*2,904 - 6,000
  const michal = REFUND_CASES.find(c => c.id === 'michal');
  assert.equal(solve(michal).r.refund, 854.8);
});
