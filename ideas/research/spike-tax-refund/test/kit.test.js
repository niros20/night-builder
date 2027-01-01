import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openYears, yearStatus, annualFromSlips, nextSteps, buildResult, daysBetween } from '../kit.js';

const TODAY = '2026-12-20';

test('open years in Dec 2026 are 2020-2025 (gov.il example)', () => {
  const o = openYears(TODAY);
  assert.deepEqual(o.years, [2020, 2021, 2022, 2023, 2024, 2025]);
  assert.equal(o.oldestCloses, '2026-12-31');
});

test('2020 is closing in 11 days; 2021 is open until end of 2027', () => {
  const s = yearStatus(2020, TODAY);
  assert.equal(s.code, 'closing');
  assert.equal(s.daysLeft, 11);
  assert.equal(yearStatus(2021, TODAY).closes, '2027-12-31');
  assert.equal(yearStatus(2021, TODAY).code, 'open');
});

test('current year cannot be filed yet; 2019 is closed', () => {
  assert.equal(yearStatus(2026, TODAY).code, 'not_yet');
  assert.equal(yearStatus(2019, TODAY).code, 'closed');
  assert.equal(openYears('2027-01-05').years[0], 2021);
});

test('daysBetween crosses months', () => {
  assert.equal(daysBetween('2026-12-20', '2027-01-01'), 12);
});

test('annual from slips prefers taxable pay and warns when only gross is given', () => {
  const a = annualFromSlips({ months: 4, monthlyTaxable: 3000, monthlyGross: 3200, monthlyTax: 150 });
  assert.equal(a.taxableIncome, 12000);
  assert.equal(a.taxWithheld, 600);
  assert.equal(a.warnings.length, 1);
  const b = annualFromSlips({ months: 13, monthlyGross: 1000, monthlyTax: 10 });
  assert.equal(b.months, 12);
  assert.equal(b.warnings.length, 2);
});

test('routing: slip without 106 also estimates refund from slips; nothing -> how to get docs', () => {
  assert.deepEqual(nextSteps({ worked: 'yes', has: ['slip'] }).steps, ['payslip', 'refundFromSlips']);
  assert.deepEqual(nextSteps({ worked: 'yes', has: ['slip', '106'] }).steps, ['payslip', 'refund106']);
  assert.deepEqual(nextSteps({ worked: 'yes', has: ['nothing'] }).steps, ['getDocs']);
  assert.equal(nextSteps({ worked: 'no' }).done, true);
});

test('typical teen: underpaid slip + tax withheld in 2025 -> both amounts, refund first', () => {
  const r = buildResult({
    today: TODAY,
    profile: { gender: 'm', age: 17, teen16to18: true },
    slip: { month: '2026-07', hours: 80, basePay: 2240, travel: { workDays: 10, paid: 0, farePerDay: 12 } },
    refund: { year: 2025, taxableIncome: 24000, taxWithheld: 900 },
  });
  assert.equal(r.money[0].kind, 'refund');
  assert.equal(r.money[0].amount, 900);
  const kinds = r.money.map(m => m.kind).sort();
  assert.deepEqual(kinds, ['refund', 'travel', 'wage']);
  assert.equal(r.money.find(m => m.kind === 'travel').amount, 120);
  assert.equal(r.money.find(m => m.kind === 'wage').amount, Math.round((30.92 * 80 - 2240) * 100) / 100);
  assert.ok(r.total > 1000);
  assert.ok(r.todo.some(t => t.includes('טופס 135')));
  assert.ok(r.todo.some(t => t.includes('7/2026') && t.includes('234 ₪')));
  assert.ok(r.links.some(l => l.url.includes('itc135')));
  // 2020 closing reminder is shown to everyone in late December 2026
  assert.ok(r.know.some(k => k.includes('2020') && k.includes('11 ימים')));
});

