import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bracketTax, soldierPointsForYear, estimateRefund } from '../refund.js';

test('brackets 2025: first band only', () => {
  assert.equal(bracketTax(60000, 2025), 6000);
});

test('brackets 2025: crosses into 14%', () => {
  // 84,120 * 10% + (100,000 - 84,120) * 14%
  assert.equal(bracketTax(100000, 2025), 8412 + 2223.2);
});

test('2026 widened 20% band is cheaper than 2025 at 220k', () => {
  assert.ok(bracketTax(220000, 2026) < bracketTax(220000, 2025));
});

test('Kol Zchut example: 3 months x 20,000 -> no tax due, full refund', () => {
  // 60,000 income -> 6,000 tax; 2.25 points = 6,534 covers it.
  const r = estimateRefund({ year: 2025, gender: 'm', taxableIncome: 60000, taxWithheld: 7500 });
  assert.equal(r.grossTax, 6000);
  assert.equal(r.taxDue, 0);
  assert.equal(r.refund, 7500);
});

test('Kol Zchut example: Feb 2025 discharge, 2 points -> 10 months in 2025', () => {
  const s = { dischargeYear: 2025, dischargeMonth: 2, serviceMonths: 32 };
  assert.equal(soldierPointsForYear({ ...s, gender: 'm' }, 2025), round(2 * 10 / 12));
  assert.equal(soldierPointsForYear({ ...s, gender: 'm' }, 2026), 2);
  assert.equal(soldierPointsForYear({ ...s, gender: 'm' }, 2028), round(2 * 2 / 12));
  assert.equal(soldierPointsForYear({ ...s, gender: 'm' }, 2029), 0);
});

test('service under 12 months gives no soldier points', () => {
  assert.equal(soldierPointsForYear({ dischargeYear: 2025, dischargeMonth: 1, serviceMonths: 8, gender: 'm' }, 2025), 0);
});

test('woman with 22 months gets 2 points, man with 22 gets 1', () => {
  const base = { dischargeYear: 2024, dischargeMonth: 12, serviceMonths: 22 };
  assert.equal(soldierPointsForYear({ ...base, gender: 'f' }, 2025), 2);
  assert.equal(soldierPointsForYear({ ...base, gender: 'm' }, 2025), 1);
});

test('when withholding was too low the result shows an amount owed, not a refund', () => {
  const r = estimateRefund({ year: 2025, gender: 'm', taxableIncome: 150000, taxWithheld: 1000 });
  assert.equal(r.refund, 0);
  assert.ok(r.owes > 0);
  assert.equal(r.worthFiling, false);
});

test('unverified year is flagged', () => {
  const r = estimateRefund({ year: 2024, gender: 'f', taxableIncome: 30000, taxWithheld: 500 });
  assert.ok(r.warnings.some(w => w.includes('2024')));
});

test('unsupported year throws', () => {
  assert.throws(() => estimateRefund({ year: 2019, gender: 'm', taxableIncome: 1, taxWithheld: 0 }));
});

function round(x) { return Math.round(x * 100) / 100; }
