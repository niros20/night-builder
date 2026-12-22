// Classroom exercise, part 2 (run 16, "night 3" of idea 10): fictional Form 106
// summaries of fictional young workers, tax year 2025. Students decide which
// credit points apply, whether money comes back, and which form to use.
// Every name and number is invented. The answers are NOT written here by hand:
// solve() runs the same engine as the kit (refund.js + filing.js), and the test
// pins the expected answers so a change in the engine shows up in class too.
import { estimateRefund } from './refund.js';
import { teenPoint, filingRoute } from './filing.js';

export const YEAR = 2025;

export const REFUND_CASES = [
  {
    id: 'neta', name: 'נטע',
    story: 'נולדה ב-1.3.2008 (בת 17 בכל 2025). עבדה בקיץ בחנות בגדים. המעסיק הוריד ממנה מס כי לא מילאה טופס 101.',
    p: { gender: 'f', birthDate: '2008-03-01', taxableIncome: 18000, taxWithheld: 1200 },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (158)', '18,000 ₪'], ['מס שנוכה (042)', '1,200 ₪'], ['עוד הכנסות', 'אין']],
    expected: { points: ['resident', 'woman', 'teen'], money: 'refund', form: '135' },
  },
  {
    id: 'ori', name: 'אורי',
    story: 'השתחרר במרץ 2024 אחרי 32 חודשי שירות. ב-2025 עבד כל השנה במחסן. בטופס 101 לא סימן שהוא חייל משוחרר.',
    p: { gender: 'm', soldier: { dischargeYear: 2024, dischargeMonth: 3, serviceMonths: 32 }, taxableIncome: 96000, taxWithheld: 3000 },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (158)', '96,000 ₪'], ['מס שנוכה (042)', '3,000 ₪'], ['עוד הכנסות', 'אין']],
    expected: { points: ['resident', 'soldier'], money: 'refund', form: '135' },
  },
  {
    id: 'michal', name: 'מיכל',
    story: 'סיימה תואר ראשון של 3 שנים ביולי 2024. ב-2025 עבדה במשרה מלאה, והמעסיק לא ידע על התואר.',
    p: { gender: 'f', degree: { endYear: 2024, studyYears: 3 }, taxableIncome: 110000, taxWithheld: 2000 },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (158)', '110,000 ₪'], ['מס שנוכה (042)', '2,000 ₪'], ['עוד הכנסות', 'אין']],
    expected: { points: ['resident', 'woman', 'degree'], money: 'refund', form: '135' },
  },
  {
    id: 'roni', name: 'רוני',
    story: 'בן 26. ב-2025 עבד בשתי עבודות במקביל, ובשתיהן מילא טופס 101 וקיבל את כל נקודות הזיכוי (בלי תיאום מס). שמע שכולם מקבלים החזר ורוצה להגיש.',
    p: { gender: 'm', taxableIncome: 150000, taxWithheld: 6000 },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (שני 106 יחד)', '150,000 ₪'], ['מס שנוכה (שני 106 יחד)', '6,000 ₪'], ['עוד הכנסות', 'אין']],
    expected: { points: ['resident'], money: 'owes', form: '135' },
  },
  {
    id: 'dor', name: 'דור',
    story: 'נולד ב-10.6.2008 (בן 17 בכל 2025). עבד בפיצרייה עם תלוש, ובנוסף נתן שיעורים פרטיים במתמטיקה ושילמו לו בביט, בלי תלוש ובלי קבלה.',
    p: { gender: 'm', birthDate: '2008-06-10', taxableIncome: 12000, taxWithheld: 0, extra: ['business'] },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (158)', '12,000 ₪'], ['מס שנוכה (042)', '0 ₪'], ['עוד הכנסות', 'שיעורים פרטיים בביט']],
    expected: { points: ['resident', 'teen'], money: 'none', form: '1301' },
  },
  {
    id: 'shaked', name: 'שקד',
    story: 'נולדה ב-2.9.2008 (בת 17 בכל 2025). עבדה בגלידרייה, ויש לה ערוץ יוטיוב קטן שמשלם לה מחו"ל כמה מאות שקלים בשנה.',
    p: { gender: 'f', birthDate: '2008-09-02', taxableIncome: 8000, taxWithheld: 0, extra: ['abroad'] },
    shown: [['שנת מס', '2025'], ['הכנסה חייבת (158)', '8,000 ₪'], ['מס שנוכה (042)', '0 ₪'], ['עוד הכנסות', 'יוטיוב (תשלום מחו"ל)']],
    expected: { points: ['resident', 'woman', 'teen'], money: 'none', form: '1301' },
  },
];

