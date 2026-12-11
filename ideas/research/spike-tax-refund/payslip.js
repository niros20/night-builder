// Research spike (run 4): first-pass payslip check for young workers.
// Checks only the hourly base wage against the legal minimum for the worker's
// age, and flags hours over the youth limits. NOT legal advice.
// Sources (see README): Kol Zchut "תשלום שכר לבני נוער" (rates from 1.4.2026),
// Bizportal minimum-wage tool (adult 35.40/hour from 1.4.2026), Mako 18.6.2026
// and Kol Zchut (8 hours/day, 40/week for minors).

// Hourly minimums valid from 2026-04-01. Earlier periods are not modelled.
export const MIN_HOURLY_2026 = {
  under16: 26.07,      // 70%
  age16: 27.94,        // 75% (16 until 17)
  age17: 30.92,        // 83% (17 until 18)
  apprentice: 22.35,   // 60%, under-18 apprentice (חניך) only
  adult: 35.40,
};
const VALID_FROM = '2026-04';
// Travel: up to 22.60/day in 2026, per day actually worked, on top of wage
// (Kol Zchut "החזר הוצאות נסיעה", Bizportal 2026). Effective date not found.
export const TRAVEL_DAILY_CAP_2026 = 22.60;

// travel = { workDays, paid, farePerDay?, inWage?, signedBeforeStart? }
export function checkTravel(travel, baseBelowMin) {
  const issues = [], notes = [];
  if (!travel || !(Number(travel.workDays) > 0)) return { issues, notes, expected: null };
  const days = Number(travel.workDays);
  if (travel.inWage) {
    if (!travel.signedBeforeStart) issues.push({ code: 'travel_in_wage_unsigned', text: 'נסיעות "כלולות בשכר" מותר רק אם חתמת על זה לפני שהתחלת לעבוד.' });
    if (baseBelowMin) issues.push({ code: 'travel_in_wage_below_min', text: 'נסיעות "כלולות בשכר" מותר רק אם השכר בלי הנסיעות לא נמוך מהמינימום. אצלך הוא נמוך.' });
    return { issues, notes, expected: null };
  }
  const fare = Number(travel.farePerDay) > 0 ? Math.min(Number(travel.farePerDay), TRAVEL_DAILY_CAP_2026) : null;
  const expected = fare !== null ? round2(fare * days) : null;
  const paid = Number(travel.paid) || 0;
  if (paid === 0) {
    issues.push({ code: 'travel_missing', text: `לא קיבלת נסיעות. מגיע עד ${TRAVEL_DAILY_CAP_2026} ₪ לכל יום שהגעת לעבודה${expected !== null ? ` (אצלך בערך ${expected} ₪)` : ''}, אלא אם אתה גר פחות מ-500 מטר מהעבודה או שיש הסעה.` });
  } else if (expected !== null && paid + 0.5 < expected) {
    notes.push(`קיבלת ${paid} ₪ נסיעות, לפי מחיר הנסיעה שלך מגיע בערך ${expected} ₪. אם המעסיק משלם חופשי חודשי זול יותר, זה מותר.`);
  }
  return { issues, notes, expected };
}

export function minHourlyFor(age, { apprentice = false } = {}) {
  if (age >= 18) return MIN_HOURLY_2026.adult;
  if (apprentice) return MIN_HOURLY_2026.apprentice;
  if (age >= 17) return MIN_HOURLY_2026.age17;
  if (age >= 16) return MIN_HOURLY_2026.age16;
  return MIN_HOURLY_2026.under16;
}

// slip = { month: 'YYYY-MM', age, hours, basePay, apprentice?, maxDayHours?, maxWeekHours?, travel? }
// basePay: wage for those hours, without travel, overtime or bonuses
// (those are paid on top of the minimum, never instead of it).
export function checkPayslip(slip) {
  const issues = [], notes = [];
  if (!slip.month || slip.month < VALID_FROM) {
    notes.push(`התעריפים במחשבון תקפים מאפריל 2026. לחודש ${slip.month || '?'} צריך את הטבלה של אותה תקופה.`);
  }
  const hours = Number(slip.hours) || 0;
  const pay = Number(slip.basePay) || 0;
  const min = minHourlyFor(Number(slip.age), slip);
  const actual = hours > 0 ? round2(pay / hours) : 0;
  const shortfall = hours > 0 ? round2(Math.max(0, min * hours - pay)) : 0;
  if (hours > 0 && actual + 0.005 < min) {
    issues.push({ code: 'below_min', text: `שכר לשעה ${actual} ₪, מתחת למינימום לגילך (${min} ₪). חסרים בערך ${shortfall} ₪ בחודש הזה.` });
  }
  if (Number(slip.age) < 18) {
    if (Number(slip.maxDayHours) > 8) issues.push({ code: 'day_hours', text: 'עבדת יותר מ-8 שעות ביום. לבני נוער זה בדרך כלל אסור (יש מקורות שמתירים 9 מגיל 16; לבדוק).' });
    if (Number(slip.maxWeekHours) > 40) issues.push({ code: 'week_hours', text: 'עבדת יותר מ-40 שעות בשבוע. לבני נוער זה אסור.' });
    notes.push('מתחת לגיל 18 אסור לנכות מהשכר ביטוח לאומי ודמי בריאות.');
  }
  const tr = checkTravel(slip.travel, hours > 0 && actual + 0.005 < min);
  issues.push(...tr.issues); notes.push(...tr.notes);
  notes.push('נסיעות, שעות נוספות ותוספות משולמים בנוסף לשכר המינימום, לא במקומו.');
  return { minHourly: min, actualHourly: actual, shortfall, travelExpected: tr.expected, issues, notes };
}

function round2(x) { return Math.round(x * 100) / 100; }
