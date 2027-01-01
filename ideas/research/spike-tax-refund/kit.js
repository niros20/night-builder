// Research spike (run 14): "night 1" of idea 10 prepared ahead of the owner's
// choice. One flow instead of two pages: "did you work? -> what do you have in
// hand? -> result". Pure logic here; kit.html is the phone-first UI.
// NOT tax or legal advice. Nothing is sent anywhere.
//
// New facts read in run 14 (see README, "תוספת ריצה 14"):
// - Refund request (Form 135): up to 6 years after the end of the tax year
//   (sec. 160). In 2026 the open years are 2020-2025; 2020 closes 31.12.2026.
//   Online from tax year 2019, free. (gov.il itc135, updated 11.06.2026;
//   Bizportal form-135; taxes-refund.co.il, 23.11.2026.)
// - Form 106: employer must hand it over by 31.03 for the previous year, or on
//   the last day of work if the job ended. All 106s of the last 6 years can be
//   downloaded from the personal area on the Tax Authority site. (Kol Zchut
//   "טופס 106", updated 14.10.2026.)
// - Processing time: the official page gives none. Bizportal and one secondary
//   site give different statutory rules, so the kit shows no promise of a date.

import { estimateRefund, SUPPORTED_YEARS, RESERVE_YEARS, RESERVE_PERMANENT_FROM, reserveMinDays, reservePointsForYear } from './refund.js';
import { checkPayslip } from './payslip.js';
import { filingRoute, teenPoint, docsFor135, FILING_SOURCES } from './filing.js';

export const REFUND_YEARS_BACK = 6;
export const CALC_YEARS = SUPPORTED_YEARS; // years refund.js has sourced data for (2020-2026 since run 19)

export const LINKS = {
  form135: { label: 'בקשה להחזר מס (טופס 135) באתר רשות המסים', url: 'https://www.gov.il/he/service/itc135' },
  form106: { label: 'טופס 106 (כל-זכות): מתי מקבלים ואיך מורידים', url: 'https://www.kolzchut.org.il/he/%D7%98%D7%95%D7%A4%D7%A1_106' },
  booklet: { label: 'חוברת רשות המסים 2025: מי חייב בדוח שנתי (עמ\' 3–7)', url: FILING_SOURCES.booklet },
  youthPay: { label: 'שכר לבני נוער (כל-זכות)', url: 'https://www.kolzchut.org.il/he/%D7%AA%D7%A9%D7%9C%D7%95%D7%9D_%D7%A9%D7%9B%D7%A8_%D7%9C%D7%91%D7%A0%D7%99_%D7%A0%D7%95%D7%A2%D7%A8' },
  travel: { label: 'החזר הוצאות נסיעה (כל-זכות)', url: 'https://www.kolzchut.org.il/he/%D7%94%D7%97%D7%96%D7%A8_%D7%94%D7%95%D7%A6%D7%90%D7%95%D7%AA_%D7%A0%D7%A1%D7%99%D7%A2%D7%94' },
};

// Which tax years can still get a refund on `today` (ISO date).
// The current year is not open yet: it can be filed only after it ends.
export function openYears(today) {
  const y = Number(String(today).slice(0, 4));
  const years = [];
  for (let t = y - REFUND_YEARS_BACK; t <= y - 1; t++) years.push(t);
  const oldest = years[0];
  return { years, oldest, oldestCloses: `${oldest + REFUND_YEARS_BACK}-12-31`, current: y };
}

// Year choices for the "I have a 106" picker (run 24). Open years that the
// calculator has data for, newest first, plus the current year as a forecast.
// Default = last year (the 106 most people have in hand). From 1.1.2027 this
// drops 2020 by itself and defaults to 2026; no yearly edit needed.
export function yearOptions(today) {
  const o = openYears(today);
  const years = [o.current, ...o.years.slice().reverse()].filter(y => CALC_YEARS.includes(y));
  const preferred = o.current - 1;
  const selected = years.includes(preferred) ? preferred : years[0];
  return { years, selected };
}

// Short year pickers (reserve pay from National Insurance, student work):
// this year + `back` years before it, default last year. Follows the date.
export function recentYearOptions(today, back) {
  const current = openYears(today).current;
  const years = [];
  for (let y = current; y >= current - back; y--) if (CALC_YEARS.includes(y)) years.push(y);
  const selected = years.includes(current - 1) ? current - 1 : years[0];
  return { years, selected };
}

