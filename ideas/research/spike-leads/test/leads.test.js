const test = require('node:test');
const assert = require('node:assert');
const L = require('../leads.js');

const HEAD = 'שם,טלפון,שירות,התקבל,סטטוס,נשלחה_הצעה,מעקב_אחרון,מספר_מעקבים';

test('normalizePhone: נייד, קווי, קידומות ושגויים', () => {
  assert.strictEqual(L.normalizePhone('050-123-4567'), '972501234567');
  assert.strictEqual(L.normalizePhone('+972 50 123 4567'), '972501234567');
  assert.strictEqual(L.normalizePhone('+972-050-1234567'), '972501234567');
  assert.strictEqual(L.normalizePhone('00972501234567'), '972501234567');
  assert.strictEqual(L.normalizePhone('03-6123456'), '97236123456');
  assert.strictEqual(L.normalizePhone('077-1234567'), '972771234567');
  assert.strictEqual(L.normalizePhone('12345'), null);
  assert.strictEqual(L.normalizePhone('050-12345'), null);
  assert.strictEqual(L.normalizePhone(''), null);
  assert.strictEqual(L.normalizePhone(null), null);
  // ריצה 13: Google Sheets מוחק אפס מוביל כשמקלידים טלפון כמספר
  assert.strictEqual(L.normalizePhone(501234567), '972501234567');
  assert.strictEqual(L.normalizePhone(36123456), '97236123456');
  assert.strictEqual(L.normalizePhone(123456789), null);
});

test('fillTemplate: שדות, שדה חסר, רווחים', () => {
  assert.strictEqual(L.fillTemplate('היי {שם}, לגבי {שירות}!', { 'שם': 'דנה', 'שירות': 'מטבח' }),
    'היי דנה, לגבי מטבח!');
  assert.strictEqual(L.fillTemplate('היי {שם}, תודה!', {}), 'היי, תודה!');
});

test('waLink: מקודד עברית ומחזיר null למספר שגוי', () => {
  const link = L.waLink('0501234567', 'שלום דנה');
  assert.ok(link.startsWith('https://wa.me/972501234567?text='));
  assert.strictEqual(decodeURIComponent(link.split('text=')[1]), 'שלום דנה');
  assert.strictEqual(L.waLink('abc', 'x'), null);
});

test('toDate: פורמט ישראלי עם ובלי שעה', () => {
  const d = L.toDate('17/12/2026 09:30');
  assert.strictEqual(d.getDate(), 17); assert.strictEqual(d.getMonth(), 11); assert.strictEqual(d.getHours(), 9);
  assert.strictEqual(L.toDate('5.1.2027').getMonth(), 0);
  assert.strictEqual(L.toDate(''), null);
  assert.strictEqual(L.toDate('לא תאריך'), null);
});

test('ליד חדש: דחוף אחרי שעתיים, רגיל לפני', () => {
  const now = new Date(2026, 11, 17, 12, 0); // יום חמישי
  const rows = [
    { 'שם': 'דנה לוי', 'טלפון': '0501234567', 'שירות': 'מטבח', 'התקבל': '17/12/2026 11:00', 'סטטוס': 'חדש' },
    { 'שם': 'יוסי', 'טלפון': '0521234567', 'שירות': 'אמבטיה', 'התקבל': '17/12/2026 08:00', 'סטטוס': 'חדש' }
  ];
  const a = L.computeActions(rows, now);
  assert.strictEqual(a.length, 2);
  assert.strictEqual(a[0].name, 'יוסי'); assert.strictEqual(a[0].priority, 0); assert.strictEqual(a[0].hoursWaiting, 4);
  assert.strictEqual(a[1].priority, 1);
  assert.match(a[1].text, /^היי דנה,/); // שם פרטי בלבד
});

test('מעקב: רק אחרי 3 ימים, ומעקב אחרון גובר על תאריך ההצעה', () => {
  const now = new Date(2026, 11, 17, 10, 0);
  const rows = [
    { 'שם': 'א', 'טלפון': '0501111111', 'שירות': 'x', 'סטטוס': 'נשלחה הצעה', 'נשלחה_הצעה': '15/12/2026' },
    { 'שם': 'ב', 'טלפון': '0502222222', 'שירות': 'x', 'סטטוס': 'נשלחה הצעה', 'נשלחה_הצעה': '14/12/2026' },
    { 'שם': 'ג', 'טלפון': '0503333333', 'שירות': 'x', 'סטטוס': 'נשלחה הצעה', 'נשלחה_הצעה': '1/12/2026', 'מעקב_אחרון': '16/12/2026', 'מספר_מעקבים': '1' }
  ];
  const a = L.computeActions(rows, now);
  assert.deepStrictEqual(a.map(x => x.name), ['ב']);
  assert.strictEqual(a[0].kind, 'followup'); assert.strictEqual(a[0].followUpNumber, 1); assert.strictEqual(a[0].daysSince, 3);
});

