// Research spike (run 15): "night 2" of idea 10. Which form, and is a report
// mandatory? Form 135 (short refund request) vs form 1301 (annual report).
// NOT tax advice. Sources, read 21.12.2026:
// - Form 135 for 2025, accessible version (gov.il): "מתאים ליחיד המבקש החזר מס
//   ואינו חייב בהגשת דוח"; not for business income, foreign income, controlling
//   shareholder, small business, kibbutz member, trust income, spread severance,
//   or capital gains other than traded securities -> form 1301.
// - Tax Authority booklet "דע זכויותיך וחובותיך" 2025 (gov.il), pp. 3-7, 93.

export const FILING_SOURCES = {
  form135: 'https://www.gov.il/BlobFolder/service/reporting-and-payment-2025-annual-tax-report-for-individuals/he/Service_Pages_Income_tax_annual-report-2026_135-2025-ACC.pdf',
  booklet: 'https://www.gov.il/BlobFolder/generalpage/income-tax-guide-knowyourright/he/Guides_IncomeTax_da-2025.pdf',
};

// 2025 numbers from the booklet. The salary ceiling is printed there both as
// 721,560 and as 723,000; we use the lower one (safer: warns earlier).
export const LIMITS_2025 = { salary: 721560, minor: 91450, smallBusinessTurnover: 120000 };

// Things that rule out form 135. duty: 'must' = the booklet has no exemption for
// it; 'check' = 135 is excluded, but whether a report is mandatory depends.
export const EXTRA_INCOME = {
  business: { duty: 'must', label: 'עבודה עצמאית בלי תלוש (שיעורים, צילום, עיצוב, מכירות)',
    text: `הכנסה מעבודה עצמאית היא הכנסה מעסק. בדרך כלל צריך דוח שנתי, גם לעוסק פטור. "עסק זעיר" (מחזור עד ${LIMITS_2025.smallBusinessTurnover.toLocaleString('en-US')} ₪ ב-2025, ועוד תנאים) יכול להיות פטור מהדוח המלא.` },
  abroad: { duty: 'check', label: 'כסף מחו"ל (יוטיוב, אפליקציה, לקוח בחו"ל, מניות זרות בחשבון בחו"ל)',
    text: 'מי שהייתה לו הכנסה מחו"ל לא יכול להשתמש בטופס 135, גם אם ההכנסה פטורה.' },
  crypto: { duty: 'check', label: 'רווח ממכירת קריפטו או נכס אחר (לא ניירות ערך בבורסה)',
    text: 'רווח הון שאינו מניירות ערך סחירים לא נכנס בטופס 135.' },
  control: { duty: 'must', label: 'חברה בבעלותי (גם חלקית)',
    text: 'בעל שליטה בחברה חייב בדוח שנתי.' },
  other: { duty: 'check', label: 'נאמנות, חבר קיבוץ, או פריסה של פיצויים',
    text: 'במקרים האלה טופס 135 לא מתאים.' },
};

// Teen credit point (sec. 40ב): the booklet says "16 שנים וטרם מלאו לו 18" but
// not when the age is tested. So: 'yes' only when the person is 16-17 all year;
// 'maybe' in the year they turn 16 or 18; otherwise 'no'.
export function teenPoint(birthDate, year) {
  if (!birthDate) return 'no';
  const [by, bm, bd] = birthDate.split('-').map(Number);
  const turns = Number(year) - by; // age reached during the tax year
  if (turns === 17) return 'yes';
  const jan1 = bm === 1 && bd === 1;
  if (turns === 16) return jan1 ? 'yes' : 'maybe';
  if (turns === 18) return jan1 ? 'no' : 'maybe';
  return 'no';
}

function ageAtYearStart(birthDate, year) {
  const [by, bm, bd] = birthDate.split('-').map(Number);
  return Number(year) - by - (bm === 1 && bd === 1 ? 0 : 1);
}

// p = { year, taxableIncome, birthDate?, extra?: string[] }
// -> { form: '135'|'1301', duty: 'no'|'must'|'check', reasons, notes }
export function filingRoute(p) {
  const year = Number(p.year), income = Number(p.taxableIncome) || 0;
  const reasons = [], notes = [];
  let duty = 'no', form = '135';
  const raise = d => { form = '1301'; if (d === 'must' || duty === 'no') duty = d; };
  for (const key of p.extra || []) {
    const e = EXTRA_INCOME[key];
    if (!e) throw new Error(`סוג הכנסה לא מוכר: ${key}`);
    raise(e.duty); reasons.push(e.text);
  }
  if (income > LIMITS_2025.salary) { raise('must'); reasons.push(`הכנסה מעל ${fmt(LIMITS_2025.salary)} ₪ בשנה מחייבת דוח שנתי.`); }
  if (p.birthDate && income >= LIMITS_2025.minor) {
    const a = ageAtYearStart(p.birthDate, year);
    if (a === 16 || a === 17) { raise('must'); reasons.push(`מי שהיה בן 16–18 בתחילת השנה והרוויח ${fmt(LIMITS_2025.minor)} ₪ או יותר (חייב במס) צריך להגיש דוח שנתי.`); }
    if (a === 18) { raise('check'); reasons.push(`החוברת כותבת "16-18" על חובת דוח מהכנסה של ${fmt(LIMITS_2025.minor)} ₪, בלי לומר אם גיל 18 כלול. כדאי לשאול ברשות המסים.`); }
  }
  if (year !== 2025 && reasons.length) notes.push(`הכללים והתקרות כאן מחוברת 2025. ל-${year} הסכומים יכולים להיות שונים.`);
  return { form, duty, reasons, notes };
}

// What to have ready before starting form 135.
export function docsFor135({ soldier, degree, donations, reserveDays, year } = {}) {
  const d = ['כל טופסי 106 של השנה, מכל מקום עבודה', 'אישור על חשבון בנק על שמך (צילום צ\'ק או מכתב מהבנק)'];
  if (soldier) d.push('תעודת שחרור או אישור על סיום שירות לאומי');
  if (degree) d.push('טופס 119 מהמוסד האקדמי');
  if (donations > 0) d.push(year >= 2026
    ? 'רשימת התרומות מהאזור האישי באתר רשות המסים (מ-2026 אין צורך בקבלות: המוסד מדווח ישירות)'
    : 'קבלות על תרומות');
  if (reserveDays >= 30) d.push('אישור מצה"ל על ימי מילואים כלוחם/ת בשנה שלפני (מוקד המילואים 1111, שלוחה 4)');
  return d;
}

function fmt(n) { return n.toLocaleString('en-US'); }