// Dev/test only: a page may be opened with ?today=YYYY-MM-DD to see how it
// behaves on another date. Anything else falls back to the real date.
export function pickToday(search, realIso) {
  const m = /[?&]today=(\d{4}-\d{2}-\d{2})(?:&|$)/.exec(String(search || ''));
  return m ? m[1] : realIso;
}

export function daysBetween(fromIso, toIso) {
  const a = Date.UTC(...isoParts(fromIso)), b = Date.UTC(...isoParts(toIso));
  return Math.round((b - a) / 86400000);
}
function isoParts(iso) { const [y, m, d] = iso.split('-').map(Number); return [y, m - 1, d]; }

// Status of one tax year for a refund request.
export function yearStatus(year, today) {
  const o = openYears(today);
  if (year >= o.current) return { code: 'not_yet', text: `שנת ${year} עוד לא נגמרה. אפשר להגיש עליה בקשה רק מינואר ${year + 1}. מה שתראה כאן הוא תחזית.` };
  if (year < o.oldest) return { code: 'closed', text: `שנת ${year} כבר סגורה להחזר (אפשר רק ${REFUND_YEARS_BACK} שנים אחורה).` };
  const closes = `${year + REFUND_YEARS_BACK}-12-31`;
  const left = daysBetween(today, closes);
  if (left <= 60) return { code: 'closing', closes, daysLeft: left, text: `שנת ${year} נסגרת ב-${fmtDate(closes)}, ${left === 0 ? 'היום' : left === 1 ? 'מחר' : `בעוד ${left} ימים`}. אם עבדת אז, זה הזמן.` };
  return { code: 'open', closes, text: `אפשר לבקש החזר על ${year} עד ${fmtDate(closes)}.` };
}

// "I don't have a 106": rough annual totals from payslips.
// Uses the slip's taxable pay if the user has it; gross is only a fallback,
// because pension and some deductions lower the taxable amount.
export function annualFromSlips({ months, monthlyTaxable, monthlyGross, monthlyTax }) {
  const m = Math.max(0, Math.min(12, Math.round(Number(months) || 0)));
  const base = Number(monthlyTaxable) > 0 ? Number(monthlyTaxable) : Number(monthlyGross) || 0;
  const warnings = [];
  if (!(Number(monthlyTaxable) > 0)) warnings.push('חישבנו לפי ברוטו. בתלוש יש בדרך כלל שורה "שכר חייב במס"; אם תכניס אותה, ההערכה תהיה מדויקת יותר.');
  warnings.push('הערכה לפי חודש ממוצע. החישוב האמיתי נעשה לפי טופס 106, שאפשר להוריד מהאזור האישי באתר רשות המסים.');
  return { taxableIncome: round2(base * m), taxWithheld: round2((Number(monthlyTax) || 0) * m), months: m, warnings };
}

// Combat reserve days for a tax year: the days served in the year BEFORE it.
// profile.reserveByYear = { 2025: 60, 2026: 12 } (days served in that calendar
// year, from the phone flow), or the older single field profile.reserveDays
// (already "the year before"). Run 22.
export function reserveDaysFor(profile, taxYear) {
  const by = profile?.reserveByYear;
  if (by && by[taxYear - 1] !== undefined) return Number(by[taxYear - 1]) || 0;
  return Number(profile?.reserveDays) || 0;
}

