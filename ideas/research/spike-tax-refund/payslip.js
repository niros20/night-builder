// Research spike (runs 4-5): payslip check for young workers. NOT legal advice.
// Checks: hourly base wage vs the legal minimum for age and period (Apr 2024
// onward), birthday-month split, youth hour limits, night work, travel,
// short-term vacation pay (4%), and mandatory pension (age 21 men / 20 women).
// Sources (see README): Kol Zchut "תשלום שכר לבני נוער" (youth tables, birthday
// rule), Bituach Leumi "שכר מינימום" (adult hourly, 182-hour divisor), Kol Zchut
// "יום עבודה ושעות עבודה לנוער", "איסור העסקת נוער בעבודת לילה",
// "ימי חופשה בתשלום לבני נוער עובדים", "חובת ביטוח פנסיוני לעובדים",
// "החזר הוצאות נסיעה".

// Hourly minimum wage tables, each valid from its month until the next one.
export const RATE_TABLES = [
  { from: '2024-04', under16: 23.80, age16: 25.50, age17: 28.21, apprentice: 20.40, adult: 32.30 },
  { from: '2025-04', under16: 25.28, age16: 27.09, age17: 29.97, apprentice: 21.67, adult: 34.32 },
  { from: '2026-04', under16: 26.07, age16: 27.94, age17: 30.92, apprentice: 22.35, adult: 35.40 },
];
export const MIN_HOURLY_2026 = RATE_TABLES[RATE_TABLES.length - 1];
const LATEST = MIN_HOURLY_2026.from;

// Travel: up to 22.60/day actually worked, on top of wage (Kol Zchut, Bizportal
// 2026). Unchanged since 1.2.2016 under the 2016 extension order, per one law
// firm page (adicohen-law, Dec 2026); the order text itself was not read.
export const TRAVEL_DAILY_CAP_2026 = 22.60;
const PENSION_EMPLOYEE_RATE = 0.06; // 6% employee share since Jan 2017 (Kol Zchut)

export function ratesFor(month) {
  let t = null;
  for (const r of RATE_TABLES) if (!month || month >= r.from) t = r;
  return month ? t : MIN_HOURLY_2026;
}

export function minHourlyFor(age, { apprentice = false, month = LATEST } = {}) {
  const t = ratesFor(month) || RATE_TABLES[0];
  if (age >= 18) return t.adult;
  if (apprentice) return t.apprentice;
  if (age >= 17) return t.age17;
  if (age >= 16) return t.age16;
  return t.under16;
}

// Age on a given ISO date (YYYY-MM-DD) for someone born on birthDate.
export function ageOn(birthDate, isoDate) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const [y, m, d] = isoDate.split('-').map(Number);
  let a = y - by;
  if (m < bm || (m === bm && d < bd)) a--;
  return a;
}

function daysInMonth(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

// Minimum for the month, including the birthday-month split: Kol Zchut says pay
// is proportional to the age in each part of the month. With hoursBefore we use
// actual hours; otherwise we split by calendar days (an approximation).
function monthMinimum(slip, hours) {
  const opts = { apprentice: !!slip.apprentice, month: slip.month };
  if (!slip.birthDate || !slip.month) {
    const min = minHourlyFor(Number(slip.age), opts);
    return { min, total: min * hours, split: null, age: Number(slip.age) };
  }
  const first = `${slip.month}-01`;
  const ageStart = ageOn(slip.birthDate, first);
  const [, bm, bd] = slip.birthDate.split('-').map(Number);
  const [, mm] = slip.month.split('-').map(Number);
  const minStart = minHourlyFor(ageStart, opts);
  if (bm !== mm || bd === 1) {
    return { min: minStart, total: minStart * hours, split: null, age: ageStart };
  }
  const minAfter = minHourlyFor(ageStart + 1, opts);
  if (minAfter === minStart) return { min: minStart, total: minStart * hours, split: null, age: ageStart };
  const dim = daysInMonth(slip.month);
  let hBefore;
  if (slip.hoursBeforeBirthday !== undefined && slip.hoursBeforeBirthday !== '' && slip.hoursBeforeBirthday !== null) {
    hBefore = Math.min(hours, Math.max(0, Number(slip.hoursBeforeBirthday)));
  } else {
    hBefore = hours * (bd - 1) / dim;
  }
  const total = minStart * hBefore + minAfter * (hours - hBefore);
  return {
    min: hours > 0 ? round2(total / hours) : minAfter, total, age: ageStart,
    split: { day: bd, minBefore: minStart, minAfter, hoursBefore: round2(hBefore), estimated: slip.hoursBeforeBirthday === undefined || slip.hoursBeforeBirthday === '' || slip.hoursBeforeBirthday === null },
  };
}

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
    issues.push({ code: 'travel_missing', text: `לא קיבלת נסיעות. מגיע עד ${TRAVEL_DAILY_CAP_2026.toFixed(2)} ₪ לכל יום שהגעת לעבודה${expected !== null ? ` (אצלך בערך ${expected} ₪)` : ''}, אלא אם אתה גר פחות מ-500 מטר מהעבודה או שיש הסעה.` });
  } else if (expected !== null && paid + 0.5 < expected) {
    notes.push(`קיבלת ${paid} ₪ נסיעות, לפי מחיר הנסיעה שלך מגיע בערך ${expected} ₪. אם המעסיק משלם חופשי חודשי זול יותר, זה מותר.`);
  }
  return { issues, notes, expected };
}

