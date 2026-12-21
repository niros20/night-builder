// בדיקות ל-Code.gs מול חיקוי קטן של SpreadsheetApp / ScriptApp (ריצה 13).
// החיקוי מכסה רק את מה ש-Code.gs קורא לו. הוא לא מוכיח שהקוד עובד בתוך Google,
// אבל הוא תופס שגיאות כתיב, עמודות שגויות וזרימה שבורה לפני התקנה אצל עסק אמיתי.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');

// "עכשיו" קבוע: יום חמישי 17.12.2026 10:00 (לא שבת)
const NOW = new Date(2026, 11, 17, 10, 0).getTime();
class FakeDate extends Date {
  constructor(...a) { if (a.length === 0) super(NOW); else super(...a); }
  static now() { return NOW; }
}

function makeRange(sheet, r, c, nr = 1, nc = 1) {
  return {
    getRow: () => r,
    getValues: () => {
      const out = [];
      for (let i = 0; i < nr; i++) {
        const row = [];
        for (let j = 0; j < nc; j++) row.push(sheet._get(r + i, c + j));
        out.push(row);
      }
      return out;
    },
    getValue: () => sheet._get(r, c),
    setValue: (v) => { sheet._set(r, c, v); },
    setValues: (vals) => {
      assert.strictEqual(vals.length, nr, 'setValues: מספר שורות לא תואם לטווח');
      vals.forEach((row, i) => {
        assert.strictEqual(row.length, nc, 'setValues: מספר עמודות לא תואם לטווח');
        row.forEach((v, j) => sheet._set(r + i, c + j, v));
      });
    },
    setDataValidation: (rule) => { sheet.validations.push({ r, c, nr, nc, rule }); },
    setNumberFormat: (f) => { sheet.formats.push({ r, c, nr, nc, f }); },
    setFontWeight: () => {}
  };
}

function makeSheet(name) {
  const sheet = {
    name, data: [], validations: [], formats: [], rtl: false, active: null,
    _get(r, c) { const row = this.data[r - 1]; return row && row[c - 1] !== undefined ? row[c - 1] : ''; },
    _set(r, c, v) { while (this.data.length < r) this.data.push([]); this.data[r - 1][c - 1] = v; },
    getName() { return name; },
    getLastRow() { return this.data.length; },
    getLastColumn() { return this.data.reduce((m, row) => Math.max(m, row.length), 0); },
    getMaxRows() { return 1000; },
    getRange(r, c, nr, nc) { return makeRange(this, r, c, nr, nc); },
    getDataRange() { return makeRange(this, 1, 1, Math.max(this.getLastRow(), 1), Math.max(this.getLastColumn(), 1)); },
    appendRow(row) { this.data.push(row.slice()); },
    clear() { this.data = []; },
    setRightToLeft(v) { this.rtl = v; },
    autoResizeColumns() {},
    getActiveRange() { return makeRange(this, this.active, 1); }
  };
  return sheet;
}

