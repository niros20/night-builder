import { test } from 'node:test';
import assert from 'node:assert/strict';
import { form135Rows, attachments } from '../form135.js';

test('form 135 rows: wages to 158, tax to 042, soldier and degree codes', () => {
  const rows = form135Rows({ salary: 42310.75, taxWithheld: 1800, pension: 2500,
    soldier: { serviceMonths: 32, dischargeYear: 2024, dischargeMonth: 8 }, degree: { endYear: 2025 } });
  const by = Object.fromEntries(rows.map(r => [r.code, r]));
  assert.equal(by['158/172'].value, 42310.75);
  assert.equal(by['042'].value, 1800);
  assert.equal(by['045/086'].value, 2500);
  assert.equal(by['024/124'].value, 32);
  assert.equal(by['224/324'].value, '082024');
  assert.equal(by['181/182'].value, 'קוד 1, 2025');
  assert.ok(!by['037/237']);
  assert.ok(attachments({ soldier: {}, degree: {} }).some(a => a.includes('119')));
});

test('form 135 rows: minimal filer has resident, wages, tax and bank only', () => {
  const codes = form135Rows({ salary: 30000, taxWithheld: 900 }).map(r => r.code);
  assert.deepEqual(codes, ['020', '158/172', '042', '—']);
});