// "HH:MM" -> minutes after the start of the shift's day; times before 06:00
// are treated as after midnight (e.g. "00:30" -> 24:30).
export function endMinutes(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h)) return null;
  const t = h * 60 + (m || 0);
  return h < 6 ? t + 24 * 60 : t;
}

// Youth hours: 8/day and 40/week; 9/day allowed from 16 only in a 5-day-week
// workplace; 7 hours max on the day before weekly rest; no work on the rest day.
export function checkYouthHours(slip, age) {
  const issues = [], notes = [];
  if (!(age < 18)) return { issues, notes };
  const day = Number(slip.maxDayHours) || 0;
  const dayCap = age >= 16 && slip.fiveDayWeek ? 9 : 8;
  if (day > dayCap) {
    const why = dayCap === 9 ? 'גם במקום עבודה של 5 ימים בשבוע, מגיל 16 מותר עד 9.' : (age >= 16 ? 'מגיל 16 מותר 9 רק במקום עבודה של 5 ימים בשבוע.' : 'מתחת לגיל 16 מותר עד 8.');
    issues.push({ code: 'day_hours', text: `עבדת ${day} שעות ביום אחד. ${why}` });
  }
  if (Number(slip.maxWeekHours) > 40) issues.push({ code: 'week_hours', text: 'עבדת יותר מ-40 שעות בשבוע. לבני נוער זה אסור, גם כשעות נוספות.' });
  if (Number(slip.maxHoursBeforeRest) > 7) issues.push({ code: 'pre_rest_hours', text: 'ביום שלפני המנוחה השבועית (או לפני חג) מותר לנוער לעבוד עד 7 שעות.' });
  // Breaks: 6+ hours in a day -> at least 45 minutes (one part >= 30 min);
  // on the day before weekly rest, at least 30 (Kol Zchut "הפסקות בעבודה לנוער").
  if (slip.breakMinutes !== undefined && slip.breakMinutes !== null && slip.breakMinutes !== '' && day >= 6 && Number(slip.breakMinutes) < 45) {
    issues.push({ code: 'break', text: `ביום של 6 שעות ומעלה מגיעה לנוער הפסקה של לפחות 45 דקות (חלק אחד לפחות חצי שעה). קיבלת ${Number(slip.breakMinutes)}.` });
  }
  if (slip.workedOnRestDay) issues.push({ code: 'rest_day', text: 'אסור להעסיק נוער ביום המנוחה השבועי (36 שעות רצופות).' });
  if (issues.some(i => i.code === 'day_hours' || i.code === 'week_hours')) notes.push('גם כשהשעות אסורות, המעסיק חייב לשלם עליהן, כולל תוספת שעות נוספות.');
  return { issues, notes };
}

