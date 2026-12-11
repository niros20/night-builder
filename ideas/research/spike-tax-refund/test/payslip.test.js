import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minHourlyFor, checkPayslip } from '../payslip.js';

test('age bands follow the Kol Zchut table (from 1.4.2026)', () => {
  assert.equal(minHourlyFor(15), 26.07);
  assert.equal(minHourlyFor(16), 27.94);
  assert.equal(minHourlyFor(17), 30.92);
  assert.equal(minHourlyFor(17, { apprentice: true }), 22.35);
  assert.equal(minHourlyFor(19), 35.40);
  assert.equal(minHourlyFor(19, { apprentice: true }), 35.40);
});

test('17-year-old paid 28/hour for 80 hours is flagged with the shortfall', () => {
  const r = checkPayslip({ month: '2026-07', age: 17, hours: 80, basePay: 2240 });
  assert.equal(r.issues[0].code, 'below_min');
  assert.equal(r.shortfall, round(30.92 * 80 - 2240));
});

test('legal youth wage is not flagged', () => {
  const r = checkPayslip({ month: '2026-07', age: 16, hours: 100, basePay: 2794 });
  assert.equal(r.issues.length, 0);
});

test('a teen wage that is legal for 16 is still flagged for an adult', () => {
  const r = checkPayslip({ month: '2026-07', age: 20, hours: 100, basePay: 2794 });
  assert.equal(r.issues[0].code, 'below_min');
});

test('youth hour limits are flagged', () => {
  const r = checkPayslip({ month: '2026-08', age: 16, hours: 180, basePay: 6000, maxDayHours: 10, maxWeekHours: 45 });
  const codes = r.issues.map(i => i.code);
  assert.ok(codes.includes('day_hours') && codes.includes('week_hours'));
});

test('months before April 2026 get a warning about rates', () => {
  const r = checkPayslip({ month: '2025-08', age: 17, hours: 10, basePay: 400 });
  assert.ok(r.notes.some(n => n.includes('אפריל 2026')));
});

function round(x) { return Math.round(x * 100) / 100; }
