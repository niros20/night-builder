import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bracketTax, soldierPointsForYear, estimateRefund, degreePointsForYear, donationCredit, reservePointsForYear } from '../refund.js';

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

// Run 19: 2020-2023 (Kol Zchut past brackets + ICPAS / gov.il 2022 booklet / Deloitte 2023).
test('2020-2023 brackets: first band edges', () => {
  assert.equal(bracketTax(75960, 2020), 7596);
  assert.equal(bracketTax(75480, 2021), 7548);
  assert.equal(bracketTax(77400, 2022), 7740);
  assert.equal(bracketTax(81480, 2023), 8148);
});

test('2022 booklet: teen boy 16-17 = 3.25 points -> tax-free up to 3.25*2676/10%', () => {
  // 3.25 * 2,676 = 8,697 -> covers 10% tax on 86,970, but the 10% band ends at 77,400,
  // so check a salary inside the band: 77,400 -> 7,740 tax < 8,697 -> no tax due.
  const r = estimateRefund({ year: 2022, gender: 'm', teen16to18: true, taxableIncome: 77400, taxWithheld: 1200 });
  assert.equal(r.creditPoints.total, 3.25);
  assert.equal(r.taxDue, 0);
  assert.equal(r.refund, 1200);
});

test('2020: point value 2,628; man 2.25 points pays nothing up to 59,130', () => {
  const r = estimateRefund({ year: 2020, gender: 'm', taxableIncome: 59130, taxWithheld: 500 });
  assert.equal(r.creditValue, 5913);
  assert.equal(r.taxDue, 0);
  const r2 = estimateRefund({ year: 2020, gender: 'm', taxableIncome: 60130, taxWithheld: 500 });
  assert.equal(r2.taxDue, 100);
});

test('2020-2021: teen point counted, no warning (on Form 101 versions 10.2017 and 10.2020)', () => {
  // 70,000 -> 7,000 tax; 3.25*2,616 = 8,502 covers it; withheld 1,500 -> refund 1,500.
  const r = estimateRefund({ year: 2021, gender: 'm', teen16to18: true, taxableIncome: 70000, taxWithheld: 1500 });
  assert.equal(r.creditPoints.total, 3.25);
  assert.equal(r.refund, 1500);
  assert.ok(!r.warnings.some(w => w.includes('נוער')));
  const r20 = estimateRefund({ year: 2020, gender: 'm', teen16to18: true, taxableIncome: 70000, taxWithheld: 1500 });
  assert.equal(r20.creditPoints.total, 3.25);
  assert.ok(!r20.warnings.some(w => w.includes('נוער')));
  const r22 = estimateRefund({ year: 2022, gender: 'm', teen16to18: true, taxableIncome: 70000, taxWithheld: 1500 });
  assert.ok(!r22.warnings.some(w => w.includes('נוער')));
});

test('donation minimums: 190 in 2020-2022, 200 in 2023 (Kol Zchut)', () => {
  assert.equal(donationCredit(190, 100000, 2020), 0);
  assert.equal(donationCredit(191, 100000, 2022), 66.85);
  assert.equal(donationCredit(200, 100000, 2023), 0);
  assert.equal(donationCredit(1000, 100000, 2023), 350);
});

test('a year with no donation minimum gives no credit and says so', () => {
  assert.equal(donationCredit(1000, 100000, 2019), 0);
});

test('older years warn that soldier/degree rules were checked only for 2024-2026', () => {
  const r = estimateRefund({ year: 2021, gender: 'm', taxableIncome: 50000, taxWithheld: 500, soldier: { dischargeYear: 2020, dischargeMonth: 3, serviceMonths: 32 } });
  assert.ok(r.warnings.some(w => w.includes('חייל משוחרר')));
});

test('2027: frozen = 2026 brackets and 2,904 point, with a press-only warning', () => {
  const a = estimateRefund({ year: 2027, gender: 'm', taxableIncome: 150000, taxWithheld: 20000 });
  const b = estimateRefund({ year: 2026, gender: 'm', taxableIncome: 150000, taxWithheld: 20000 });
  assert.equal(a.taxDue, b.taxDue);
  assert.equal(a.refund, b.refund);
  assert.ok(a.warnings.some(w => w.includes('כתבות')));
  assert.ok(!b.warnings.some(w => w.includes('כתבות')));
  assert.ok(!a.warnings.some(w => w.includes('לא אומתו')));
});

