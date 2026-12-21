// "תרגול ראיון בטקסט" (רעיון 12, לילה 2, הוכן מראש בריצה 15). בלי AI, בלי שרת, בלי שמירה.
// השאלות נכתבו על ידינו לפי נושאים שמופיעים בחוברת של משרד החינוך (zavre) כתרגול בכיתה.
// אלה לא שאלות מהראיון האמיתי, ואנחנו לא טוענים לדעת מה שואלים בו.

export const TOPICS = {
  self: 'היכרות ותכונות', interests: 'תחביבים', army: 'השירות', relations: 'חברים ומשפחה', coping: 'התמודדות',
};

export const QUESTIONS = [
  { id: 'self-1', topic: 'self', text: 'ספר/י על תכונה אחת שלך שעוזרת לך, ומתי היא עזרה.', follow: 'ומה קורה כשהיא דווקא מפריעה?' },
  { id: 'self-2', topic: 'self', text: 'במה היית רוצה להשתפר, ומה כבר ניסית?', follow: 'איך ידעת שיש התקדמות?' },
  { id: 'self-3', topic: 'self', text: 'איך חבר/ה טוב/ה היה/הייתה מתאר/ת אותך?', follow: 'עם מה לא היית מסכים/ה?' },
  { id: 'int-1', topic: 'interests', text: 'מה את/ה עושה בזמן הפנוי, ומה את/ה אוהב/ת בזה?', follow: 'מה למדת מזה על עצמך?' },
  { id: 'int-2', topic: 'interests', text: 'על מה התמדת לאורך זמן?', follow: 'היה רגע שרצית להפסיק? מה עשית?' },
  { id: 'army-1', topic: 'army', text: 'מה היית רוצה לעשות בצבא, ולמה?', follow: 'מה את/ה כבר יודע/ת על התפקיד הזה?' },
  { id: 'army-2', topic: 'army', text: 'מה בעיניך הופך שירות למשמעותי?', follow: 'זה חייב להיות בתפקיד מסוים?' },
  { id: 'army-3', topic: 'army', text: 'איך תגיב/י אם תשובץ/י לתפקיד שלא רצית?', follow: 'מה יעזור לך להסתגל?' },
  { id: 'rel-1', topic: 'relations', text: 'מה חשוב לך אצל חבר/ה קרוב/ה?', follow: 'ספר/י על פעם שעזרת לחבר/ה.' },
  { id: 'rel-2', topic: 'relations', text: 'עם מי במשפחה את/ה מתייעץ/ת, ועל מה?', follow: 'ומתי את/ה מחליט/ה לבד?' },
  { id: 'cop-1', topic: 'coping', text: 'ספר/י על ויכוח עם מורה, מדריך/ה או מנהל/ת. איך זה נגמר?', follow: 'מה היית עושה אחרת היום?' },
  { id: 'cop-2', topic: 'coping', text: 'ספר/י על משהו שלא הצליח לך. מה עשית אחר כך?', follow: 'ממי ביקשת עזרה, אם ביקשת?' },
];

// כל טיפ עם מקור (מפתח ב-steps.js). מה שאין לו מקור מסומן 'ours'.
export const TIPS = [
  { text: 'לענות בכנות. הראיון אמור לעזור להתאים לך תפקיד, ותשובה מוכנה מראש לא עוזרת לזה.', source: 'ours' },
  { text: 'לתת דוגמה קצרה מהחיים. המראיין/ת יכול/ה לבקש להרחיב, להסביר או לתת דוגמה.', source: 'zavre' },
  { text: 'לענות על מה ששאלו, בלי לגלוש רחוק. לכבות את הטלפון לפני שנכנסים.', source: 'mako2020' },
  { text: 'חולים או מרגישים לא טוב באותו יום? לברר מראש מול לשכת הגיוס אם אפשר לדחות.', source: 'mako2020' },
];

// n שאלות מנושאים שונים ככל האפשר. rand מוזרק לבדיקות.
export function pickSession(n = 4, rand = Math.random) {
  const shuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const byTopic = shuffle(Object.keys(TOPICS)).map(t => shuffle(QUESTIONS.filter(q => q.topic === t)));
  const out = [];
  const want = Math.max(1, Math.min(QUESTIONS.length, Math.floor(n) || 1));
  while (out.length < want) for (const list of byTopic) if (list.length && out.length < want) out.push(list.shift());
  return out;
}

// הערות על צורת התשובה בלבד (אורך, האם יש דוגמה). לא ציון, ולא שיפוט של התוכן.
const EXAMPLE = /(למשל|לדוגמה|לדוגמא|פעם אחת|כש(היי|ה)?תי|היה מקרה|לפני שנה|בשנה שעברה|בכיתה)/;
export function shapeNotes(answer) {
  const t = String(answer || '').trim();
  const words = t ? t.split(/\s+/).length : 0;
  if (!words) return { words, notes: ['עוד לא כתבת תשובה. גם שני משפטים מספיקים כדי להתחיל.'] };
  const notes = [];
  if (words < 15) notes.push('קצר. בראיון כנראה יבקשו ממך להרחיב. מה קרה בפועל?');
  if (words > 150) notes.push('ארוך. נסה/י להגיד את העיקר בשניים-שלושה משפטים.');
  if (words >= 15 && !EXAMPLE.test(t)) notes.push('לא זיהינו דוגמה (אולי יש ופספסנו). אפשר להוסיף מקרה אחד קצר.');
  if (!notes.length) notes.push('יש אורך סביר ודוגמה. עכשיו להגיד את זה בקול, בלי לקרוא.');
  return { words, notes };
}