test('אחרי 2 מעקבים מציעים לסגור, בלי קישור', () => {
  const a = L.computeActions([{ 'שם': 'א', 'טלפון': '0501111111', 'סטטוס': 'נשלחה הצעה',
    'נשלחה_הצעה': '1/12/2026', 'מעקב_אחרון': '10/12/2026', 'מספר_מעקבים': '2' }], new Date(2026, 11, 17));
  assert.strictEqual(a[0].kind, 'close'); assert.strictEqual(a[0].link, null);
});

test('נסגר / לא רלוונטי: אין פעולה; טלפון שגוי: תיקון', () => {
  const a = L.computeActions([
    { 'שם': 'א', 'טלפון': '0501111111', 'סטטוס': 'נסגר' },
    { 'שם': 'ב', 'טלפון': '0501111111', 'סטטוס': 'לא רלוונטי' },
    { 'שם': 'ג', 'טלפון': '123', 'סטטוס': 'חדש' }
  ], new Date(2026, 11, 17));
  assert.strictEqual(a.length, 1); assert.strictEqual(a[0].kind, 'fix');
});

test('הצעה בלי תאריך → תיקון', () => {
  const a = L.computeActions([{ 'שם': 'א', 'טלפון': '0501111111', 'סטטוס': 'נשלחה הצעה' }], new Date(2026, 11, 17));
  assert.strictEqual(a[0].kind, 'fix');
});

test('שבת: אין פעולות (אפשר לכבות)', () => {
  const sat = new Date(2026, 11, 19, 10, 0);
  const rows = [{ 'שם': 'א', 'טלפון': '0501111111', 'סטטוס': 'חדש' }];
  assert.strictEqual(L.computeActions(rows, sat).length, 0);
  assert.strictEqual(L.computeActions(rows, sat, { skipShabbat: false }).length, 1);
});

test('parseCsv: מרכאות, פסיק בתוך שדה, BOM, שורות ריקות, מספר שורה', () => {
  const csv = '\uFEFF' + HEAD + '\r\n"כהן, משה",050-1234567,"מטבח ""כפרי""",17/12/2026 08:00,חדש,,,\r\n\r\n';
  const rows = L.parseCsv(csv);
  assert.strictEqual(rows.length, 1);
  assert.strictEqual(rows[0]['שם'], 'כהן, משה');
  assert.strictEqual(rows[0]['שירות'], 'מטבח "כפרי"');
  assert.strictEqual(rows[0]._row, 2);
});

test('קובץ הדוגמה: יוצאות הפעולות הצפויות', () => {
  const fs = require('node:fs');
  const rows = L.parseCsv(fs.readFileSync(__dirname + '/../sample-leads.csv', 'utf8'));
  const a = L.computeActions(rows, new Date(2026, 11, 17, 12, 0));
  const kinds = a.map(x => x.kind);
  assert.ok(kinds.includes('reply') && kinds.includes('followup') && kinds.includes('close') && kinds.includes('fix'));
  assert.strictEqual(a[0].priority, 0);
});

test('parseAmount: פסיקים, ₪, ש"ח, טקסט לא חוקי', () => {
  assert.strictEqual(L.parseAmount('12,500 ₪'), 12500);
  assert.strictEqual(L.parseAmount('3000 ש"ח'), 3000);
  assert.strictEqual(L.parseAmount(4200), 4200);
  assert.strictEqual(L.parseAmount('בערך 5000'), null);
  assert.strictEqual(L.parseAmount(''), null);
  assert.strictEqual(L.parseAmount(-5), null);
});

test('summarizeMoney: פתוח/נסגר/אבד, אחוז סגירה, שורות בלי סכום', () => {
  const S = L.STATUS;
  const m = L.summarizeMoney([
    { 'סטטוס': S.QUOTED, 'סכום_הצעה': '1,000' },
    { 'סטטוס': S.QUOTED, 'סכום_הצעה': '2000' },
    { 'סטטוס': S.WON, 'סכום_הצעה': '3000' },
    { 'סטטוס': S.LOST, 'סכום_הצעה': '500' },
    { 'סטטוס': S.LOST },
    { 'סטטוס': S.NEW, 'סכום_הצעה': '999' }
  ], 1);
  assert.strictEqual(m.open, 3000); assert.strictEqual(m.openCount, 2);
  assert.strictEqual(m.won, 3000); assert.strictEqual(m.lost, 500);
  assert.strictEqual(m.noAmount, 1);
  assert.strictEqual(m.closeRate, 50);
  assert.strictEqual(L.summarizeMoney([]).closeRate, null);
  assert.strictEqual(L.formatShekel(44700), '44,700 ₪');
});

test('קובץ הדוגמה: סכום ההצעות הפתוחות', () => {
  const fs = require('node:fs');
  const rows = L.parseCsv(fs.readFileSync(__dirname + '/../sample-leads.csv', 'utf8'));
  const m = L.summarizeMoney(rows);
  assert.strictEqual(m.open, 44700);
  assert.strictEqual(m.openCount, 3);
  assert.strictEqual(m.won, 6000);
  assert.strictEqual(m.closeRate, null); // רק החלטה אחת: לא מציגים 100%
});
