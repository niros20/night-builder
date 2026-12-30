// Research spike for idea 9: rough Israeli tax-refund estimate for a salaried
// young worker. Runs in the browser (no server) and in Node for tests.
// NOT tax advice. Sources: ideas/research/broad/12 and the run-3 notes in README.

// Annual brackets for employment income: [upper bound, rate].
// 2025 per Efraty CPA tables; Kol Zchut says 2024 = 2025 (inferred, not read).
// 2026 per Kol Zchut (20% band widened to 228,000, retroactive to Jan 2026).
// Run 22: confirmed by the Tax Authority's own monthly deductions booklet for
// 2026, "updated to April 2026" (gov.il monthly-deductions-booklet-2026.pdf,
// p.4 and p.11-12): same bands, surtax threshold 721,560, point 242/month,
// sec. 46 minimum 207 a year.
// 2020-2023 added in run 19 (Kol Zchut "מדרגות מס הכנסה - נתוני עבר", updated
// 17.12.2026). Second source for each: ICPAS tax tables 2020/2021/2022 and the
// Tax Authority's 2022 booklet (gov.il); Deloitte Israel Highlights 2023.
// The top band is 47% + 3% surtax (sec. 121B) above the surtax threshold.
const BRACKETS = {
  2020: [[75960, .10], [108960, .14], [174960, .20], [243120, .31], [505920, .35], [651600, .47], [Infinity, .50]],
  2021: [[75480, .10], [108360, .14], [173880, .20], [241680, .31], [502920, .35], [647640, .47], [Infinity, .50]],
  2022: [[77400, .10], [110880, .14], [178080, .20], [247440, .31], [514920, .35], [663240, .47], [Infinity, .50]],
  2023: [[81480, .10], [116760, .14], [187440, .20], [260520, .31], [542160, .35], [698280, .47], [Infinity, .50]],
  2024: [[84120, .10], [120720, .14], [193800, .20], [269280, .31], [560280, .35], [721560, .47], [Infinity, .50]],
  2025: [[84120, .10], [120720, .14], [193800, .20], [269280, .31], [560280, .35], [721560, .47], [Infinity, .50]],
  2026: [[84120, .10], [120720, .14], [228000, .20], [301200, .31], [560280, .35], [721560, .47], [Infinity, .50]],
  // 2027 (run 20): same as 2026. The Dec 2024 law froze indexation for 2025-2027
  // and the March 2026 widening stays. Press only, two sources with the same
  // monthly table (7,010 / 10,060 / 19,000 / 25,100 / 46,690, surtax above
  // 721,560 a year): Bizportal 22.12.2026, Moneyplan 1.12.2026; Calcalist
  // 17.12.2026 confirms 19,000 / 25,100. No official 2027 table read yet.
  2027: [[84120, .10], [120720, .14], [228000, .20], [301200, .31], [560280, .35], [721560, .47], [Infinity, .50]],
};
// Years whose numbers rest on press reports, not on an official table yet.
const PRESS_ONLY_YEARS = [2027];
// Value of one credit point per year. 2,904 (242/month) in 2024-2026.
// 2024 brackets and point value verified in run 4 against the Tax Authority's
// 2024 annual deductions booklet (gov.il). Above 721,560 the 2024 booklet has
// 47% + 3% surtax (sec. 121B), which equals the 50% band used here.
// 2020-2023 (run 19): Kol Zchut "נקודת זיכוי" table; 2020-2022 also in ICPAS
// tables (219/218/223 a month). 2023 (235 a month) has one source only.
const POINT_VALUE = { 2020: 2628, 2021: 2616, 2022: 2676, 2023: 2820, 2024: 2904, 2025: 2904, 2026: 2904, 2027: 2904 }; // 2027: frozen (Bizportal 22.12.2026, Calcalist 17.12.2026: 'instead of 3,118')
const VERIFIED_YEARS = [2020, 2021, 2022, 2023, 2024, 2025, 2026, 2027];
export const SUPPORTED_YEARS = VERIFIED_YEARS;
// Working-teen point (16-18): seen in the 2022 booklet (boy 16-17 = 3.25,
// girl = 3.75) and in 2024-2026 sources. For 2020-2021 (run 20): the Tax
// Authority's own Form 101 has the line "מלאו לי או לבן/בת זוגי 16 שנים וטרם
// מלאו ... 18 שנים בשנת המס" both in the version updated 10.2017 and in the one
// updated 10.2020 (used for 2021), so the point was on the official form all
// through 2018-2021. That is an official source for the point existing, not for
// its value (1 point, as in every later year). Counted from 2020, no warning.
export const TEEN_POINT_FROM = 2020;
const TEEN_POINT_DIRECT_FROM = 2020;
// Section 46 donations: 35% credit on total donations above the yearly minimum,
// up to 30% of taxable income (Kol Zchut, updated 2.12.2026; 2024 booklet).
// 2020-2022: 190 (ICPAS tables; 2022 booklet; Kol Zchut). 2023: 200 (Kol Zchut,
// updated 2.12.2026; Efraty table). 35%: Kol Zchut's worked example for 2019
// already uses 35%, so it covers 2020-2023 too.
const DONATION_MIN = { 2020: 190, 2021: 190, 2022: 190, 2023: 200, 2024: 207, 2025: 207, 2026: 207 };
const DONATION_RATE = 0.35;
// Run 25: from 1.1.2026 every section-46 institution reports each donation to
// the Tax Authority's "תרומות ישראל" system (gov.il service page
// report-public-institution-receipt-donation, updated 01.02.2026; RSM 30.12.2025).
// The donations show in the donor's personal area and feed the refund form, so
// no paper receipt is needed. Employers may also give the credit in the payslip
// (Tax Authority directive 12/2025, 20.11.2025), so it must not be claimed twice.
export const DIGITAL_DONATIONS_FROM = 2026;
export function donationNote(year) {
  return year >= DIGITAL_DONATIONS_FROM
    ? `תרומה מזכה רק למוסד עם אישור לפי סעיף 46. מ-2026 המוסד מדווח כל תרומה ישירות לרשות המסים (מערכת "תרומות ישראל"), והיא מופיעה באזור האישי שלך באתר רשות המסים, בלי קבלה. לבדוק שם שכל תרומה של ${year} מופיעה (תרומה בלי מספר רישום כנראה לא תוכר). אם המעסיק כבר נתן לך זיכוי על תרומה בתלוש, לא לספור אותה שוב.`
    : 'תרומה מזכה רק למוסד עם אישור לפי סעיף 46, ורק עם קבלה.';
}
const DONATION_CAP_SHARE = 0.30;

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
// Run 22: men 23 / women 22 months for 2 points, 36 months after discharge,
// confirmed in the Tax Authority leaflet for discharged soldiers 2026 (gov.il
// Guides_misim-alon-2026-toda-lahyal.pdf, "data current for 2026").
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

