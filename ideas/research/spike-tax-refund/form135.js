// Research spike (run 6): "copy here" table from Form 106 values to the paper
// Form 135 for 2025 (gov.il PDF "itc135-2025"). The PDF's text layer is jumbled,
// so code/label pairs were reconstructed from the layout and cross-checked with
// the form's own explanations ("דברי הסבר"). Codes marked `verify: true` were
// the least certain. The online form (secapp.taxes.gov.il) uses the same codes
// in most places, but its screens were NOT seen (needs the owner's login).
// NOT tax advice.
//
// Column: the form has two columns, "בן הזוג הרשום" and "בן/בת הזוג". For a
// single filer, everything goes in the registered-spouse column; the first code
// of each pair below is that column (158 vs 172 etc. - see README caveat).

export const FORM135_SOURCE = 'https://www.gov.il/BlobFolder/service/itc135/he/Service_Pages_Income_tax_annual-report-2026_itc135-2025.pdf';

// p: { salary, taxWithheld, pension?, donations?, soldier?: { serviceMonths, dischargeYear, dischargeMonth },
//      degree?: { endYear } }
export function form135Rows(p) {
  const rows = [];
  const add = (code, section, label, value, from, extra = {}) => rows.push({ code, section, label, value, from, ...extra });
  add('020', 'ח.33', 'תושב/ת ישראל (נקודות זיכוי)', 'לסמן', 'כל תושב');
  if (p.salary > 0) add('158', 'ג.3', 'הכנסה ממשכורת / משכר עבודה', round(p.salary), 'טופס 106, שדה 158 או 172 (סכום מכל הטפסים)', { verify: true });
  if (p.pension > 0) add('045', 'ט.46', 'הפקדה לקצבה כ"עמית שכיר"', round(p.pension), 'טופס 106, שדה 045 או 086 (אותו מספר כמו בטופס)', { verify: true });
  if (p.donations > 0) add('037', 'ט.49', 'תרומות למוסדות ציבור', round(p.donations), 'טופס 106 (037/237) או קבלות. בהגשה מקוונת נמשך אוטומטית ממערכת התרומות');
  if (p.soldier && p.soldier.serviceMonths > 0) {
    add('024', 'ח.42', 'חייל/ת משוחרר/ת: חודשי שירות סדיר', p.soldier.serviceMonths, 'תעודת שחרור (כולל שירות לאומי)', { verify: true });
    const mm = String(p.soldier.dischargeMonth || 1).padStart(2, '0');
    add('224', 'ח.42', 'חייל/ת משוחרר/ת: תאריך שחרור', `${mm}/${p.soldier.dischargeYear}`, 'תעודת שחרור', { verify: true });
  }
  if (p.degree && p.degree.endYear) add('181', 'ח.43', 'סיום תואר אקדמי: שנת סיום', p.degree.endYear, 'צריך לצרף טופס 119 מהמוסד', { verify: true });
  if (p.taxWithheld > 0) add('042', 'י.54', 'מס הכנסה שנוכה במקור ממשכורת', round(p.taxWithheld), 'טופס 106, שדה 042 (סכום מכל הטפסים)');
  add('277/278', 'פרטי בנק', 'קוד בנק, סניף ומספר חשבון', 'למלא', 'חשבון על שמך + צילום צ\'ק או אישור בנק', { verify: true });
  return rows;
}

export function attachments(p) {
  const a = ['כל טופסי 106 של השנה (מכל מעסיק)', 'אישור על חשבון הבנק (צילום צ\'ק או מכתב מהבנק)'];
  if (p.soldier) a.push('תעודת שחרור או אישור על תום שירות (גם שירות לאומי)');
  if (p.degree) a.push('טופס 119 מהמוסד האקדמי');
  if (p.donations > 0) a.push('קבלות על תרומות (בהגשה ידנית)');
  return a;
}

function round(x) { return Math.round(x * 100) / 100; }