test('current-year estimate is a forecast: no "file now" step, a January step instead', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'f' }, refund: { year: 2026, taxableIncome: 30000, taxWithheld: 700 } });
  assert.equal(r.money[0].amount, 700);
  assert.ok(r.money[0].title.includes('צפוי'));
  assert.ok(r.todo.some(t => t.includes('בינואר 2027')));
  assert.ok(!r.todo.some(t => t.includes('להגיש בקשה')));
});

test('a year without data (2019, closed) gives no number, only a pointer', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm' }, refund: { year: 2019, taxableIncome: 30000, taxWithheld: 700 } });
  assert.equal(r.money.length, 0);
  assert.ok(r.know.some(k => k.includes('2019')));
});

test('run 19: 2020 (closing) now gives a number and the closing date', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm' }, refund: { year: 2020, taxableIncome: 40000, taxWithheld: 900 } });
  assert.equal(r.money[0].amount, 900);
  assert.ok(r.know.some(k => k.includes('2020') && k.includes('31.12.2026')));
  assert.ok(r.todo.some(t => t.includes('טופס 135')));
});

test('run 19: 2022 gives a number', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm' }, refund: { year: 2022, taxableIncome: 30000, taxWithheld: 700 } });
  assert.equal(r.money[0].amount, 700);
});

test('owing tax is shown as a warning, never as money', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm' }, refund: { year: 2025, taxableIncome: 150000, taxWithheld: 1000 } });
  assert.equal(r.money.length, 0);
  assert.ok(r.know.some(k => k.includes('רואה חשבון')));
});

test('refund estimated from slips is labelled as such', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm', teen16to18: true }, slipsAnnual: { year: 2025, months: 6, monthlyTaxable: 4000, monthlyTax: 120 } });
  assert.equal(r.money[0].amount, 720);
  assert.ok(r.money[0].text.includes('התלושים'));
});

test('nothing in hand: how to get a payslip and a 106', () => {
  const r = buildResult({ today: TODAY, profile: {} });
  assert.equal(r.total, 0);
  assert.ok(r.headline.includes('עוד אין'));
  assert.ok(r.todo.some(t => t.includes('31 במרץ')));
  assert.ok(r.links.some(l => l.url.includes('kolzchut')));
});

test('legal slip, no refund -> calm headline, no problems', () => {
  const r = buildResult({ today: TODAY, profile: { gender: 'm', age: 16 }, slip: { month: '2026-07', hours: 100, basePay: 2794 } });
  assert.equal(r.total, 0);
  assert.equal(r.problems.length, 0);
  assert.ok(r.headline.includes('לא מצאנו'));
});

// Run 22: combat reserve days per calendar year in the phone flow.
test('run 22: reserve days are taken from the year before the tax year', async () => {
  const { reserveDaysFor } = await import('../kit.js');
  const p = { reserveByYear: { 2025: 60, 2026: 12 } };
  assert.equal(reserveDaysFor(p, 2026), 60);
  assert.equal(reserveDaysFor(p, 2027), 12);
  assert.equal(reserveDaysFor({ reserveDays: 45 }, 2026), 45);
  assert.equal(reserveDaysFor({ reserveByYear: { 2025: 0 }, reserveDays: 45 }, 2026), 0);
});

test('run 22: 2026 forecast counts 2025 reserve days, 2025 refund does not', async () => {
  const { buildResult } = await import('../kit.js');
  const profile = { gender: 'm', reserveByYear: { 2025: 60, 2026: 0 } };
  const r26 = buildResult({ today: '2026-12-27', profile, refund: { year: 2026, taxableIncome: 120000, taxWithheld: 8000 } });
  assert.ok(r26.refund.creditPoints.parts.some(x => x.label.includes('מילואים')));
  const r25 = buildResult({ today: '2026-12-27', profile, refund: { year: 2025, taxableIncome: 120000, taxWithheld: 8000 } });
  assert.ok(!r25.refund.creditPoints.parts.some(x => x.label.includes('מילואים')));
  assert.ok(!r25.know.some(k => k.includes('רק בשנות המס 2026–2027')), 'no false "year without benefit" warning');
});

