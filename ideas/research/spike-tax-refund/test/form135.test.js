import { test } from 'node:test';
import assert from 'node:assert/strict';
import { form135Rows, attachments } from '../form135.js';

test('form 135 rows: wages to 158, tax to 042, soldier and degree codes', () => {
  const rows = form135Rows({ salary: 42310.75, taxWithheld: 1800, pension: 2500,
    soldier: { serviceMonths: 32, dischargeYear: 2024, dischargeMonth: 8 }, degree: { endYear: 2025 } });
  const by = Object.fromEntries(rows.map(r => [r.code, r]));
  assert.equal(by['158'].value, 42310.75);
  assert.equal(by['042'].value, 1800);
  assert.equal(by['045'].value, 2500);
  assert.equal(by['024'].value, 32);
  assert.equal(by['224'].value, '082024');
  assert.equal(by['181'].value, 'קוד 1, 2025');
  assert.ok(!by['037']);
  assert.ok(attachments({ soldier: {}, degree: {} }).some(a => a.includes('119')));
});

test('form 135 rows: minimal filer has resident, wages, tax and bank only', () => {
  const codes = form135Rows({ salary: 30000, taxWithheld: 900 }).map(r => r.code);
  assert.deepEqual(codes, ['020', '158', '042', '—']);
});

test('run 21: reserve certificate listed only from 30 days', async () => {
  const { attachments } = await import('../form135.js');
  assert.ok(attachments({ reserveDays: 45 }).some(a => a.includes('מילואים')));
  assert.ok(!attachments({ reserveDays: 10 }).some(a => a.includes('מילואים')));
});

test('run 25: attachments say no donation receipts from 2026', async () => {
  const { attachments } = await import('../form135.js');
  assert.ok(attachments({ donations: 500, year: 2026 }).some(a => a.includes('תרומות ישראל')));
  assert.ok(attachments({ donations: 500, year: 2025 }).includes('קבלות על תרומות (בהגשה ידנית)'));
});