export const POINT_CHOICES = [
  ['resident', 'תושב/ת ישראל'],
  ['woman', 'אישה'],
  ['teen', 'נוער עובד 16–18'],
  ['soldier', 'חייל/ת משוחרר/ת'],
  ['degree', 'תואר ראשון'],
];
export const MONEY_CHOICES = [['refund', 'מגיע החזר'], ['none', 'אין החזר ואין חוב'], ['owes', 'יש חוב מס']];
export const FORM_CHOICES = [['135', 'טופס 135 (בקשה להחזר)'], ['1301', 'טופס 1301 (דוח שנתי)']];

const LABEL_TO_CODE = { 'תושב/ת ישראל': 'resident', 'אישה': 'woman', 'נער/ה עובד/ת בגיל 16–18': 'teen', 'חייל/ת משוחרר/ת': 'soldier', 'תואר ראשון': 'degree' };

// The engine's answer for one case, plus the numbers to show after "check".
export function solve(c) {
  const teen = c.p.birthDate ? teenPoint(c.p.birthDate, YEAR) : 'no';
  const r = estimateRefund({ ...c.p, year: YEAR, teen16to18: teen === 'yes' });
  const route = filingRoute({ year: YEAR, taxableIncome: c.p.taxableIncome, birthDate: c.p.birthDate, extra: c.p.extra });
  const points = r.creditPoints.parts.map(x => LABEL_TO_CODE[x.label]).filter(Boolean);
  const money = r.refund > 0 ? 'refund' : r.owes > 0 ? 'owes' : 'none';
  return { points, money, form: route.form, teen, r, route };
}

// Compare a student's answer to the engine. answer = { points: string[], money, form }
export function grade(c, answer) {
  const s = solve(c);
  const truth = new Set(s.points), picked = new Set(answer.points || []);
  const pointsOk = POINT_CHOICES.every(([k]) => truth.has(k) === picked.has(k));
  const moneyOk = answer.money === s.money;
  const formOk = answer.form === s.form;
  return { pointsOk, moneyOk, formOk, perfect: pointsOk && moneyOk && formOk, solution: s };
}

// Plain-language explanation shown after checking (and on the projector).
export function explain(c) {
  const { r, route, money } = solve(c);
  const n = x => Math.round(x).toLocaleString('he-IL');
  const lines = [];
  lines.push(`נקודות זיכוי: ${r.creditPoints.parts.map(x => `${x.label} (${x.points})`).join(', ')} = ${r.creditPoints.total} נקודות, ששוות ${n(r.creditValue)} ₪ בשנה.`);
  lines.push(`מס לפי המדרגות על ${n(r.income)} ₪: ${n(r.grossTax)} ₪. אחרי הנקודות: ${n(r.taxDue)} ₪ מס אמיתי לשנה.`);
  if (money === 'refund') lines.push(`נוכו ${n(r.withheld)} ₪, אז מגיע החזר של בערך ${n(r.refund)} ₪.`);
  else if (money === 'owes') lines.push(`נוכו רק ${n(r.withheld)} ₪, אז חסרים בערך ${n(r.owes)} ₪. זה קורה בדרך כלל כששני מעסיקים נותנים את אותן נקודות זיכוי (בלי תיאום מס). בקשה להחזר כאן תגלה חוב, לא החזר.`);
  else lines.push(`לא נוכה מס, ואין מס לשלם, אז אין החזר.`);
  if (route.form === '1301') lines.push('שימו לב: החישוב כאן רק על התלוש. ההכנסה הנוספת לא נספרה, ובדוח השנתי היא כן נכנסת.');
  if (route.form === '1301') lines.push(`טופס 135 לא מתאים: ${route.reasons[0]}`);
  else lines.push('אין הכנסות מחוץ לתלוש, אז מספיק טופס 135 (בקשה להחזר), חינם באתר רשות המסים.');
  return lines;
}
