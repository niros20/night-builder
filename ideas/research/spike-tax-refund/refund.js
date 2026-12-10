// Research spike for idea 9: rough Israeli tax-refund estimate for a salaried
// young worker. Runs in the browser (no server) and in Node for tests.
// NOT tax advice. Sources: ideas/research/broad/12 and the run-3 notes in README.

// Annual brackets for employment income: [upper bound, rate].
// 2025 per Efraty CPA tables; Kol Zchut says 2024 = 2025 (inferred, not read).
// 2026 per Kol Zchut (20% band widened to 228,000, retroactive to Jan 2026).
const BRACKETS = {
  2024: [[84120, .10], [120720, .14], [193800, .20], [269280, .31], [560280, .35], [721560, .47], [Infinity, .50]],
  2025: [[84120, .10], [120720, .14], [193800, .20], [269280, .31], [560280, .35], [721560, .47], [Infinity, .50]],
  2026: [[84120, .10], [120720, .14], [228000, .20], [301200, .31], [560280, .35], [721560, .47], [Infinity, .50]],
};
// Value of one credit point per year. 2025-2026: 242/month (frozen).
// 2024 not verified; assumed equal.
const POINT_VALUE = { 2024: 2904, 2025: 2904, 2026: 2904 };
const VERIFIED_YEARS = [2025, 2026];

export function bracketTax(income, year) {
  const brackets = BRACKETS[year];
  if (!brackets) throw new Error(`שנת מס לא נתמכת: ${year}`);
  let tax = 0, lower = 0;
  for (const [upper, rate] of brackets) {
    if (income <= lower) break;
    tax += (Math.min(income, upper) - lower) * rate;
    lower = upper;
  }
  return round2(tax);
}

// Discharged-soldier points: for 36 months starting the month after discharge.
// Men: >=23 months service -> 2 points, 12-22 -> 1. Women: >=22 -> 2, 12-21 -> 1.
// (National service: 24 -> 2, 12 -> 1.) Prorated by eligible months in the year.
export function soldierPointsForYear({ dischargeYear, dischargeMonth, serviceMonths, gender, national = false }, year) {
  if (!dischargeYear || !serviceMonths || serviceMonths < 12) return 0;
  const full = national ? 24 : (gender === 'f' ? 22 : 23);
  const points = serviceMonths >= full ? 2 : 1;
  const start = dischargeYear * 12 + (dischargeMonth - 1) + 1; // month after discharge
  const end = start + 36 - 1;                                   // inclusive
  const yStart = year * 12, yEnd = year * 12 + 11;
  const months = Math.max(0, Math.min(end, yEnd) - Math.max(start, yStart) + 1);
  return round2(points * months / 12);
}

export function creditPoints(p, year) {
  const parts = [{ label: 'תושב/ת ישראל', points: 2.25 }];
  if (p.gender === 'f') parts.push({ label: 'אישה', points: 0.5 });
  // Bizportal lists 1 point for a teen in the year they turn 16 until 18.
  // Secondary source only: flagged in the output.
  if (p.teen16to18) parts.push({ label: 'נער/ה בגיל 16–18 (לאמת)', points: 1, unverified: true });
  const sp = p.soldier ? soldierPointsForYear({ ...p.soldier, gender: p.gender }, year) : 0;
  if (sp > 0) parts.push({ label: 'חייל/ת משוחרר/ת', points: sp });
  const total = round2(parts.reduce((s, x) => s + x.points, 0));
  return { parts, total };
}

// p = { year, gender: 'm'|'f', taxableIncome, taxWithheld, teen16to18?, soldier? }
// taxableIncome / taxWithheld: annual totals summed over all Form 106s of that year.
export function estimateRefund(p) {
  const year = Number(p.year);
  const income = Math.max(0, Number(p.taxableIncome) || 0);
  const withheld = Math.max(0, Number(p.taxWithheld) || 0);
  const gross = bracketTax(income, year);
  const cp = creditPoints(p, year);
  const credit = round2(cp.total * POINT_VALUE[year]);
  const taxDue = round2(Math.max(0, gross - credit)); // credits cannot go below zero
  const refund = round2(withheld - taxDue);
  const warnings = [];
  if (!VERIFIED_YEARS.includes(year)) warnings.push(`נתוני ${year} לא אומתו מול מקור (הנחה: זהים ל-2025).`);
  if (cp.parts.some(x => x.unverified)) warnings.push('נקודת הזיכוי לגיל 16–18 מבוססת על מקור משני. לאמת.');
  warnings.push('הערכה בלבד. לא כוללת זיכויים נוספים (תואר, פנסיה, תרומות, ילדים, יישוב מזכה). לאמת בסימולטור של רשות המסים לפני הגשה.');
  return {
    year, income, withheld, grossTax: gross, creditPoints: cp, creditValue: credit, taxDue,
    refund: refund > 0 ? refund : 0,
    owes: refund < 0 ? -refund : 0,
    worthFiling: refund >= 100,
    warnings,
  };
}

function round2(x) { return Math.round(x * 100) / 100; }
