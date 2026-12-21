// ייבוא מקובץ זר והגדרות (ריצה 15)
const test = require('node:test');
const assert = require('node:assert');
const L = require('../leads.js');
const NOW = new Date(2026, 11, 17, 10, 0);

test('תאריכים: שניות, שנה בשתי ספרות, ובלי סדר אמריקאי', () => {
  const day = (s) => { const x = L.toDate(s); return x && [x.getFullYear(), x.getMonth() + 1, x.getDate()].join('-'); };
  assert.strictEqual(day('5/12/2026 10:00:30'), '2026-12-5');
  assert.strictEqual(day('5/12/26'), '2026-12-5');
  assert.strictEqual(day('05-12-2026'), '2026-12-5');
  assert.strictEqual(day('2026-12-05'), '2026-12-5');
  assert.strictEqual(day('2026-12-05 09:00'), '2026-12-5');
  assert.strictEqual(day('12/25/2026'), null);
  assert.strictEqual(day('31/2/2026'), null);
});

test('CSV: נקודה-פסיק, טאב, ופסיק בתוך מרכאות', () => {
  assert.deepStrictEqual(L.parseCsv('שם;טלפון\nדנה;050')[0], { _row: 2, 'שם': 'דנה', 'טלפון': '050' });
  assert.strictEqual(L.parseCsv('שם\tטלפון\nדנה\t050')[0]['טלפון'], '050');
  assert.strictEqual(L.parseCsv('שם,"א;ב;ג",טלפון\nדנה,"x, y",050')[0]['א;ב;ג'], 'x, y');
});

test('ניחוש עמודות: עברית, אנגלית, רווחים; עמודה אחת לא משמשת פעמיים', () => {
  assert.deepStrictEqual(L.guessColumns(['Full Name ', 'Phone', 'Created At', 'משהו אחר']), { 'שם': 'Full Name ', 'טלפון': 'Phone', 'התקבל': 'Created At' });
  assert.deepStrictEqual(L.guessColumns(['foo']), {});
  for (const f of ['שם', 'טלפון', 'שירות', 'התקבל', 'סטטוס', 'נשלחה_הצעה', 'סכום_הצעה']) assert.strictEqual(L.guessColumns([f])[f], f);
});

test('סטטוס: התאמה מדויקת בלבד', () => {
  assert.strictEqual(L.mapStatus('Won'), 'נסגר');
  assert.strictEqual(L.mapStatus(''), 'חדש');
  assert.strictEqual(L.mapStatus('לא נסגר'), null);
});

test('ייבוא: כפולים, ישנים, סטטוס לא מוכר, תאריך שבור, וטלפון שגוי — הכול נספר ושום דבר לא נעלם בשקט', () => {
  const rows = L.parseCsv(['name,phone,service,date,status',
    'א,0501111111,גג,16/12/2026,new',
    'א,050-111-1111,גג,16/12/2026,new',
    'א,0501111111,מטבח,16/12/2026,new',
    'ב,0502222222,גג,1/1/2026,new',
    'ג,0503333333,גג,1/1/2026,won',
    'ד,0504444444,גג,16/12/2026,בטיפול',
    'ה,0505555555,גג,12/25/2026,new',
    'ו,123,גג,16/12/2026,new',
    ',,,,x'].join('\n'));
  const rep = L.importLeads(rows, L.guessColumns(['name', 'phone', 'service', 'date', 'status']), [], NOW);
  assert.strictEqual(rep.added.length, 6);
  assert.strictEqual(rep.duplicates, 1);
  assert.strictEqual(rep.tooOld, 1);
  assert.strictEqual(rep.empty, 1);
  assert.strictEqual(rep.badDates, 1);
  assert.strictEqual(rep.badPhones, 1);
  assert.deepStrictEqual(rep.unknownStatus, ['בטיפול']);
  assert.strictEqual(rep.added.length + rep.duplicates + rep.tooOld + rep.empty, rows.length);
  assert.match(rep.added.find((r) => r['שם'] === 'ד')['הערות'], /בטיפול/);
  assert.match(rep.added.find((r) => r['שם'] === 'ה')['הערות'], /12\/25\/2026/);
  assert.match(L.importSummary(rep), /נוספו 6 לידים/);
  assert.throws(() => L.importLeads(rows, { 'שם': 'name' }, [], NOW), /טלפון/);
});

test('הגדרות: ברירות מחדל, גבולות, כן/לא, ומציין לא מוכר בתבנית', () => {
  assert.deepStrictEqual(L.parseSettings([]).settings, L.DEFAULT_SETTINGS);
  const r = L.parseSettings([['מעקב אחרי כמה ימים', 5], ['כמה מעקבים לכל היותר', 99], ['לא להציג פעולות בשבת', 'לא'], ['הודעה לליד חדש', 'היי {שם} {מחיר}'], ['הודעת מעקב על הצעה', '']]);
  assert.strictEqual(r.settings.followUpAfterDays, 5);
  assert.strictEqual(r.settings.maxFollowUps, 2);
  assert.strictEqual(r.settings.skipShabbat, false);
  assert.strictEqual(r.settings.followUpTemplate, L.DEFAULT_SETTINGS.followUpTemplate);
  assert.strictEqual(r.warnings.length, 2);
  assert.ok(r.warnings[1].includes('{מחיר}'));
});

test('safeCell: רק טקסט שמתחיל בסימן נוסחה מקבל גרש', () => {
  assert.strictEqual(L.safeCell('=1+1'), "'=1+1");
  assert.strictEqual(L.safeCell('דנה'), 'דנה');
  assert.strictEqual(L.safeCell(-5), -5);
});

test('דוח שבועי: גבול של 7 ימים, תאריך עתידי לא נספר, והמעקב הכי ישן', () => {
  const q = (name, sent) => ({ 'שם': name, 'טלפון': '0501111111', 'שירות': 'גג', 'סטטוס': 'נשלחה הצעה', 'נשלחה_הצעה': sent, 'סכום_הצעה': 1000 });
  const n = (got) => ({ 'שם': 'x', 'טלפון': '0501111111', 'סטטוס': 'חדש', 'התקבל': got });
  const r = L.weeklyReport([n('11/12/2026'), n('10/12/2026'), n('18/12/2026'), q('א', '12/12/2026'), q('ב', '1/12/2026')], NOW);
  assert.strictEqual(r.newLeads, 1);
  assert.strictEqual(r.quotesSent, 1);
  assert.strictEqual(r.unanswered, 3);
  assert.deepStrictEqual(r.oldest, { name: 'ב', days: 16 });
  assert.match(L.weeklyText(r), /2,000 ₪/);
  assert.match(L.weeklyText(L.weeklyReport([], NOW)), /מטופל/);
});
