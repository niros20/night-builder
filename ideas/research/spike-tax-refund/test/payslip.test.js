import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minHourlyFor, checkPayslip, ageOn, endMinutes, recreationDays, recreationEstimate } from '../payslip.js';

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

test('months before April 2024 get a warning about rates', () => {
  const r = checkPayslip({ month: '2023-08', age: 17, hours: 10, basePay: 400 });
  assert.ok(r.notes.some(n => n.includes('אפריל 2024')));
});

test('travel: nothing paid for 10 days at 11/day is flagged with ~110', () => {
  const r = checkPayslip({ month: '2026-07', age: 17, hours: 50, basePay: 1600, travel: { workDays: 10, paid: 0, farePerDay: 11 } });
  const t = r.issues.find(i => i.code === 'travel_missing');
  assert.ok(t && t.text.includes('110'));
  assert.equal(r.travelExpected, 110);
});

test('travel: fare above the daily cap is capped at 22.60', () => {
  const r = checkPayslip({ month: '2026-07', age: 19, hours: 50, basePay: 1800, travel: { workDays: 10, paid: 226, farePerDay: 30 } });
  assert.equal(r.travelExpected, 226);
  assert.equal(r.issues.length, 0);
});

test('travel included in wage: needs signature before start and base >= minimum', () => {
  const r = checkPayslip({ month: '2026-07', age: 17, hours: 50, basePay: 1400, travel: { workDays: 10, inWage: true } });
  const codes = r.issues.map(i => i.code);
  assert.ok(codes.includes('travel_in_wage_unsigned') && codes.includes('travel_in_wage_below_min'));
  const ok = checkPayslip({ month: '2026-07', age: 17, hours: 50, basePay: 1600, travel: { workDays: 10, inWage: true, signedBeforeStart: true } });
  assert.equal(ok.issues.length, 0);
});

function round(x) { return Math.round(x * 100) / 100; }

// ---- run 5 ----
test('earlier periods use their own table (Kol Zchut youth tables, BTL adult)', () => {
  assert.equal(minHourlyFor(17, { month: '2025-08' }), 29.97);
  assert.equal(minHourlyFor(16, { month: '2024-06' }), 25.50);
  assert.equal(minHourlyFor(15, { month: '2025-03' }), 23.80);
  assert.equal(minHourlyFor(20, { month: '2025-04' }), 34.32);
  assert.equal(minHourlyFor(20, { month: '2024-04' }), 32.30);
  // 29/hour at 17 was legal in Aug 2024 (28.21) but not in Aug 2025 (29.97)
  assert.equal(checkPayslip({ month: '2024-08', age: 17, hours: 10, basePay: 290 }).issues.length, 0);
  assert.equal(checkPayslip({ month: '2025-08', age: 17, hours: 10, basePay: 290 }).issues[0].code, 'below_min');
});

test('ageOn handles birthdays', () => {
  assert.equal(ageOn('2009-07-11', '2026-07-10'), 16);
  assert.equal(ageOn('2009-07-11', '2026-07-11'), 17);
});

test('birthday mid-month splits the minimum (Kol Zchut example: 17th birthday on the 11th)', () => {
  // with actual hours before the birthday
  const r = checkPayslip({ month: '2026-07', birthDate: '2009-07-11', hours: 100, hoursBeforeBirthday: 30, basePay: 0 });
  assert.equal(r.shortfall, Math.round((27.94 * 30 + 30.92 * 70) * 100) / 100);
  assert.ok(r.notes.some(n => n.includes('יום הולדת')));
  // paying the old rate for the whole month is flagged
  const r2 = checkPayslip({ month: '2026-07', birthDate: '2009-07-11', hours: 100, hoursBeforeBirthday: 30, basePay: 2794 });
  assert.equal(r2.issues[0].code, 'below_min');
  // without hours: split by days (10 of 31)
  const r3 = checkPayslip({ month: '2026-07', birthDate: '2009-07-11', hours: 31, basePay: 0 });
  assert.equal(r3.shortfall, Math.round((27.94 * 10 + 30.92 * 21) * 100) / 100);
});

test('birthday on the 1st or in another month: no split', () => {
  const r = checkPayslip({ month: '2026-07', birthDate: '2009-07-01', hours: 10, basePay: 309.2 });
  assert.equal(r.minHourly, 30.92);
  assert.ok(!r.notes.some(n => n.includes('יום הולדת')));
  assert.equal(checkPayslip({ month: '2026-07', birthDate: '2009-03-05', hours: 10, basePay: 0 }).minHourly, 30.92);
});

