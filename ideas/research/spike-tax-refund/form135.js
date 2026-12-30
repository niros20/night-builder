// Research spike (run 6): "copy here" table from Form 106 values to the paper
// Form 135 for 2025 (gov.il PDF "itc135-2025"). The PDF's text layer is jumbled,
// so code/label pairs were reconstructed from the layout and cross-checked with
// the form's own explanations ("דברי הסבר"). The online form (secapp.taxes.gov.il) uses the same codes
// in most places, but its screens were NOT seen (needs the owner's login).
// NOT tax advice.
//
// Column: the form has two columns, "בן הזוג הרשום" (right) and "בן/בת הזוג"
// (left). A single filer uses the registered-spouse column ("לרבות מי שאינו
// נשוי/אה"). Run 15: the accessible 2025 form on gov.il (FORM135_ACC) gives, in
// reading order, "בן זוג רשום" -> 158, "בן/בת הזוג" -> 172, and its notes print
// every pair as other/registered (172/158, 086/045, 237/037, 124/024, 324/224,
// 182/181). So the registered column is 158, 045, 037, 024, 224, 181. This is
// read from the text order (consistent in all pairs), not from a sentence.
// 020 follows "תושב/ת ישראל" under "סמן/י X במשבצת המתאימה".
// Run 6 second source: Tax Authority booklet "דע זכויותיך וחובותיך" 2024
// (capitax.co.il/Attachments/da_2024.pdf), chapter ד: 042 confirmed; 024/124 =
// months of service and 224/324 = discharge date as MMYYYY (example "082021");
// 181/182 = degree code + completion year (code 1 = first degree); bank details
// have no field number and the account must be in the registered spouse's name.

export const FORM135_ACC = 'https://www.gov.il/BlobFolder/service/reporting-and-payment-2025-annual-tax-report-for-individuals/he/Service_Pages_Income_tax_annual-report-2026_135-2025-ACC.pdf';
export const FORM135_SOURCE = 'https://www.gov.il/BlobFolder/service/itc135/he/Service_Pages_Income_tax_annual-report-2026_itc135-2025.pdf';

// p: { salary, taxWithheld, pension?, donations?, soldier?: { serviceMonths, dischargeYear, dischargeMonth },
//      degree?: { endYear } }
export function form135Rows(p) {
  const rows = [];
  const add = (code, section, label, value, from, extra = {}) => rows.push({ code, section, label, value, from, ...extra });
  add('020', 'ח.33', 'תושב/ת ישראל (נקודות זיכוי)', 'לסמן', 'כל תושב');
  if (p.salary > 0) add('158', 'ג.3', 'הכנסה ממשכורת / משכר עבודה', round(p.salary), 'טופס 106, שדה 158 או 172 (סכום מכל הטפסים)');
  if (p.pension > 0) add('045', 'ט.46', 'הפקדה לקצבה כ"עמית שכיר"', round(p.pension), 'טופס 106, שדה 045/086 (אותו מספר כמו בטופס)');
  if (p.donations > 0) add('037', 'ט.49', 'תרומות למוסדות ציבור', round(p.donations), 'טופס 106 (037/237) או קבלות. בהגשה מקוונת נמשך אוטומטית ממערכת התרומות');
  if (p.soldier && p.soldier.serviceMonths > 0) {
    add('024', 'ח.42', 'חייל/ת משוחרר/ת: חודשי שירות סדיר', p.soldier.serviceMonths, 'תעודת שחרור (כולל שירות לאומי)');
    const mm = String(p.soldier.dischargeMonth || 1).padStart(2, '0');
    add('224', 'ח.42', 'חייל/ת משוחרר/ת: חודש ושנת שחרור (6 ספרות)', `${mm}${p.soldier.dischargeYear}`, 'תעודת שחרור. בדוגמה של רשות המסים: 082021');
  }
  if (p.degree && p.degree.endYear) add('181', 'ח.43', 'סיום לימודים: קוד ושנת סיום', `קוד 1, ${p.degree.endYear}`, 'קוד 1 = תואר ראשון. צריך לצרף טופס 119 מהמוסד');
  if (p.taxWithheld > 0) add('042', 'י.54', 'מס הכנסה שנוכה במקור ממשכורת', round(p.taxWithheld), 'טופס 106, שדה 042 (סכום מכל הטפסים)');
  add('—', 'פרטי בנק', 'סניף, מספר חשבון ושם בעל החשבון (בלי מספר שדה)', 'למלא', 'חשבון על שם בן הזוג הרשום (אצל רווק/ה: על שמך) + צילום צ\'ק או אישור בנק');
  return rows;
}

export function attachments(p) {
  const a = ['כל טופסי 106 של השנה (מכל מעסיק)', 'אישור על חשבון הבנק (צילום צ\'ק או מכתב מהבנק)'];
  if (p.soldier) a.push('תעודת שחרור או אישור על תום שירות (גם שירות לאומי)');
  if (p.degree) a.push('טופס 119 מהמוסד האקדמי');
  if (p.donations > 0) a.push(p.year >= 2026 ? 'תרומות מ-2026: בלי קבלות, מופיעות באזור האישי (מערכת "תרומות ישראל")' : 'קבלות על תרומות (בהגשה ידנית)');
  if (p.reserveDays >= 30) a.push('אישור מצה"ל על ימי מילואים כלוחם/ת בשנה שלפני ("אישור על שירות מילואים לעניין סעיף 39ב"; ממוקד המילואים 1111, שלוחה 4; לא טופס 3010)');
  return a;
}

function round(x) { return Math.round(x * 100) / 100; }