// Reserve-specific to-dos that do not depend on a refund calculation.
// Rule (sec. 39B temporary order; Tax Authority circular to employers
// 16.12.2025): days in year Y-1 give points in tax year Y for Y = 2026, 2027,
// only by the IDF certificate; the employer gives them via Form 101 (part ח,
// sec. 16). From 2028 a permanent table starts at 20 days (run 23).
export function reserveTodos(profile, today) {
  const by = profile?.reserveByYear || {};
  const cur = Number(String(today).slice(0, 4));
  const todo = [], know = [];
  for (const [served, days] of Object.entries(by)) {
    const d = Number(days) || 0, taxYear = Number(served) + 1;
    const permanent = taxYear >= RESERVE_PERMANENT_FROM;
    if (d < reserveMinDays(taxYear) || (!permanent && !RESERVE_YEARS.includes(taxYear))) continue;
    if (permanent) { todo.push(`עשית ${d} ימי מילואים כלוחם/ת ב-${served}: מ-${RESERVE_PERMANENT_FROM} יש טבלה קבועה (מ-20 ימים, ${reservePointsForYear(d, taxYear)} נקודות לפי ${d} ימים). בתחילת ${taxYear}: לבקש מצה"ל את האישור לעניין סעיף 39ב ולתת למעסיק עם טופס 101.`); continue; }
    if (taxYear > cur) todo.push(`עשית ${d} ימי מילואים כלוחם/ת ב-${served}: לבקש מצה"ל "אישור על שירות מילואים לעניין סעיף 39ב" ולתת אותו למעסיק (אם יש) עם טופס 101 (חלק ח', סעיף 16), כדי שנקודות הזיכוי ירדו מהמס כבר בתלוש של ${taxYear}.`);
    else if (taxYear === cur) todo.push(`עשית ${d} ימי מילואים כלוחם/ת ב-${served}: אם יש לך מעסיק ועוד לא נתת לו את האישור מצה"ל, תן עכשיו. מה שלא קיבלת בתלוש ב-${taxYear} אפשר לבקש בבקשת החזר על ${taxYear} מינואר ${taxYear + 1}.`);
    else todo.push(`עשית ${d} ימי מילואים כלוחם/ת ב-${served}: אם הנקודות לא הופיעו בתלושים של ${taxYear}, אפשר לבקש אותן בבקשת החזר על ${taxYear} (טופס 135) עם האישור מצה"ל.`);
  }
  // Run 22 (btl.gov.il "ניכויים מתשלום התגמול" + "תשלום התגמול לפי סוגי זכאים",
  // from 1.1.2026): NI pays directly to students, non-workers, self-employed,
  // hourly workers and daily workers under 75 days, and withholds income tax by
  // the daily-workers table; it does not say credit points are applied. The
  // refund claim: taxes-refund.co.il and (run 23) eycpa.co.il, 4.11.2026.
  if (Object.values(by).some(x => Number(x) > 0)) know.push('אם ביטוח לאומי שילם לך את תגמול המילואים ישירות (סטודנט/ית, לא עבדת לפני, עצמאי/ת, עובד/ת שעתי/ת), הוא ניכה ממנו מס לפי לוח של עובדים יומיים, ולא כתוב שהוא מתחשב בנקודות הזיכוי שלך. בשנה עם הכנסה נמוכה זה יכול להיות מקור להחזר מס. כדי לבדוק: להוסיף את התגמול ואת המס שנוכה ממנו לסכומים של טופס 106 (את הסכומים רואים ב"אישור שנתי למס הכנסה" באזור האישי של ביטוח לאומי, לפי אתרים של יועצי מס).');
  if (Object.values(by).some(x => Number(x) > 0 && Number(x) < 30)) know.push('נקודות על מילואים כלוחם בשנות המס 2026–2027 מתחילות מ-30 ימים בשנה שלפני. מ-2028 הסף יורד ל-20 ימים (לפי חוזר רשות המסים).');
  return { todo, know };
}

// Which question comes next, from what the user has said so far.
// a = { worked: 'yes'|'no'|'notsure', has: Set|array of 'slip'|'106'|'nothing', year? }
export function nextSteps(a) {
  const has = new Set(a.has || []);
  if (a.worked === 'no') return { done: true, message: 'אם לא עבדת, אין כאן מה לבדוק עדיין. כשתתחיל לעבוד, שמור כל תלוש.' };
  const steps = [];
  if (has.has('slip')) steps.push('payslip');
  if (has.has('106')) steps.push('refund106');
  if (has.has('slip') && !has.has('106')) steps.push('refundFromSlips');
  if (has.has('nothing') || steps.length === 0) steps.push('getDocs');
  return { done: false, steps };
}