test('turning 18 mid-month moves to the adult rate', () => {
  const r = checkPayslip({ month: '2026-09', birthDate: '2008-09-16', hours: 60, hoursBeforeBirthday: 30, basePay: 30 * 30.92 + 30 * 35.40 });
  assert.equal(r.issues.length, 0);
});

test('9 hours a day: allowed from 16 only in a 5-day-week workplace', () => {
  const base = { month: '2026-08', age: 16, hours: 40, basePay: 1200, maxDayHours: 9 };
  assert.ok(checkPayslip(base).issues.some(i => i.code === 'day_hours'));
  assert.ok(!checkPayslip({ ...base, fiveDayWeek: true }).issues.some(i => i.code === 'day_hours'));
  assert.ok(checkPayslip({ ...base, age: 15, fiveDayWeek: true }).issues.some(i => i.code === 'day_hours'));
  assert.ok(checkPayslip({ ...base, maxDayHours: 10, fiveDayWeek: true }).issues.some(i => i.code === 'day_hours'));
});

test('day before weekly rest: max 7 hours; no work on the rest day', () => {
  const r = checkPayslip({ month: '2026-08', age: 17, hours: 20, basePay: 700, maxHoursBeforeRest: 8, workedOnRestDay: true });
  const codes = r.issues.map(i => i.code);
  assert.ok(codes.includes('pre_rest_hours') && codes.includes('rest_day'));
});

test('endMinutes treats early-morning times as after midnight', () => {
  assert.equal(endMinutes('22:30'), 22 * 60 + 30);
  assert.equal(endMinutes('00:30'), 24 * 60 + 30);
});

test('night work rules for minors', () => {
  const s = { month: '2026-08', hours: 20, basePay: 700 };
  assert.ok(checkPayslip({ ...s, age: 15, latestEnd: '21:00' }).issues.some(i => i.code === 'night'));
  assert.ok(!checkPayslip({ ...s, age: 17, latestEnd: '22:00' }).issues.some(i => i.code === 'night'));
  const permit = checkPayslip({ ...s, age: 17, latestEnd: '22:45' });
  assert.ok(!permit.issues.some(i => i.code === 'night') && permit.notes.some(n => n.includes('היתר')));
  assert.ok(checkPayslip({ ...s, age: 17, latestEnd: '23:30' }).issues.some(i => i.code === 'night'));
  const hol = checkPayslip({ ...s, age: 17, latestEnd: '00:30', schoolHoliday: true });
  assert.ok(!hol.issues.some(i => i.code === 'night') && hol.notes.some(n => n.includes('הביתה')));
  assert.ok(checkPayslip({ ...s, age: 17, latestEnd: '01:30', schoolHoliday: true }).issues.some(i => i.code === 'night'));
  assert.equal(checkPayslip({ ...s, age: 19, basePay: 708, latestEnd: '03:00' }).issues.length, 0);
});

test('short-term youth job: at least 4% of pay instead of vacation', () => {
  const r = checkPayslip({ month: '2026-08', age: 16, hours: 100, basePay: 2794, shortTerm: true, vacationPay: 0 });
  const v = r.issues.find(i => i.code === 'vacation_4pct');
  assert.ok(v && v.text.includes('111.76'));
  assert.equal(checkPayslip({ month: '2026-08', age: 16, hours: 100, basePay: 2794, shortTerm: true, vacationPay: 112 }).issues.length, 0);
});

test('pension: from 21 (men) / 20 (women), after 6 months unless an active fund existed', () => {
  const s = { month: '2026-08', hours: 100, basePay: 3540, pensionDeducted: 0 };
  assert.ok(!checkPayslip({ ...s, age: 20, gender: 'm', monthsEmployed: 12 }).issues.some(i => i.code === 'pension_missing'));
  assert.ok(checkPayslip({ ...s, age: 20, gender: 'f', monthsEmployed: 12 }).issues.some(i => i.code === 'pension_missing'));
  assert.ok(!checkPayslip({ ...s, age: 22, gender: 'm', monthsEmployed: 4 }).issues.some(i => i.code === 'pension_missing'));
  assert.ok(checkPayslip({ ...s, age: 22, gender: 'm', monthsEmployed: 4, hadPensionBefore: true }).issues.some(i => i.code === 'pension_missing'));
  const ok = checkPayslip({ ...s, age: 22, gender: 'm', monthsEmployed: 12, pensionDeducted: 212.4 });
  assert.equal(ok.issues.length, 0);
});