// Bachelor's degree (Kol Zchut, updated 24.11.2026; 2024 booklet sec. 3.1):
// - finished 2023 or later: 1 point per year, starting the tax year after the
//   degree ended, for as many years as the studies lasted, at most 3.
// - finished 2014-2022: 1 point for one year only: the year after finishing,
//   or (by choice) the year after that. `deferred: true` picks the later year.
// Internship professions may start later; not modelled.
export function degreePointsForYear(degree, year) {
  if (!degree || !degree.endYear) return 0;
  const { endYear, studyYears = 3, deferred = false } = degree;
  if (endYear >= 2023) {
    const n = Math.min(3, Math.max(1, Math.round(studyYears)));
    return year > endYear && year <= endYear + n ? 1 : 0;
  }
  if (endYear >= 2014) return year === endYear + (deferred ? 2 : 1) ? 1 : 0;
  return 0;
}

export function donationCredit(donations, income, year) {
  const d = Math.max(0, Number(donations) || 0);
  if (DONATION_MIN[year] === undefined || d <= DONATION_MIN[year]) return 0;
  return round2(Math.min(d, income * DONATION_CAP_SHARE) * DONATION_RATE);
}

// Combat reserve service (sec. 39B, amendment 283, temporary order for tax
// years 2026-2027). Points in tax year Y by combat reserve days served in
// Y-1, per the IDF certificate: 30-39 = 0.5, 40-49 = 0.75, 50-54 = 1, then
// +0.25 for every 5 more days, up to 4 points at 110+.
// Official since run 22: the law itself (Sefer HaChukim 3461, 23.11.2025,
// fs.knesset.gov.il 25_lsr_9914119, sec. 2 = temporary order 1.1.2026-31.12.2027)
// and the Tax Authority circular to employers of 16.12.2025 (ref. 2025-001368,
// gov.il employers-info161225-1), same 15-row table; benefit only "בהתאם
// לאישור" from the IDF; Form 101 part ח sec. 16 for the employer route.
// Run 21 had it from three secondary sites only. Kol Zchut (updated 7.1.2026):
// certificate from the IDF reserve hotline 1111 ext. 4; employees via Form 101,
// otherwise a refund request after the year; points count against all taxable
// income, not only salary.
// From tax year 2028 (permanent rule, same circular): 20-24 = 0.75, +0.25 per
// 5 days, 4 at 85+. Not coded: 2028 is not a year the calculator offers yet.
export const RESERVE_YEARS = [2026, 2027];
// Permanent sec. 39B(a) table from tax year 2028 (Sefer HaChukim 3461; Tax
// Authority circular to employers 16.12.2025): 20-24 days = 3/4, 25-29 = 1,
// +1/4 for every further 5 days, up to 4 (85+). Run 23.
export const RESERVE_PERMANENT_FROM = 2028;
export function reserveMinDays(year) { return year >= RESERVE_PERMANENT_FROM ? 20 : 30; }
export function reservePointsForYear(days, year) {
  const d = Math.floor(Number(days) || 0);
  if (year >= RESERVE_PERMANENT_FROM) {
    if (d < 20) return 0;
    if (d < 25) return 0.75;
    return Math.min(4, 1 + Math.floor((d - 25) / 5) * 0.25);
  }
  if (!RESERVE_YEARS.includes(year) || d < 30) return 0;
  if (d < 40) return 0.5;
  if (d < 50) return 0.75;
  return Math.min(4, 1 + Math.floor((d - 50) / 5) * 0.25);
}