// Run 21: combat reserve points (sec. 39B, tax years 2026-2027 only).
test('reserve points: full 15-row table from the sources', () => {
  const rows = [[29, 0], [30, .5], [39, .5], [40, .75], [49, .75], [50, 1], [54, 1], [55, 1.25], [60, 1.5],
    [65, 1.75], [70, 2], [75, 2.25], [80, 2.5], [85, 2.75], [90, 3], [95, 3.25], [100, 3.5], [105, 3.75],
    [109, 3.75], [110, 4], [200, 4]];
  for (const [d, pts] of rows) assert.equal(reservePointsForYear(d, 2026), pts, `${d} days`);
});

test('reserve points: none before 2026; temporary table 2026-27; permanent from 2028', () => {
  assert.equal(reservePointsForYear(80, 2025), 0);
  assert.equal(reservePointsForYear(80, 2027), 2.5);
  assert.equal(reservePointsForYear(80, 2028), 3.75);
});

test('reserve points lower the tax: 2026, 120,000 income, 60 days in 2025', () => {
  const base = { year: 2026, gender: 'm', taxableIncome: 120000, taxWithheld: 8000 };
  const a = estimateRefund(base);
  const b = estimateRefund({ ...base, reserveDays: 60 });
  // 1.5 points × 2,904 = 4,356 less tax
  assert.equal(Math.round(a.taxDue - b.taxDue), 4356);
  assert.ok(b.creditPoints.parts.some(x => x.label.includes('מילואים')));
  assert.ok(b.warnings.some(w => w.includes('טופס 135')));
});

test('reserve days in a year without the benefit warn and do not count', () => {
  const r = estimateRefund({ year: 2025, gender: 'm', taxableIncome: 100000, taxWithheld: 5000, reserveDays: 90 });
  assert.ok(!r.creditPoints.parts.some(x => x.label.includes('מילואים')));
  assert.ok(r.warnings.some(w => w.includes('רק בשנות המס 2026–2027')));
  const s = estimateRefund({ year: 2026, gender: 'm', taxableIncome: 100000, taxWithheld: 5000, reserveDays: 20 });
  assert.ok(s.warnings.some(w => w.includes('פחות מ-30')));
});


// Run 22: the table is now from the law and the Tax Authority circular.
test('reserve warning cites the law and the circular, not "three sites"', () => {
  const r = estimateRefund({ year: 2026, gender: 'm', taxableIncome: 100000, taxWithheld: 5000, reserveDays: 45 });
  assert.ok(r.warnings.some(w => w.includes('בחוק') && w.includes('16.12.2025')));
  assert.ok(!r.warnings.some(w => w.includes('שלושה אתרים')));
});

test('run 23: permanent reserve table from 2028', async () => {
  const { reservePointsForYear, reserveMinDays } = await import('../refund.js');
  assert.equal(reservePointsForYear(19, 2028), 0);
  assert.equal(reservePointsForYear(20, 2028), 0.75);
  assert.equal(reservePointsForYear(24, 2028), 0.75);
  assert.equal(reservePointsForYear(25, 2028), 1);
  assert.equal(reservePointsForYear(30, 2028), 1.25);
  assert.equal(reservePointsForYear(84, 2028), 3.75);
  assert.equal(reservePointsForYear(85, 2028), 4);
  assert.equal(reservePointsForYear(200, 2029), 4);
  assert.equal(reservePointsForYear(25, 2027), 0);
  assert.equal(reserveMinDays(2027), 30);
  assert.equal(reserveMinDays(2028), 20);
});

test('run 25: donations from 2026 need no receipt (digital system), earlier years do', async () => {
  const { donationNote } = await import('../refund.js');
  const { docsFor135 } = await import('../filing.js');
  assert.ok(donationNote(2026).includes('תרומות ישראל'));
  assert.ok(donationNote(2026).includes('בתלוש'));
  assert.ok(donationNote(2025).includes('קבלה'));
  assert.ok(!donationNote(2025).includes('תרומות ישראל'));
  assert.ok(docsFor135({ donations: 500, year: 2026 }).some(d => d.includes('האזור האישי')));
  assert.ok(docsFor135({ donations: 500, year: 2025 }).includes('קבלות על תרומות'));
  const r = estimateRefund({ year: 2026, taxableIncome: 60000, taxWithheld: 3000, donations: 1000 });
  assert.ok(r.warnings.some(w => w.includes('תרומות ישראל')));
});