// Night work: under 18 not 20:00-08:00; ages 16-18 (not in compulsory school)
// may work until 22:00. 22:00-23:00 only with a ministry permit. In official
// school holidays 16-18 may work until 01:00 if the next day is not a school day.
// Ending after 23:00: the employer must take the worker home (not public transport).
export function checkNight(slip, age) {
  const issues = [], notes = [];
  const end = endMinutes(slip.latestEnd);
  if (end === null || !(age < 18)) return { issues, notes };
  const H = h => h * 60;
  if (age < 16) {
    if (end > H(20)) issues.push({ code: 'night', text: `סיימת ב-${slip.latestEnd}. מתחת לגיל 16 אסור לעבוד אחרי 20:00.` });
    return { issues, notes };
  }
  if (slip.schoolHoliday) {
    if (end > H(25)) issues.push({ code: 'night', text: `סיימת ב-${slip.latestEnd}. גם בחופש, מגיל 16 מותר עד 01:00 בלבד (ורק אם למחרת אין לימודים).` });
  } else if (end > H(23)) {
    issues.push({ code: 'night', text: `סיימת ב-${slip.latestEnd}. בזמן הלימודים מותר עד 22:00, ועד 23:00 רק בהיתר מיוחד של משרד העבודה.` });
  } else if (end > H(22)) {
    notes.push('עבודה בין 22:00 ל-23:00 מותרת רק אם למעסיק יש היתר של משרד העבודה. אפשר לשאול אותו.');
  } else if (end > H(20)) {
    notes.push('בין 20:00 ל-22:00: לפי משרד העבודה מותר רק למי שכבר לא חייב בלימודי חובה; חוברת האכיפה מתירה לכל מי שמעל 16. המקורות סותרים.');
  }
  if (end > H(23)) notes.push('אם סיימת אחרי 23:00, המעסיק חייב להחזיר אותך הביתה (לא בתחבורה ציבורית).');
  return { issues, notes };
}

// Youth hired for under 75 consecutive days and paid by the hour get no
// vacation days, but at least 4% of total pay instead (Kol Zchut).
export function checkShortTermVacation(slip, age) {
  const issues = [], notes = [];
  if (!(age < 18) || !slip.shortTerm) return { issues, notes, expected: null };
  const gross = (Number(slip.basePay) || 0);
  const expected = round2(gross * 0.04);
  const paid = Number(slip.vacationPay) || 0;
  if (paid + 0.5 < expected) {
    issues.push({ code: 'vacation_4pct', text: `בעבודה זמנית של פחות מ-75 ימים בשכר שעתי מגיע לך במקום חופשה לפחות 4% מהשכר: בערך ${expected} ₪. בתלוש מופיע ${paid} ₪. לפעמים משלמים את זה רק בסוף העבודה.` });
  }
  return { issues, notes, expected };
}

// Mandatory pension: men from 21, women from 20. With no previous active fund,
// entitlement starts after 6 months of work (months before the threshold age
// count toward the 6), without retroactive deposits. With an active fund:
// from day one. Employee share 6% (Kol Zchut, "חובת ביטוח פנסיוני לעובדים").
export function checkPension(slip, age) {
  const issues = [], notes = [];
  if (!slip.gender || slip.monthsEmployed === undefined || slip.monthsEmployed === '' || slip.monthsEmployed === null) return { issues, notes };
  const threshold = slip.gender === 'f' ? 20 : 21;
  if (age < threshold) {
    notes.push(`פנסיה חובה מתחילה מגיל ${threshold}. החודשים שעבדת לפני כן נספרים ל-6 חודשי ההמתנה.`);
    return { issues, notes };
  }
  const months = Number(slip.monthsEmployed);
  const entitled = slip.hadPensionBefore ? true : months > 6;
  const deducted = Number(slip.pensionDeducted) || 0;
  if (entitled && deducted === 0) {
    const expected = round2((Number(slip.basePay) || 0) * PENSION_EMPLOYEE_RATE);
    issues.push({ code: 'pension_missing', text: `לא מופיעה הפרשה לפנסיה. ${slip.hadPensionBefore ? 'כשיש לך קרן פעילה מהעבודה הקודמת, מגיע מהיום הראשון (עם השלמה רטרואקטיבית).' : 'אחרי 6 חודשי עבודה מגיע.'} חלקך כ-6% (כ-${expected} ₪), והמעסיק מוסיף 12.5%.` });
  } else if (!entitled) {
    notes.push(`עוד ${6 - months} חודשים בערך עד שמגיעה הפרשה לפנסיה (בלי החזר על חודשי ההמתנה). אם הייתה לך קרן פעילה בעבודה קודמת, מגיע מהיום הראשון.`);
  }
  return { issues, notes };
}

// Recreation pay (דמי הבראה), private sector: only after a full year with the
// employer. Days by seniority: year 1: 5, 2-3: 6, 4-10: 7, 11-15: 8, 16-19: 9,
// 20+: 10. 451.5/day from 1.7.2025 (418 before). Part-time is proportional:
// youth by monthly hours / 173, adults by / 182 (Kol Zchut youth and general
// pages; the two pages use different divisors). Usually paid once a year,
// often in a summer month, so this is a note, not an issue.
export function recreationDays(year) {
  if (year <= 1) return 5; if (year <= 3) return 6; if (year <= 10) return 7;
  if (year <= 15) return 8; if (year <= 19) return 9; return 10;
}
export function recreationEstimate({ age, monthsEmployed, avgMonthlyHours, month = LATEST }) {
  const m = Number(monthsEmployed);
  if (!(m >= 12) || !(Number(avgMonthlyHours) > 0)) return null;
  const year = Math.floor(m / 12); // completed years; pay is for the year just completed
  const fraction = Math.min(1, Number(avgMonthlyHours) / (age < 18 ? 173 : 182));
  const rate = month >= '2025-07' ? 451.5 : 418;
  return { days: recreationDays(year), fraction: round2(fraction), rate, amount: round2(recreationDays(year) * fraction * rate) };
}