test('run 22: reserve to-dos by timing (Dec 2026)', async () => {
  const { reserveTodos } = await import('../kit.js');
  const t = reserveTodos({ reserveByYear: { 2025: 60, 2026: 35 } }, '2026-12-27');
  assert.ok(t.todo.some(x => x.includes('ב-2025') && x.includes('מינואר 2027')));
  assert.ok(t.todo.some(x => x.includes('ב-2026') && x.includes('טופס 101') && x.includes('2027')));
  const none = reserveTodos({ reserveByYear: { 2025: 0, 2026: 0 } }, '2026-12-27');
  assert.equal(none.todo.length + none.know.length, 0);
  assert.ok(t.know.some(x => x.includes('ביטוח לאומי') && x.includes('עובדים יומיים')));
  const few = reserveTodos({ reserveByYear: { 2025: 20 } }, '2026-12-27');
  assert.equal(few.todo.length, 0);
  assert.ok(few.know.some(x => x.includes('30')));
  // 2027 days = tax year 2028: permanent table (run 23), 90 days = 4 points.
  const p28 = reserveTodos({ reserveByYear: { 2027: 90 } }, '2027-06-01').todo;
  assert.equal(p28.length, 1);
  assert.ok(p28[0].includes('4 נקודות'));
});

test('run 22: in 2028, 2026 days give a refund to-do for tax year 2027', async () => {
  const { reserveTodos } = await import('../kit.js');
  const t = reserveTodos({ reserveByYear: { 2026: 50 } }, '2028-02-01');
  assert.ok(t.todo.some(x => x.includes('טופס 135') && x.includes('2027')));
});

test('run 22: NI reserve pay alone gives a refund estimate (student, 60 days in 2025)', async () => {
  const { buildResult } = await import('../kit.js');
  const r = buildResult({ today: '2026-12-27', profile: { gender: 'm', birthDate: '2002-03-01' }, niReserve: { year: 2025, amount: 19726, withheld: 2089 } });
  assert.equal(Math.round(r.refund.refund), 2089);
  assert.ok(r.money.some(m => m.text.includes('ביטוח לאומי')));
  assert.ok(r.know.some(k => k.includes('הנחה שלנו')));
});

test('run 22: NI reserve pay adds to the 106 of the same year, not another year', async () => {
  const { buildResult } = await import('../kit.js');
  const base = { today: '2026-12-27', profile: { gender: 'm' }, refund: { year: 2025, taxableIncome: 40000, taxWithheld: 500 } };
  const same = buildResult({ ...base, niReserve: { year: 2025, amount: 10000, withheld: 1000 } });
  assert.equal(same.refund.income, 50000);
  assert.equal(same.refund.withheld, 1500);
  const other = buildResult({ ...base, niReserve: { year: 2024, amount: 10000, withheld: 1000 } });
  assert.equal(other.refund.income, 40000);
  assert.ok(other.know.some(k => k.includes('לא נכלל')));
});

test('run 22: NI-only path asks for the NI statement, not 106 forms', async () => {
  const { buildResult } = await import('../kit.js');
  const r = buildResult({ today: '2026-12-27', profile: { gender: 'f' }, niReserve: { year: 2025, amount: 19726, withheld: 2089 } });
  assert.ok(!r.todo.some(t => t.includes('להוריד את כל טופסי 106')));
  assert.ok(r.todo.some(t => t.includes('ביטוח לאומי')));
  assert.ok(r.docs.some(d => d.includes('ביטוח לאומי')) && !r.docs.some(d => d.includes('106')));
});

test('run 23: NI reserve note excludes extra/special compensation', () => {
  const r = buildResult({ today: '2026-12-28', profile: { gender: 'm', birthDate: '2002-03-01' }, niReserve: { year: 2025, amount: 19726, withheld: 2089 } });
  const all = JSON.stringify(r);
  assert.ok(all.includes('תגמול נוסף'));
  assert.ok(all.includes('25%'));
});