export function creditPoints(p, year) {
  const parts = [{ label: 'תושב/ת ישראל', points: 2.25 }];
  if (p.gender === 'f') parts.push({ label: 'אישה', points: 0.5 });
  // Working teens aged 16-18: 1 point (Kol Zchut "נקודות זיכוי לנוער עובד" and
  // "ניכוי מס משכר של בני נוער", 2026). Exact boundary years not stated there.
  if (p.teen16to18 && year >= TEEN_POINT_FROM) parts.push({ label: 'נער/ה עובד/ת בגיל 16–18', points: 1 });
  const sp = p.soldier ? soldierPointsForYear({ ...p.soldier, gender: p.gender }, year) : 0;
  if (sp > 0) parts.push({ label: 'חייל/ת משוחרר/ת', points: sp });
  const dp = degreePointsForYear(p.degree, year);
  if (dp > 0) parts.push({ label: 'תואר ראשון', points: dp });
  const rp = reservePointsForYear(p.reserveDays, year);
  if (rp > 0) parts.push({ label: `מילואים כלוחם/ת (${Math.floor(p.reserveDays)} ימים ב-${year - 1})`, points: rp });
  const total = round2(parts.reduce((s, x) => s + x.points, 0));
  return { parts, total };
}

// p = { year, gender: 'm'|'f', taxableIncome, taxWithheld, teen16to18?, soldier?,
//       degree?: { endYear, studyYears, deferred }, donations?,
//       reserveDays?: combat reserve days in the year BEFORE p.year (IDF certificate) }
// taxableIncome / taxWithheld: annual totals summed over all Form 106s of that year.
export function estimateRefund(p) {
  const year = Number(p.year);
  const income = Math.max(0, Number(p.taxableIncome) || 0);
  const withheld = Math.max(0, Number(p.taxWithheld) || 0);
  const gross = bracketTax(income, year);
  const cp = creditPoints(p, year);
  const credit = round2(cp.total * POINT_VALUE[year]);
  const donation = donationCredit(p.donations, income, year);
  const taxDue = round2(Math.max(0, gross - credit - donation)); // credits cannot go below zero
  const refund = round2(withheld - taxDue);
  const warnings = [];
  if (!VERIFIED_YEARS.includes(year)) warnings.push(`נתוני ${year} לא אומתו מול מקור (הנחה: זהים ל-2025).`);
  if (PRESS_ONLY_YEARS.includes(year)) warnings.push(`נתוני ${year} לפי כתבות (מדרגות ונקודת זיכוי מוקפאות כמו ב-2026), עוד לא לפי טבלה רשמית של רשות המסים.`);
  if (p.degree && p.degree.endYear && p.degree.endYear < 2014) warnings.push('תואר שהסתיים לפני 2014: הכללים שונים ולא חושבו.');
  if (p.teen16to18 && year < TEEN_POINT_DIRECT_FROM) warnings.push(`נקודת הזיכוי לנוער עובד נספרה. לשנת ${year} אין לנו מקור ישיר, רק דף מ-2019 שכבר מתאר אותה. כדאי לוודא בסימולטור של רשות המסים.`);
  if (Number(p.donations) > 0 && DONATION_MIN[year] === undefined) warnings.push(`לא מצאנו את סכום התרומה המינימלי ל-${year}, ולכן התרומות לא נספרו.`);
  else if (Number(p.donations) > 0 && donation === 0) warnings.push(`תרומות עד ${DONATION_MIN[year]} ₪ בשנה לא מזכות.`);
  if (year < 2024 && (p.soldier || p.degree)) warnings.push(`כללי חייל משוחרר ותואר ראשון נבדקו במקורות של 2024–2026. ב-${year} הם יכלו להיות שונים.`);
  const rd = Number(p.reserveDays) || 0;
  if (rd > 0 && !RESERVE_YEARS.includes(year) && year < RESERVE_PERMANENT_FROM) warnings.push(`נקודות זיכוי על מילואים כלוחם קיימות רק בשנות המס 2026–2027 (לפי ימי השירות בשנה שלפני). ב-${year} הן לא נספרו.`);
  else if (rd > 0 && rd < 30) warnings.push(`פחות מ-30 ימי מילואים כלוחם ב-${year - 1} לא מזכים בנקודות ב-${year}.`);
  else if (rd >= 30) warnings.push(`נקודות המילואים נספרו לפי הטבלה בחוק (סעיף 39ב, הוראת שעה ל-2026–2027) ובחוזר רשות המסים למעסיקים מ-16.12.2025. הנקודות ניתנות רק לפי אישור מצה"ל על ימי שירות כלוחם ב-${year - 1} ("אישור על שירות מילואים לעניין סעיף 39ב"). את האישור מבקשים ממוקד המילואים (1111, שלוחה 4, לפי כל-זכות). אם לא נתת אותו למעסיק בטופס 101, מבקשים את הנקודות בבקשת החזר (טופס 135) אחרי סוף השנה (כל-זכות). בדוגמת האישור שבחוזר כתוב שמספר הימים "אינו סופי ועשוי להשתנות", אז כדאי לוודא שיש אישור מעודכן.`);
  if (Number(p.donations) > 0) warnings.push(donationNote(year));
  warnings.push('הערכה בלבד. לא כוללת זיכויים נוספים (הפקדה עצמאית לפנסיה, ילדים, יישוב מזכה, עולה חדש). לאמת בסימולטור של רשות המסים לפני הגשה.');
  return {
    year, income, withheld, grossTax: gross, creditPoints: cp, creditValue: credit,
    donationCredit: donation, taxDue,
    refund: refund > 0 ? refund : 0,
    owes: refund < 0 ? -refund : 0,
    worthFiling: refund >= 100,
    warnings,
  };
}

function round2(x) { return Math.round(x * 100) / 100; }