// Sick pay (Kol Zchut "ימי מחלה"): all employees, no seniority. Accrue 1.5 days
// per full month (part-time: 1.5 x days worked / 21.66 in a 5-day workplace,
// / 25 in a 6-day one), up to 90. Per sick episode: day 1 unpaid, days 2-3 at
// 50%, day 4 on at 100%, only for days covered by the balance and only with a
// medical certificate. Nothing youth-specific in the source.
// sick = { days, dailyWage, paid, certificate, balance? }
export function sickAccrual(daysWorked, fiveDayWeek = true) {
  return round2(Math.min(1.5, 1.5 * Number(daysWorked) / (fiveDayWeek ? 21.66 : 25)));
}
export function sickPayDue(days, dailyWage, balance = Infinity) {
  // Day 1 unpaid. Day d (d >= 2) is paid only if covered by the balance. Whether
  // the unpaid first day also uses the balance is not stated in the source; we
  // assume it does not (the more generous reading), see README.
  let due = 0;
  for (let d = 2; d <= Number(days); d++) {
    if (d - 1 > balance) break;
    due += (d <= 3 ? 0.5 : 1) * dailyWage;
  }
  return round2(due);
}
export function checkSick(sick) {
  const issues = [], notes = [];
  if (!sick || !(Number(sick.days) > 0)) return { issues, notes, expected: null };
  const wage = Number(sick.dailyWage) || 0;
  const balance = sick.balance === undefined || sick.balance === '' || sick.balance === null ? Infinity : Number(sick.balance);
  if (!sick.certificate) {
    notes.push('דמי מחלה מגיעים רק אם נתת למעסיק אישור מחלה מרופא. אפשר להביא אותו גם עכשיו.');
    return { issues, notes, expected: null };
  }
  const expected = sickPayDue(sick.days, wage, balance);
  const paid = Number(sick.paid) || 0;
  if (wage > 0 && paid + 0.5 < expected) {
    issues.push({ code: 'sick_pay', text: `על ${sick.days} ימי מחלה רצופים מגיע בערך ${expected} ₪: היום הראשון בלי תשלום, השני והשלישי 50%, ומהרביעי 100%. בתלוש ${paid} ₪.` });
  }
  if (Number.isFinite(balance) && Number(sick.days) - 1 > balance) notes.push(`לפי היתרה שהכנסת (${balance} ימים) לא כל הימים מכוסים. צוברים 1.5 ימים בכל חודש מלא, עד 90.`);
  notes.push('אם יש הסכם קיבוצי במקום העבודה, לפעמים משלמים מלא כבר מהיום הראשון.');
  return { issues, notes, expected };
}

// Holiday pay (Kol Zchut "דמי חגים"): only for workers not paid monthly
// (hourly/daily). Conditions: 3 months at the workplace, would have worked that
// day but did not because of the holiday, and worked the day before and after
// (or was absent with the employer's consent). A holiday on Friday/Saturday
// usually does not count unless the place works those days. Amount: like a
// regular day = average daily hours x hourly wage, without travel. Part-time
// does not matter. Nothing youth-specific in the source.
// holiday = { days, avgDayHours, hourly, paid, workedAround }
export function checkHoliday(holiday, monthsEmployed) {
  const issues = [], notes = [];
  if (!holiday || !(Number(holiday.days) > 0)) return { issues, notes, expected: null };
  const m = Number(monthsEmployed);
  if (monthsEmployed !== undefined && monthsEmployed !== '' && monthsEmployed !== null && m < 3) {
    notes.push('דמי חגים מגיעים רק אחרי 3 חודשי עבודה באותו מקום.');
    return { issues, notes, expected: null };
  }
  if (holiday.workedAround === false) {
    notes.push('דמי חגים מגיעים רק אם עבדת יום לפני החג ויום אחריו (או שהמעסיק הסכים שלא תבוא).');
    return { issues, notes, expected: null };
  }
  const expected = round2(Number(holiday.days) * (Number(holiday.avgDayHours) || 0) * (Number(holiday.hourly) || 0));
  const paid = Number(holiday.paid) || 0;
  if (expected > 0 && paid + 0.5 < expected) {
    issues.push({ code: 'holiday_pay', text: `על ${holiday.days} ימי חג שבהם היית אמור לעבוד מגיע בערך ${expected} ₪ (ממוצע שעות ביום × שכר לשעה, בלי נסיעות). בתלוש ${paid} ₪.` });
  }
  notes.push('חג שיוצא בשישי או בשבת בדרך כלל לא מזכה, אלא אם במקום עובדים בימים האלה.');
  return { issues, notes, expected };
}

