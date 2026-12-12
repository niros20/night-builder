import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASES, CHOICES } from '../cases.js';
import { checkPayslip } from '../payslip.js';

for (const c of CASES) {
  test(`classroom case ${c.id}: engine finds exactly the expected issues`, () => {
    const codes = checkPayslip(c.slip).issues.map(i => i.code).sort();
    assert.deepEqual(codes, [...c.expected].sort());
  });
}

test('every expected code is offered as a choice', () => {
  const offered = new Set(CHOICES.map(c => c[0]));
  for (const c of CASES) for (const e of c.expected) assert.ok(offered.has(e), e);
});