function load() {
  const sheets = [];
  const ss = {
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    insertSheet: (n, idx) => { const s = makeSheet(n); if (idx === 0) sheets.unshift(s); else sheets.push(s); return s; },
    getActiveSheet: () => ss._active,
    _active: null
  };
  const mails = [];
  const alerts = [];
  const answer = { value: 'YES' };
  const triggers = [];
  const chain = (obj) => new Proxy(obj, { get: (t, k) => (k in t ? t[k] : () => chain(t)) });
  const ctx = {
    Date: FakeDate, Math, String, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, Error, Infinity,
    SpreadsheetApp: {
      getActive: () => ss,
      getUi: () => ({
        alert: (...a) => { alerts.push(a.length > 1 ? a[1] : a[0]); return a.length > 2 ? answer.value : 'OK'; },
        ButtonSet: { YES_NO: 'YES_NO' }, Button: { YES: 'YES', NO: 'NO' },
        createMenu: () => chain({ addToUi: () => {} })
      }),
      newDataValidation: () => {
        const rule = { list: null };
        return { requireValueInList(l) { rule.list = l; return this; }, build: () => rule };
      }
    },
    MailApp: { sendEmail: (...a) => mails.push(a) },
    Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
    ScriptApp: {
      WeekDay: { FRIDAY: 'FRIDAY' },
      getProjectTriggers: () => triggers.slice(),
      deleteTrigger: (t) => { triggers.splice(triggers.indexOf(t), 1); },
      newTrigger: (fn) => {
        const t = { fn };
        const b = {
          timeBased: () => b, onWeekDay: (x) => { t.weekDay = x; return b; }, everyDays: (d) => { t.everyDays = d; return b; }, atHour: (h) => { t.hour = h; return b; },
          forSpreadsheet: () => b, onFormSubmit: () => { t.formSubmit = true; return b; },
          create: () => { triggers.push(t); return t; }
        };
        return b;
      }
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'leads.js'), 'utf8'), ctx, { filename: 'leads.js' });
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'Code.gs'), 'utf8'), ctx, { filename: 'Code.gs' });
  return { ctx, ss, mails, alerts, triggers, answer };
}

const d = (...a) => new FakeDate(...a);

test('setup: יוצר גיליונות, כותרות, ולידציה לסטטוס, טלפון כטקסט, ושלושה טריגרים בלבד', () => {
  const { ctx, ss, triggers } = load();
  ctx.setup();
  ctx.setup(); // פעמיים: לא מכפיל טריגרים ולא כותרות
  const leads = ss.getSheetByName('לידים');
  assert.ok(leads.rtl);
  assert.strictEqual(leads.getLastRow(), 1);
  assert.deepStrictEqual(leads.data[0], ctx.HEADERS);
  const v = leads.validations.at(-1);
  assert.strictEqual(v.c, ctx.HEADERS.indexOf('סטטוס') + 1);
  assert.strictEqual(v.nr, 999);
  assert.deepStrictEqual(Array.from(v.rule.list), ['חדש', 'נשלחה הצעה', 'נסגר', 'לא רלוונטי']);
  const f = leads.formats.at(-1);
  assert.strictEqual(f.c, ctx.HEADERS.indexOf('טלפון') + 1);
  assert.strictEqual(f.f, '@');
  assert.strictEqual(triggers.length, 3);
  assert.ok(triggers.some((t) => t.fn === 'sendWeeklyReport' && t.weekDay === 'FRIDAY'));
  assert.ok(triggers.some((t) => t.fn === 'refreshToday' && t.hour === 8 && t.everyDays === 1));
  assert.ok(triggers.some((t) => t.fn === 'onFormSubmitHandler' && t.formSubmit));
  const today = ss.getSheetByName('היום');
  assert.strictEqual(today.data[1][1], 'אין מה לעשות היום 👍');
});