// slip = { month: 'YYYY-MM', age | birthDate, hours, basePay, apprentice?,
//   hoursBeforeBirthday?, maxDayHours?, maxWeekHours?, fiveDayWeek?,
//   maxHoursBeforeRest?, breakMinutes?, workedOnRestDay?, latestEnd?, schoolHoliday?, travel?,
//   shortTerm?, vacationPay?, gender?, monthsEmployed?, hadPensionBefore?, pensionDeducted?, sick?, holiday? }
// basePay: wage for those hours, without travel, overtime or bonuses.
export function checkPayslip(slip) {
  const issues = [], notes = [];
  if (!slip.month || slip.month < RATE_TABLES[0].from) {
    notes.push(`התעריפים במחשבון מאפריל 2024 והלאה. לחודש ${slip.month || '?'} צריך את הטבלה של אותה תקופה.`);
  }
  const hours = Number(slip.hours) || 0;
  const pay = Number(slip.basePay) || 0;
  const mm = monthMinimum(slip, hours);
  const age = slip.birthDate && slip.month ? ageOn(slip.birthDate, `${slip.month}-${String(daysInMonth(slip.month)).padStart(2, '0')}`) : Number(slip.age);
  const min = mm.min;
  const actual = hours > 0 ? round2(pay / hours) : 0;
  const shortfall = hours > 0 ? round2(Math.max(0, mm.total - pay)) : 0;
  const below = hours > 0 && shortfall > 0.5;
  if (below) {
    issues.push({ code: 'below_min', text: `שכר לשעה ${actual} ₪, מתחת למינימום לגילך (${min} ₪). חסרים בערך ${shortfall} ₪ בחודש הזה.` });
  }
  if (mm.split) {
    notes.push(`החודש היה לך יום הולדת (${mm.split.day} בחודש). עד אז המינימום ${mm.split.minBefore} ₪ לשעה, ומאז ${mm.split.minAfter} ₪.${mm.split.estimated ? ' חילקנו את השעות לפי ימים בחודש; אם תכניס כמה שעות עבדת לפני יום ההולדת, החישוב יהיה מדויק.' : ''}`);
  }
  if (age < 18) notes.push('מתחת לגיל 18 אסור לנכות מהשכר ביטוח לאומי ודמי בריאות.');
  for (const part of [checkYouthHours(slip, age), checkNight(slip, age), checkTravel(slip.travel, below), checkShortTermVacation(slip, age), checkPension(slip, age), checkSick(slip.sick), checkHoliday(slip.holiday, slip.monthsEmployed)]) {
    issues.push(...part.issues); notes.push(...part.notes);
  }
  const rec = recreationEstimate({ age, monthsEmployed: slip.monthsEmployed, avgMonthlyHours: hours, month: slip.month });
  if (rec) notes.push(`אחרי שנת עבודה מגיעים דמי הבראה: ${rec.days} ימים × ${rec.rate} ₪${rec.fraction < 1 ? ` × ${Math.round(rec.fraction * 100)}% משרה` : ''} = בערך ${rec.amount} ₪ לשנה (לפי שעות החודש הזה). בדרך כלל משלמים פעם בשנה, הרבה פעמים בקיץ. אם לא שולם, אפשר לתבוע עד 7 שנים אחורה.`);
  notes.push('נסיעות, שעות נוספות ותוספות משולמים בנוסף לשכר המינימום, לא במקומו.');
  const travelExpected = slip.travel && Number(slip.travel.workDays) > 0 && !slip.travel.inWage && Number(slip.travel.farePerDay) > 0
    ? round2(Math.min(Number(slip.travel.farePerDay), TRAVEL_DAILY_CAP_2026) * Number(slip.travel.workDays)) : null;
  return { minHourly: min, actualHourly: actual, shortfall, travelExpected, issues, notes };
}

function round2(x) { return Math.round(x * 100) / 100; }