test('run 23: reserve days in 2027 give a 2028 to-do from 20 days', async () => {
  const { reserveTodos } = await import('../kit.js');
  const r = reserveTodos({ reserveByYear: { 2027: 22 } }, '2026-12-28');
  assert.equal(r.todo.length, 1);
  assert.ok(r.todo[0].includes('2028'));
  assert.ok(r.todo[0].includes('0.75'));
  const none = reserveTodos({ reserveByYear: { 2027: 15 } }, '2026-12-28');
  assert.equal(none.todo.length, 0);
});

// Run 24: year picker follows the date, so the 1.1.2027 switch needs no edit.
import { yearOptions, pickToday } from '../kit.js';
test('yearOptions on 29.12.2026: 2026 forecast + 2025..2020, default 2025', () => {
  const o = yearOptions('2026-12-29');
  assert.deepEqual(o.years, [2026, 2025, 2024, 2023, 2022, 2021, 2020]);
  assert.equal(o.selected, 2025);
});
test('yearOptions on 1.1.2027: 2020 gone, 2027 forecast, default 2026', () => {
  const o = yearOptions('2027-01-01');
  assert.deepEqual(o.years, [2027, 2026, 2025, 2024, 2023, 2022, 2021]);
  assert.equal(o.selected, 2026);
});
test('yearOptions in 2028: only years with data (no 2028 brackets yet)', () => {
  const o = yearOptions('2028-02-01');
  assert.deepEqual(o.years, [2027, 2026, 2025, 2024, 2023, 2022]);
  assert.equal(o.selected, 2027);
});
test('pickToday: ?today= only for a valid ISO date', () => {
  assert.equal(pickToday('?today=2027-01-02', '2026-12-29'), '2027-01-02');
  assert.equal(pickToday('?x=1&today=2027-01-02', '2026-12-29'), '2027-01-02');
  assert.equal(pickToday('?today=tomorrow', '2026-12-29'), '2026-12-29');
  assert.equal(pickToday('', '2026-12-29'), '2026-12-29');
});
test('closing day wording: today / tomorrow / in N days', () => {
  assert.match(yearStatus(2020, '2026-12-31').text, /היום/);
  assert.match(yearStatus(2020, '2026-12-30').text, /מחר/);
  assert.match(yearStatus(2020, '2026-12-29').text, /בעוד 2 ימים/);
});
test('Jan-Mar: refund on last year says the 106 may come only by 31.3', () => {
  const inp = { profile: { gender: 'm' }, refund: { year: 2026, taxableIncome: 30000, taxWithheld: 900 } };
  assert.ok(buildResult({ ...inp, today: '2027-01-05' }).todo.some(t => t.includes('31.3.2027')));
  assert.ok(!buildResult({ ...inp, today: '2027-05-05' }).todo.some(t => t.includes('31.3.2027')));
});
test('NI-only path names the NI annual certificate and where to get it', () => {
  const r = buildResult({ today: '2027-02-01', profile: { gender: 'm' }, niReserve: { year: 2026, amount: 19726, withheld: 2089 } });
  assert.ok(r.todo.some(t => t.includes('אישור שנתי למס הכנסה') && t.includes('ps.btl.gov.il')));
  assert.ok(r.docs.some(d => d.includes('אישור שנתי למס הכנסה')));
});

import { recentYearOptions } from '../kit.js';
test('recentYearOptions: NI/student pickers follow the date (2026 -> 2025 default, 2027 -> 2026 default)', () => {
  assert.deepEqual(recentYearOptions('2026-12-29', 3), { years: [2026, 2025, 2024, 2023], selected: 2025 });
  assert.deepEqual(recentYearOptions('2027-01-01', 3), { years: [2027, 2026, 2025, 2024], selected: 2026 });
  assert.deepEqual(recentYearOptions('2027-01-01', 2), { years: [2027, 2026, 2025], selected: 2026 });
});