// Combine everything into one ordered result: money first, then problems,
// then things to know, then what to do now.
// input = { today, profile: { gender, birthDate?, age?, teen16to18?, soldier?, degree?, reserveDays?, reserveByYear? },
//           extra?: string[] (keys of EXTRA_INCOME: income besides the salary),
//           slip?: checkPayslip input, refund?: { year, taxableIncome, taxWithheld, donations? },
//           slipsAnnual?: annualFromSlips input + year,
//           niReserve?: { year, amount, withheld } (reserve pay from National Insurance) }
export function buildResult(input) {
  const today = input.today;
  const money = [], problems = [], know = [], todo = [], links = new Set();
  let route = null, docs = [];
  let slipResult = null, refundResult = null, refundSource = null;

  if (input.slip) {
    slipResult = checkPayslip({ ...input.slip, gender: input.profile?.gender ?? input.slip.gender, birthDate: input.slip.birthDate ?? input.profile?.birthDate, age: input.slip.age ?? input.profile?.age });
    if (slipResult.shortfall > 0.5) money.push({ kind: 'wage', amount: slipResult.shortfall, title: 'חסר בשכר של החודש', text: `לפי השעות והגיל, שולם לך פחות מהמינימום. חסרים בערך ${shekel(slipResult.shortfall)}.` });
    const travel = input.slip.travel;
    if (slipResult.travelExpected && !(Number(travel?.paid) > 0)) money.push({ kind: 'travel', amount: slipResult.travelExpected, title: 'נסיעות שלא שולמו', text: `מגיעים לך בערך ${shekel(slipResult.travelExpected)} נסיעות על החודש הזה.` });
    const inMoney = new Set(['below_min', ...(money.some(m => m.kind === 'travel') ? ['travel_missing'] : [])]);
    for (const i of slipResult.issues) if (!inMoney.has(i.code)) problems.push(i.text);
    for (const n of slipResult.notes) know.push(n);
    if (slipResult.issues.length) {
      todo.push('לשמור צילום של התלוש ושל דוח השעות (גם צילום מסך של משמרות).');
      const gap = slipResult.shortfall > 0.5 ? `שחסרים בערך ${shekel(slipResult.shortfall)}` : 'שמשהו לא מסתדר';
      todo.push(`לשאול את המעסיק בנימוס, בכתב (וואטסאפ מספיק): "בדקתי את התלוש של ${input.slip.month ? input.slip.month.split('-').reverse().map(Number).join('/') : 'החודש'} לפי הכללים לגילי, ונראה ${gap}. אפשר לבדוק?"`);
      links.add('youthPay');
      if (slipResult.issues.some(i => i.code.startsWith('travel'))) links.add('travel');
    }
  }

  let refundInput = null;
  if (input.refund) { refundInput = input.refund; refundSource = '106'; }
  else if (input.slipsAnnual) {
    const a = annualFromSlips(input.slipsAnnual);
    refundInput = { year: input.slipsAnnual.year, taxableIncome: a.taxableIncome, taxWithheld: a.taxWithheld };
    refundSource = 'slips';
    know.push(...a.warnings);
  }
  // Run 22: reserve compensation paid directly by National Insurance (students,
  // non-workers, self-employed, hourly workers). Assumed taxed like salary; the
  // user types the year's total and the tax NI withheld.
  const ni = input.niReserve;
  if (ni && Number(ni.amount) > 0) {
    const nYear = Number(ni.year);
    if (!refundInput) {
      refundInput = { year: nYear, taxableIncome: Number(ni.amount), taxWithheld: Number(ni.withheld) || 0 };
      refundSource = 'ni';
    } else if (Number(refundInput.year) === nYear) {
      refundInput = { ...refundInput, taxableIncome: Number(refundInput.taxableIncome) + Number(ni.amount), taxWithheld: Number(refundInput.taxWithheld) + (Number(ni.withheld) || 0) };
      refundSource = refundSource + '+ni';
    } else {
      know.push(`תגמול המילואים שהכנסת הוא של ${nYear}, והחישוב הוא על ${refundInput.year}, אז הוא לא נכלל. אפשר לבדוק את ${nYear} בנפרד.`);
    }
    if (refundSource.includes('ni')) know.push('חישבנו את תגמול המילואים מביטוח לאומי כמו משכורת (הנחה שלנו). את הסכום ואת המס שנוכה ממנו בודקים מול מה שביטוח לאומי שילם בפועל.');
    // Run 23 (eycpa.co.il, updated 4.11.2026): "תגמול נוסף" is taxed at a special
    // 25% and is not part of the annual return; "תגמול מיוחד" is not income.
    // So only the regular compensation and its tax belong in these fields.
    if (refundSource.includes('ni')) know.push('רק התגמול הרגיל נכנס לחישוב. "תגמול נוסף" ממוסה במס מיוחד של 25% ולא נכלל בדוח השנתי, ו"תגמול מיוחד" לא נחשב הכנסה (לפי אתר של משרד רו"ח, eycpa, 11.2026). אל תוסיף/י אותם לסכום או למס שנוכה.');
  }
  if (refundInput) {
    const year = Number(refundInput.year);
    const st = yearStatus(year, today);
    const p = input.profile || {};
    // Age in the tax year, not today: a birth date beats the manual flag.
    const teenAge = p.birthDate ? teenPoint(p.birthDate, year) : (p.teen16to18 ? 'yes' : 'no');
    const teen = teenAge === 'yes';
    const reserveDays = reserveDaysFor(p, year);
    route = filingRoute({ year, taxableIncome: refundInput.taxableIncome, birthDate: p.birthDate, extra: input.extra });
    if (!CALC_YEARS.includes(year)) {
      know.push(`למחשבון יש נתונים רק ל-${CALC_YEARS[0]}–${CALC_YEARS[CALC_YEARS.length - 1]}. על ${year} אפשר לבדוק בסימולטור של רשות המסים.`);
    } else {
      refundResult = estimateRefund({ year, gender: p.gender, teen16to18: teen, soldier: p.soldier, degree: p.degree, reserveDays, ...refundInput });
      if (teenAge === 'maybe') {
        const more = round2(estimateRefund({ year, gender: p.gender, teen16to18: true, soldier: p.soldier, degree: p.degree, reserveDays, ...refundInput }).refund - refundResult.refund);
        if (more >= 1) know.push(`ב-${year} מלאו לך 16 או 18. יש נקודת זיכוי לנוער, והמקור לא אומר איך סופרים אותה בשנה כזאת. לא ספרנו אותה; אם היא מגיעה לך, ההחזר יכול להיות גבוה בעד ${shekel(more)}.`);
      }
      if (route.form === '1301' && (input.extra || []).length) {
        know.push(`לפי המשכורת בלבד ${refundResult.refund >= 1 ? `יוצא החזר של בערך ${shekel(refundResult.refund)}` : 'לא יוצא החזר'}, אבל ההכנסה הנוספת לא נכללה. היא יכולה להקטין את ההחזר ואפילו להפוך אותו לחוב, ולכן לא ספרנו אותו.`);
      } else if (refundResult.refund >= 1) {
        const title = st.code === 'not_yet' ? `החזר מס צפוי על ${year}` : `החזר מס על ${year}`;
        money.push({ kind: 'refund', amount: refundResult.refund, title, text: `לפי ${({ '106': 'טופס 106', slips: 'התלושים', ni: 'תגמול המילואים מביטוח לאומי', '106+ni': 'טופס 106 ותגמול המילואים', 'slips+ni': 'התלושים ותגמול המילואים' })[refundSource]}, נוכה ממך מס שכנראה לא היה צריך לנכות: בערך ${shekel(refundResult.refund)}.`, worthFiling: refundResult.worthFiling });
      } else if (refundResult.owes > 0) {
        know.push(`לפי החישוב נוכה ממך פחות מס מהנדרש (בערך ${shekel(refundResult.owes)}). אם תגיש בקשה, אולי תצטרך לשלם. כדאי לבדוק עם רואה חשבון לפני שמגישים.`);
      } else {
        know.push(`לפי החישוב אין החזר על ${year}: המס שנוכה מתאים למס שהיה צריך לשלם.`);
      }
      for (const w of refundResult.warnings) know.push(w);
    }
    if (st.code !== 'open') know.unshift(st.text);
    if (route.form === '1301') {
      know.push(...route.reasons, ...route.notes);
      todo.push(route.duty === 'must'
        ? `לבדוק דוח שנתי (טופס 1301) על ${year}: כנראה צריך להגיש אותו גם בלי קשר להחזר, ויש לו מועד אחרון. כדאי להיעזר ברשות המסים או ברואה חשבון.`
        : `לא להשתמש בטופס 135. אם רוצים החזר על ${year}, מבקשים אותו בדוח שנתי (טופס 1301). לברר ברשות המסים אם יש גם חובה להגיש.`);
      links.add('booklet');
    } else if (refundResult && refundResult.worthFiling) {
      if (st.code === 'not_yet') todo.push(`בינואר ${year + 1}: להוריד את טופס 106 (המעסיק חייב לתת עד 31 במרץ) ולבדוק שוב.`);
      else {
        if (refundSource !== 'ni') {
          // Run 24: in Jan-Mar of the next year the 106 may not exist yet (employer deadline 31.03).
          const early = year === openYears(today).current - 1 && Number(String(today).slice(5, 7)) <= 3;
          todo.push(early
            ? `להוריד את כל טופסי 106 של ${year} מהאזור האישי באתר רשות המסים (או לבקש מהמעסיק). המעסיק חייב לתת אותו עד 31.3.${year + 1}, אז אם הוא עוד לא שם, לחכות לו ולהגיש אחרי שיש את כולם.`
            : 'להוריד את כל טופסי 106 של השנה מהאזור האישי באתר רשות המסים (או לבקש מהמעסיק).');
        }
        if (refundSource.includes('ni')) todo.push(`להוריד מביטוח לאומי את "אישור שנתי למס הכנסה" על תגמול המילואים של ${year}: באזור האישי (ps.btl.gov.il) → מילואים → אישורים → אישור שנתי למס הכנסה → שנת ${year}. לפי אתרים של יועצי מס כתוב בו כמה שולם וכמה מס נוכה (לא ראינו אישור אמיתי; אתר אחד אומר שבמילואים מצרפים את אישור התשלום). אפשר גם להזמין בדואר או בטלפון 6050*. אם עבדת גם אצל מעסיק באותה שנה, צריך גם את טופס 106 שלו.`);
        todo.push('להגיש בקשה להחזר (טופס 135) באתר רשות המסים. זה חינם ואפשר לבד; לא צריך לשלם לחברה על זה.');
        links.add('form135');
        docs = docsFor135({ soldier: p.soldier, degree: p.degree, reserveDays, donations: refundInput.donations, year });
        if (refundSource.includes('ni')) docs = [...(refundSource === 'ni' ? docs.filter(d => !d.includes('106')) : docs), 'אישור שנתי למס הכנסה מביטוח לאומי על תגמול המילואים (כמה שולם וכמה מס נוכה)'];
        know.push('טופס 135 הוא בקשה להחזר, לא דוח שנתי: הוא למי שלא חייב בדוח. מי שהייתה לו גם הכנסה מעסק או מחו"ל צריך טופס אחר (1301).');
      }
    }
  }

  const rt = reserveTodos(input.profile, today);
  todo.push(...rt.todo); know.push(...rt.know);

  const extra = input.extra || [];
  if (!refundInput && extra.length) {
    route = filingRoute({ year: openYears(today).current - 1, taxableIncome: 0, extra });
    know.push(...route.reasons);
    todo.push('על ההכנסה הנוספת: לברר ברשות המסים אם צריך להגיש דוח שנתי (טופס 1301).');
    links.add('booklet');
  }

  const o = openYears(today);
  const closing = yearStatus(o.oldest, today);
  if (closing.code === 'closing') know.unshift(`${closing.text} (גם להורים ולאחים שעבדו ב-${o.oldest}.)`);

  if (!input.slip && !refundInput) {
    todo.push('תלוש: המעסיק חייב לתת תלוש כל חודש. אם אין, לבקש (גם בווטסאפ).');
    todo.push('טופס 106: המעסיק חייב לתת עד 31 במרץ על השנה הקודמת, או ביום האחרון אם עזבת. אפשר גם להוריד מהאזור האישי באתר רשות המסים.');
    links.add('form106');
  } else if (!String(refundSource).startsWith('106')) links.add('form106');

  money.sort((a, b) => b.amount - a.amount);
  const total = round2(money.reduce((s, m) => s + m.amount, 0));
  return {
    total, money, problems, know: dedupe(know), todo: dedupe(todo),
    docs, route,
    links: [...links].map(k => LINKS[k]),
    headline: !input.slip && !refundInput ? 'עוד אין מה לבדוק: קודם צריך תלוש או טופס 106. ככה משיגים אותם:' : total > 0 ? `אולי מגיעים לך בערך ${shekel(total)}` : route?.form === '1301' ? 'צריך בדיקה אחרת: כנראה מתאים לך דוח שנתי ולא בקשה להחזר' : 'לא מצאנו כסף שמגיע לך, וזה גם טוב לדעת',
    disclaimer: 'הערכה בלבד, לא ייעוץ מס או ייעוץ משפטי. שום נתון לא נשלח לשום מקום.',
    slip: slipResult, refund: refundResult,
  };
}

export function shekel(x) { return `${Math.round(x).toLocaleString('he-IL')} ₪`; }
export function fmtDate(iso) { const [y, m, d] = iso.split('-'); return `${Number(d)}.${Number(m)}.${y}`; }
function dedupe(a) { return [...new Set(a)]; }
function round2(x) { return Math.round(x * 100) / 100; }
