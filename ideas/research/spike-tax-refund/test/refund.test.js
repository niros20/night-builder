import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bracketTax, soldierPointsForYear, estimateRefund, degreePointsForYear, donationCredit } from '../refund.js';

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

test('2024 is now verified (gov.il booklet): no unverified-year warning', () => {
  const r = estimateRefund({ year: 2024, gender: 'f', taxableIncome: 30000, taxWithheld: 500 });
  assert.ok(!r.warnings.some(w => w.includes('לא אומתו')));
  assert.equal(r.refund, 500);
});

test('Kol Zchut teen threshold 2026: boy with 3.25 points pays no tax up to ~91,449', () => {
  // Kol Zchut: boy under 18 = 3.25 points = 9,438/yr, no tax below 91,449.
  const r = estimateRefund({ year: 2026, gender: 'm', taxableIncome: 91449, taxWithheld: 0, teen16to18: true });
  assert.equal(r.creditValue, 9438);
  assert.ok(r.grossTax - r.creditValue < 1);
  const g = estimateRefund({ year: 2026, gender: 'f', taxableIncome: 101820, taxWithheld: 0, teen16to18: true });
  assert.equal(g.creditValue, 10890);
  assert.ok(g.grossTax - g.creditValue < 1);
});

test('degree finished 2024 (3 years): 1 point in 2025, 2026, 2027 only', () => {
  const d = { endYear: 2024, studyYears: 3 };
  assert.deepEqual([2024, 2025, 2026, 2027, 2028].map(y => degreePointsForYear(d, y)), [0, 1, 1, 1, 0]);
});

test('4-year degree is still capped at 3 years', () => {
  const d = { endYear: 2023, studyYears: 4 };
  assert.deepEqual([2024, 2025, 2026, 2027].map(y => degreePointsForYear(d, y)), [1, 1, 1, 0]);
});

test('degree finished 2020: one year only, deferral moves it', () => {
  assert.equal(degreePointsForYear({ endYear: 2020 }, 2021), 1);
  assert.equal(degreePointsForYear({ endYear: 2020 }, 2022), 0);
  assert.equal(degreePointsForYear({ endYear: 2020, deferred: true }, 2022), 1);
  assert.equal(degreePointsForYear({ endYear: 2020, deferred: true }, 2021), 0);
});

test('donations: 35% above minimum, capped at 30% of income', () => {
  assert.equal(donationCredit(207, 50000, 2025), 0);
  assert.equal(donationCredit(1000, 50000, 2025), 350);
  assert.equal(donationCredit(20000, 50000, 2025), 15000 * 0.35);
});

test('degree point raises the refund by up to one point value', () => {
  const base = { year: 2025, gender: 'm', taxableIncome: 110000, taxWithheld: 8000 };
  const a = estimateRefund(base);
  const b = estimateRefund({ ...base, degree: { endYear: 2024, studyYears: 3 } });
  assert.equal(b.refund - a.refund, 2904);
});

test('unsupported year throws', () => {
  assert.throws(() => estimateRefund({ year: 2019, gender: 'm', taxableIncome: 1, taxWithheld: 0 }));
});

function round(x) { return Math.round(x * 100) / 100; }
