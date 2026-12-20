// "מה עליי לעשות החודש?" (רעיון 12, לילה 1, הוכן מראש בריצה 14).
// לוקח כיתה וחודש ומחזיר רק את מה שרלוונטי עכשיו, עם רמת ביטחון לכל פריט:
// 'official' = מקור רשמי, 'unofficial' = מקור לא רשמי עדכני, 'old' = מקור ישן (3+ שנים).
// שום עובדה חדשה לא נוספה כאן: הכול מתוך steps.js והמקורות שלו.

import { SOURCES, isStale } from './steps.js';

// החודשים בשנת הלימודים: ספטמבר (9) עד יוני (6). יולי-אוגוסט = הקיץ שאחרי הכיתה.
// grade: 10 | 11 | 12. month: 1-12.
const SUMMER = [7, 8];

// כל כלל: לאילו כיתות, באילו חודשים (null = כל השנה), מה לעשות, ומאיזה מקור.
export const RULES = [
  { id: 'g10-nothing', grades: [10], months: null, step: null, sources: ['makor2025'],
    text: 'עוד אין משימה רשמית. בשנה הבאה (י"א) מגיע זימון לצו ראשון, ומאוגוסט 2026 גם המיון הראשוני ללא-לוחמים עבר לי"א. זה הזמן להתחיל לחשוב מה מעניין אותך.' },
  { id: 'g10-summer', grades: [10], months: SUMMER, step: 'before-tzav', sources: ['mitgaisim'],
    text: 'לקראת י"א: להכיר את אתר/אפליקציית "מתגייסים". שם יופיעו הזימון, השאלונים ותרגול הדפ"ר.' },
  { id: 'g11-before', grades: [11], months: null, step: 'before-tzav', sources: ['zavre', 'mitgaisim'],
    text: 'אם הגיע זימון לצו ראשון: למלא באתר "מתגייסים" את שאלון הצו ואת השאלון הרפואי (חובה), ולהעלות מסמכי אבחון אם יש.' },
  { id: 'g11-tzav', grades: [11], months: null, step: 'tzav', sources: ['zavre', 'consolidation'],
    text: 'לפני צו ראשון: לתרגל דפ"ר בתרגול החינמי באתר המתגייסים. יש **ניסיון אחד בלבד**, והוא 50% מהקב"א.' },
  { id: 'g11-maha', grades: [11], months: null, step: 'maha', sources: ['mahaDeck'],
    text: 'אחרי הצו: יום המא"ה מהבית. כשמגיע SMS (יומיים לפני) **לאשר הגעה**, אחרת אין מבחן. מי שלא מגיע לא ממלא שאלון העדפות.' },
  { id: 'prefs-open', grades: [11], months: SUMMER, step: 'preferences', sources: ['xpert2026'],
    text: 'שאלון ההעדפות נפתח בדרך כלל באוגוסט, במעבר לי"ב. לברר עכשיו על התפקידים שמעניינים אותך, ממי ששירת בהם.' },
  { id: 'prefs-close', grades: [12], months: [9, 10], step: 'preferences', sources: ['xpert2026'],
    text: 'שאלון ההעדפות לעורף ולבנות נסגר בערך בתחילת אוקטובר. אם עוד לא מילאת, עכשיו.' },
  { id: 'mechina-reg', grades: [12], months: [9, 10, 11, 12, 1, 2, 3], step: 'mechina', sources: ['kolzchutMechina'],
    text: 'מכינה או שנת שירות (לא חובה): ההרשמה פתוחה בין ספטמבר למרץ, ואפשר להגיש לכמה מכינות.' },
  { id: 'mechina-decide', grades: [12], months: [12, 1], step: 'mechina', sources: ['kolzchutMechina'],
    text: 'אם שוקלים מכינה: להחליט עד סוף ינואר לאילו נרשמים, כי לכל מכינה יש מיון משלה.' },
  { id: 'mechina-deferral', grades: [12], months: [2, 3], step: 'mechina', sources: ['kolzchutMechina', 'mako2017'],
    text: 'מי שנרשם למכינה: טופס דחיית השירות מגיע לרוב בסוף פברואר. המקורות לא מסכימים על המועד האחרון (ראה הטבלה).' },
  { id: 'selections-a', grades: [12], months: [1, 2, 3], step: 'selections', sources: ['mako2017'],
    text: 'חלון מיונים וגיבושים (לפי מקור מ-2017, לבדוק באתר "מתגייסים").' },
  { id: 'selections-b', grades: [12], months: SUMMER, step: 'selections', sources: ['mako2017'],
    text: 'חלון מיונים שני (לפי מקור מ-2017, לבדוק באתר "מתגייסים").' },
  { id: 'g12-placement', grades: [12], months: null, step: 'placement', sources: ['makor2025'],
    text: 'ללא-לוחמים: מאוגוסט 2026 השיבוץ רץ במקביל למיונים בי"ב. אחרי שיבוץ בדרך כלל אין עוד מיונים.' },
];

export function confidenceOf(sourceKeys, nowYear) {
  const srcs = sourceKeys.map(k => ({ k, s: SOURCES[k] })).filter(x => x.s);
  if (srcs.some(x => x.s.official && !isStale(x.k, nowYear))) return 'official';
  if (srcs.some(x => !isStale(x.k, nowYear))) return 'unofficial';
  return 'old';
}

export const CONFIDENCE_LABEL = {
  official: 'מקור רשמי',
  unofficial: 'מקור לא רשמי, לבדוק',
  old: 'מקור ישן, לבדוק',
};

// isoDate: 'YYYY-MM-DD'. Returns the items for this grade and month,
// official first, and what is coming in the next 2 months.
export function whatNow(grade, isoDate) {
  const g = Number(grade);
  if (![10, 11, 12].includes(g)) throw new Error('כיתה לא נתמכת: ' + grade);
  const y = Number(isoDate.slice(0, 4)), m = Number(isoDate.slice(5, 7));
  const order = { official: 0, unofficial: 1, old: 2 };
  const pick = month => RULES
    .filter(r => r.grades.includes(g) && (r.months === null || r.months.includes(month)))
    .map(r => ({ id: r.id, step: r.step, text: r.text, sources: r.sources, confidence: confidenceOf(r.sources, y) }))
    .sort((a, b) => order[a.confidence] - order[b.confidence]);
  const now = pick(m);
  const seen = new Set(now.map(x => x.id));
  const soon = [];
  for (const add of [1, 2]) {
    const mm = ((m - 1 + add) % 12) + 1;
    if (mm === 9 && m !== 9) break; // שנת לימודים חדשה = כיתה אחרת
    for (const x of pick(mm)) if (!seen.has(x.id)) { seen.add(x.id); soon.push({ ...x, month: mm }); }
  }
  return { grade: g, month: m, now, soon };
}

// Which grade is the user in, from the year they finish 12th grade.
export function gradeFromGradYear(gradYear, isoDate) {
  const y = Number(isoDate.slice(0, 4)), m = Number(isoDate.slice(5, 7));
  const schoolYearEnd = m >= 9 ? y + 1 : y; // שנת הלימודים מסתיימת ביוני
  return 12 - (Number(gradYear) - schoolYearEnd);
}