test('youth break: 45 minutes on a day of 6+ hours', () => {
  const s = { month: '2026-08', age: 16, hours: 40, basePay: 1200, maxDayHours: 7 };
  assert.ok(checkPayslip({ ...s, breakMinutes: 20 }).issues.some(i => i.code === 'break'));
  assert.ok(!checkPayslip({ ...s, breakMinutes: 45 }).issues.some(i => i.code === 'break'));
  assert.ok(!checkPayslip({ ...s, maxDayHours: 5, breakMinutes: 0 }).issues.some(i => i.code === 'break'));
  assert.ok(!checkPayslip({ ...s, age: 19, basePay: 1500, breakMinutes: 0 }).issues.some(i => i.code === 'break'));
});

test('recreation pay: after a full year, proportional, Kol Zchut youth example', () => {
  assert.equal(recreationDays(1), 5); assert.equal(recreationDays(3), 6); assert.equal(recreationDays(4), 7); assert.equal(recreationDays(20), 10);
  assert.equal(recreationEstimate({ age: 17, monthsEmployed: 11, avgMonthlyHours: 80 }), null);
  // 2nd year (6 days), 86.5 hours/month = half of 173 -> 6 * 0.5 * 451.5 = 1354.5
  assert.equal(recreationEstimate({ age: 17, monthsEmployed: 24, avgMonthlyHours: 86.5 }).amount, 1354.5);
  assert.equal(recreationEstimate({ age: 19, monthsEmployed: 12, avgMonthlyHours: 182, month: '2025-03' }).amount, 5 * 418);
  const r = checkPayslip({ month: '2026-08', age: 17, hours: 86.5, basePay: 2700, monthsEmployed: 14 });
  assert.ok(r.notes.some(n => n.includes('דמי הבראה')));
});

test('sick pay: day 1 unpaid, days 2-3 at 50%, day 4+ full, needs certificate and balance', async () => {
  const { sickPayDue, sickAccrual } = await import('../payslip.js');
  assert.equal(sickPayDue(1, 300), 0);
  assert.equal(sickPayDue(3, 300), 300);
  assert.equal(sickPayDue(5, 300), 900);
  assert.equal(sickPayDue(5, 300, 2), 300); // only days 2-3 covered
  assert.equal(sickAccrual(21.66), 1.5);
  assert.equal(sickAccrual(10), 0.69); // Kol Zchut example
  assert.equal(sickAccrual(10, false), 0.6);
  const s = { month: '2026-08', age: 17, hours: 80, basePay: 2500 };
  assert.ok(checkPayslip({ ...s, sick: { days: 4, dailyWage: 250, paid: 0, certificate: true } }).issues.some(i => i.code === 'sick_pay'));
  assert.ok(!checkPayslip({ ...s, sick: { days: 4, dailyWage: 250, paid: 500, certificate: true } }).issues.some(i => i.code === 'sick_pay'));
  const noCert = checkPayslip({ ...s, sick: { days: 4, dailyWage: 250, paid: 0, certificate: false } });
  assert.ok(!noCert.issues.some(i => i.code === 'sick_pay'));
  assert.ok(noCert.notes.some(n => n.includes('אישור מחלה')));
});

test('holiday pay: hourly worker after 3 months, worked around the holiday', () => {
  const s = { month: '2026-09', age: 17, hours: 80, basePay: 2500, monthsEmployed: 5 };
  // Kol Zchut example scale: 40/hour x 7.5 hours = 300 per day
  const r = checkPayslip({ ...s, holiday: { days: 2, avgDayHours: 7.5, hourly: 40, paid: 0, workedAround: true } });
  assert.ok(r.issues.some(i => i.code === 'holiday_pay' && i.text.includes('600')));
  assert.ok(!checkPayslip({ ...s, holiday: { days: 2, avgDayHours: 7.5, hourly: 40, paid: 600, workedAround: true } }).issues.some(i => i.code === 'holiday_pay'));
  assert.ok(!checkPayslip({ ...s, monthsEmployed: 2, holiday: { days: 2, avgDayHours: 7.5, hourly: 40, paid: 0 } }).issues.some(i => i.code === 'holiday_pay'));
  assert.ok(!checkPayslip({ ...s, holiday: { days: 1, avgDayHours: 5, hourly: 40, paid: 0, workedAround: false } }).issues.some(i => i.code === 'holiday_pay'));
});