test('טופס: תשובה נכנסת כשורה "חדש", ו"היום" מציע לענות עם קישור וואטסאפ', () => {
  const { ctx, ss } = load();
  ctx.setup();
  ctx.onFormSubmitHandler({ namedValues: { 'שם מלא': ['דנה לוי'], 'מספר טלפון': ['050-1234567'], 'במה אפשר לעזור?': ['שיפוץ מטבח'] } });
  const leads = ss.getSheetByName('לידים');
  assert.strictEqual(leads.getLastRow(), 2);
  const row = leads.data[1];
  assert.strictEqual(row[0], 'דנה לוי');
  assert.strictEqual(row[ctx.HEADERS.indexOf('סטטוס')], 'חדש');
  assert.strictEqual(row.length, ctx.HEADERS.length);
  const today = ss.getSheetByName('היום').data;
  assert.strictEqual(today[1][1], 'לענות לליד חדש');
  assert.match(today[1][5], /^=HYPERLINK\("https:\/\/wa\.me\/972501234567\?text=/);
});

test('טופס: עובד גם כשבעל העסק סידר את העמודות אחרת', () => {
  const { ctx, ss } = load();
  const leads = ss.insertSheet('לידים');
  leads.appendRow(['טלפון', 'שם', 'הערות', 'סטטוס', 'שירות', 'התקבל', 'מספר_מעקבים', 'מעקב_אחרון', 'נשלחה_הצעה']);
  ctx.onFormSubmitHandler({ namedValues: { 'שם': ['יוסי'], 'טלפון': ['052-7654321'], 'שירות': ['מזגן'] } });
  const row = leads.data[1];
  assert.strictEqual(row[0], '052-7654321');
  assert.strictEqual(row[1], 'יוסי');
  assert.strictEqual(row[3], 'חדש');
  assert.strictEqual(row[4], 'מזגן');
});

test('טלפון שהוקלד כמספר (Google מחק את האפס) עדיין עובד', () => {
  const { ctx, ss } = load();
  ctx.setup();
  const leads = ss.getSheetByName('לידים');
  leads.appendRow(['רון', 501234567, 'ריצוף', d(2026, 11, 17, 9, 30), 'חדש', '', '', 0, '', '']);
  ctx.refreshToday();
  const today = ss.getSheetByName('היום').data;
  assert.strictEqual(today[1][1], 'לענות לליד חדש');
  assert.match(today[1][5], /wa\.me\/972501234567/);
});

test('שורה ריקה באמצע לא מייצרת "טלפון לא תקין"', () => {
  const { ctx, ss } = load();
  ctx.setup();
  const leads = ss.getSheetByName('לידים');
  leads.appendRow(['', '', '', '', '', '', '', '', '', '']);
  leads.appendRow(['מיכל', '054-1111111', 'צביעה', d(2026, 11, 10), 'נשלחה הצעה', d(2026, 11, 13), '', 0, 8500, '']);
  ctx.refreshToday();
  const today = ss.getSheetByName('היום').data;
  const kinds = today.slice(1).map((r) => r[1]).filter(Boolean);
  assert.ok(!kinds.includes('לתקן'), 'שורה ריקה סומנה לתיקון');
  assert.ok(kinds.includes('מעקב על הצעה'));
  assert.ok(kinds.includes('מחכים לתשובה'));
  assert.ok(today.some((r) => r[2] === '8,500 ₪'));
});

test('"סמן: שלחתי מעקב" מעדכן מונה ותאריך לפי שם העמודה, ומעלים את המעקב מ"היום"', () => {
  const { ctx, ss, alerts } = load();
  ctx.setup();
  const leads = ss.getSheetByName('לידים');
  leads.appendRow(['מיכל', '054-1111111', 'צביעה', d(2026, 11, 10), 'נשלחה הצעה', d(2026, 11, 13), '', 0, 8500, '']);
  ss._active = ss.getSheetByName('היום');
  ctx.markFollowUpSent();
  assert.strictEqual(alerts.length, 1, 'צריך להתריע כשעומדים על גיליון אחר');
  ss._active = leads;
  leads.active = 2;
  ctx.markFollowUpSent();
  const row = leads.data[1];
  assert.strictEqual(row[ctx.HEADERS.indexOf('מספר_מעקבים')], 1);
  assert.strictEqual(row[ctx.HEADERS.indexOf('מעקב_אחרון')].getTime(), NOW);
  const today = ss.getSheetByName('היום').data;
  assert.ok(!today.slice(1).some((r) => r[1] === 'מעקב על הצעה'));
});

test('חסרה עמודה → שגיאה ברורה בעברית, לא כתיבה לעמודה הלא נכונה', () => {
  const { ctx, ss } = load();
  const leads = ss.insertSheet('לידים');
  leads.appendRow(['שם', 'טלפון', 'שירות', 'התקבל', 'סטטוס', 'נשלחה_הצעה']);
  leads.appendRow(['מיכל', '054-1111111', 'צביעה', d(2026, 11, 10), 'נשלחה הצעה', d(2026, 11, 13)]);
  ss._active = leads;
  leads.active = 2;
  assert.throws(() => ctx.markFollowUpSent(), /חסרה עמודה "מספר_מעקבים"/);
});

test('הגדרות: תבנית ומספר ימים שבעל העסק שינה עובדים, setup לא דורס אותם, וערך שגוי נותן אזהרה', () => {
  const { ctx, ss } = load();
  ctx.setup();
  const set = ss.getSheetByName('הגדרות');
  const row = (label) => set.data.find((r) => r[0] === label);
  row('הודעה לליד חדש')[1] = 'שלום {שם}, כאן אבי מהשיפוצים';
  row('מעקב אחרי כמה ימים')[1] = 'שלושה';
  ctx.setup();
  ss.getSheetByName('לידים').appendRow(['דנה לוי', '050-1234567', 'מטבח', d(2026, 11, 17, 9), 'חדש', '', '', 0, '', '']);
  ctx.refreshToday();
  const today = ss.getSheetByName('היום').data;
  assert.strictEqual(today[1][4], 'שלום דנה, כאן אבי מהשיפוצים');
  assert.ok(today.some((r) => r[0] === '⚠️' && /מעקב אחרי כמה ימים/.test(r[4])));
});

test('ייבוא: מוסיף לידים חדשים בלי לגעת בקיימים; פעם שנייה לא מכפיל; "לא" לא כותב כלום', () => {
  const { ctx, ss, alerts, answer } = load();
  ctx.setup();
  const leads = ss.getSheetByName('לידים');
  leads.appendRow(['דנה לוי', 501234567, 'מטבח', d(2026, 11, 16), 'נשלחה הצעה', d(2026, 11, 16), '', 1, 9000, 'שלי']);
  const before = JSON.stringify(leads.data[1]);
  ctx.importFromSheet();
  assert.match(alerts.at(-1), /צריך גיליון בשם "ייבוא"/);
  const imp = ss.insertSheet('ייבוא');
  imp.appendRow(['Phone', 'שם הלקוח', 'נושא', 'תאריך יצירה']);
  imp.appendRow(['+972-50-123-4567', 'דנה לוי', 'מטבח', '16/12/2026 08:00:12']);
  imp.appendRow(['052-7654321', '=IMPORTXML("http://x","//a")', 'גג', '15/12/2026 08:00:12']);
  answer.value = 'NO';
  ctx.importFromSheet();
  assert.strictEqual(leads.getLastRow(), 2);
  answer.value = 'YES';
  ctx.importFromSheet();
  assert.strictEqual(leads.getLastRow(), 3);
  assert.strictEqual(JSON.stringify(leads.data[1]), before);
  assert.match(alerts.at(-1), /נוספו 1 לידים\. 1 כבר היו/);
  ctx.importFromSheet();
  assert.strictEqual(leads.getLastRow(), 3);
  for (const s of ['לידים', 'היום']) for (const r of ss.getSheetByName(s).data) for (const c of r) {
    if (typeof c === 'string' && c.startsWith('=')) assert.match(c, /^=HYPERLINK\("https:\/\/wa\.me/);
  }
});

test('דוח שבועי: כבוי כברירת מחדל; כשמדליקים נשלח רק לבעל הגיליון', () => {
  const { ctx, ss, mails } = load();
  ctx.setup();
  ctx.sendWeeklyReport();
  assert.strictEqual(mails.length, 0);
  ss.getSheetByName('הגדרות').data.find((r) => /דוח שבועי/.test(r[0]))[1] = 'כן';
  ss.getSheetByName('לידים').appendRow(['מיכל', '054-1111111', 'צביעה', d(2026, 11, 10), 'נשלחה הצעה', d(2026, 11, 13), '', 0, 8500, '']);
  ctx.sendWeeklyReport();
  assert.strictEqual(mails.length, 1);
  assert.strictEqual(mails[0][0], 'owner@example.com');
  assert.match(mails[0][2], /8,500 ₪ מחכים/);
});
