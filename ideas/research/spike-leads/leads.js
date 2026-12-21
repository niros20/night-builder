/*
 * "לא מפספסים ליד": לוגיקה טהורה, בלי תלות ב-Google.
 * אותו קובץ רץ ב-Node (בדיקות), בדפדפן (index.html) וב-Google Apps Script (Code.gs).
 * אין כאן שליחת הודעות: רק קישור wa.me עם טקסט מוכן. בעל העסק לוחץ ושולח בעצמו.
 */

var STATUS = {
  NEW: 'חדש',
  QUOTED: 'נשלחה הצעה',
  WON: 'נסגר',
  LOST: 'לא רלוונטי'
};

var DEFAULT_SETTINGS = {
  followUpAfterDays: 3,      // כמה ימים אחרי הצעה/מעקב קודם לשלוח מעקב
  maxFollowUps: 2,           // אחרי כמה מעקבים מציעים לסגור כ"לא רלוונטי"
  newLeadAlertHours: 2,      // ליד חדש שלא נענה אחרי X שעות = דחוף
  skipShabbat: true,         // לא מציעים פעולות בשבת
  weeklyEmail: false,        // דוח שבועי במייל לבעל העסק עצמו; כבוי עד שהוא מדליק
  replyTemplate: 'היי {שם}, תודה שפנית אלינו לגבי {שירות}! אפשר לדבר היום?',
  followUpTemplate: 'היי {שם}, רציתי לבדוק אם ראית את ההצעה ששלחנו לגבי {שירות}. יש שאלות?'
};

/** מספר טלפון ישראלי → פורמט בין-לאומי בלי + (972...). לא תקין → null. */
function normalizePhone(raw) {
  if (raw === null || raw === undefined) return null;
  var digits = String(raw).replace(/[^\d+]/g, '');
  if (digits.indexOf('+') === 0) digits = digits.slice(1);
  if (digits.indexOf('00972') === 0) digits = digits.slice(2);
  if (digits.indexOf('972') === 0) {
    digits = digits.slice(3);
    if (digits.indexOf('0') === 0) digits = digits.slice(1); // +972-050...
  } else if (digits.indexOf('0') === 0) {
    digits = digits.slice(1);
  } else if (!/^[2-9]\d{7,8}$/.test(digits)) {
    // Google Sheets הופך "0501234567" שהוקלד למספר 501234567 (בלי האפס). מקבלים 8–9 ספרות בלי אפס.
    return null;
  }
  // נייד: 5X + 7 ספרות (9 ספרות). קווי: 2/3/4/8/9 + 7 ספרות (8), או 7X + 7 ספרות (9).
  if (/^5\d{8}$/.test(digits) || /^7\d{8}$/.test(digits) || /^[23489]\d{7}$/.test(digits)) {
    return '972' + digits;
  }
  return null;
}

/** ממלא {שם}, {שירות} וכו'. שדה חסר → מוחק את הסוגריים בעדינות. */
function fillTemplate(template, fields) {
  return String(template).replace(/\{([^}]+)\}/g, function (_, key) {
    var v = fields && fields[key.trim()];
    return v === undefined || v === null || v === '' ? '' : String(v).trim();
  }).replace(/ {2,}/g, ' ').replace(/ ([,!?.])/g, '$1');
}

function waLink(phone, text) {
  var p = normalizePhone(phone);
  if (!p) return null;
  return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text);
}

function toDate(v) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  var s = String(v).trim();
  // תאריך ישראלי: 17/12/2026 או 17.12.2026 (אפשר עם שעה)
  var m = s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})(?:,?[ T]+(\d{1,2}):(\d{2})(?::\d{2})?)?$/);
  if (m) {
    var y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    var il = new Date(y, +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
    return il.getMonth() === +m[2] - 1 && il.getDate() === +m[1] ? il : null; // 31/2 או 12/25 → לא תקין
  }
  if (/^\d{1,2}[.\/-]\d{1,2}[.\/-]/.test(s)) return null; // לא לנחש: JavaScript היה קורא את זה בסדר אמריקאי
  var isoDay = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoDay) return new Date(+isoDay[1], +isoDay[2] - 1, +isoDay[3]); // תאריך בלי שעה = לפי שעון מקומי
  var d = new Date(s);
  return isNaN(d.getTime()) ? null : d;
}

function daysBetween(a, b) {
  var da = new Date(a.getFullYear(), a.getMonth(), a.getDate());
  var db = new Date(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((db - da) / 86400000);
}

/**
 * מקבל שורות (אובייקטים עם השדות: שם, טלפון, שירות, התקבל, סטטוס, נשלחה_הצעה, מעקב_אחרון, מספר_מעקבים)
 * ומחזיר רשימת פעולות להיום, מהדחוף לפחות דחוף.
 */
function computeActions(rows, now, settings) {
  var s = {};
  var k;
  for (k in DEFAULT_SETTINGS) s[k] = DEFAULT_SETTINGS[k];
  for (k in (settings || {})) s[k] = settings[k];
  now = toDate(now) || new Date();

  if (s.skipShabbat && now.getDay() === 6) return [];

  var actions = [];
  (rows || []).forEach(function (row, i) {
    var status = String(row['סטטוס'] || STATUS.NEW).trim();
    var fields = { 'שם': firstName(row['שם']), 'שירות': row['שירות'] };
    var rowNum = row._row || i + 2; // שורה 1 = כותרות

    if (status === STATUS.WON || status === STATUS.LOST) return;
    // שורה ריקה (מחקו תוכן ונשארה שורה): לא פעולה, לא "טלפון שגוי"
    if (!String(row['שם'] || '').trim() && !String(row['טלפון'] || '').trim() && !String(row['שירות'] || '').trim()) return;

    if (!normalizePhone(row['טלפון'])) {
      actions.push({ kind: 'fix', priority: 3, row: rowNum, name: row['שם'] || '',
        text: 'מספר טלפון לא תקין: ' + (row['טלפון'] || '(ריק)'), link: null });
      return;
    }

    if (status === STATUS.NEW) {
      var got = toDate(row['התקבל']);
      var hours = got ? (now - got) / 3600000 : Infinity;
      var msg = fillTemplate(s.replyTemplate, fields);
      actions.push({ kind: 'reply', priority: hours >= s.newLeadAlertHours ? 0 : 1, row: rowNum,
        name: row['שם'] || '', hoursWaiting: isFinite(hours) ? Math.floor(hours) : null,
        text: msg, link: waLink(row['טלפון'], msg) });
      return;
    }

    if (status === STATUS.QUOTED) {
      var count = parseInt(row['מספר_מעקבים'], 10) || 0;
      var last = toDate(row['מעקב_אחרון']) || toDate(row['נשלחה_הצעה']);
      if (!last) {
        actions.push({ kind: 'fix', priority: 3, row: rowNum, name: row['שם'] || '',
          text: 'חסר תאריך שליחת הצעה', link: null });
        return;
      }
      var days = daysBetween(last, now);
      if (days < s.followUpAfterDays) return;
      if (count >= s.maxFollowUps) {
        actions.push({ kind: 'close', priority: 2, row: rowNum, name: row['שם'] || '',
          text: 'כבר ' + count + ' מעקבים בלי תשובה. לסמן "' + STATUS.LOST + '"?', link: null });
        return;
      }
      var fmsg = fillTemplate(s.followUpTemplate, fields);
      actions.push({ kind: 'followup', priority: 1, row: rowNum, name: row['שם'] || '',
        daysSince: days, followUpNumber: count + 1, text: fmsg, link: waLink(row['טלפון'], fmsg) });
    }
  });

  actions.sort(function (a, b) { return a.priority - b.priority || a.row - b.row; });
  return actions;
}

/** מספר כסף מטקסט: "12,500 ₪" / "12500" / "₪ 3.5K"? (רק מספרים רגילים) → מספר, אחרת null. */
function parseAmount(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) && v >= 0 ? v : null;
  var t = String(v).replace(/[₪\s,]/g, '').replace(/ש"?ח/g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  return parseFloat(t);
}

/**
 * סיכום כסף (ריצה 11): כמה שווות ההצעות שמחכות לתשובה, כמה נסגר וכמה אבד.
 * העמודה "סכום_הצעה" אופציונלית; שורה בלי סכום נספרת ב-"בלי_סכום".
 * המטרה: להראות לבעל העסק "כמה כסף מחכה לטלפון אחד", לא לחשב רווח.
 */
function summarizeMoney(rows, minDecided) {
  if (minDecided === undefined) minDecided = 5; // פחות מ-5 החלטות: אחוז סגירה מטעה, לא מציגים
  var r = { open: 0, openCount: 0, won: 0, wonCount: 0, lost: 0, lostCount: 0, noAmount: 0 };
  (rows || []).forEach(function (row) {
    var status = String(row['סטטוס'] || STATUS.NEW).trim();
    if (status === STATUS.NEW) return; // עוד אין הצעה
    var amt = parseAmount(row['סכום_הצעה']);
    if (amt === null) { r.noAmount++; return; }
    if (status === STATUS.QUOTED) { r.open += amt; r.openCount++; }
    else if (status === STATUS.WON) { r.won += amt; r.wonCount++; }
    else if (status === STATUS.LOST) { r.lost += amt; r.lostCount++; }
  });
  var decided = r.wonCount + r.lostCount;
  r.closeRate = decided >= minDecided && decided > 0 ? Math.round(100 * r.wonCount / decided) : null;
  return r;
}

function formatShekel(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' ₪';
}

function firstName(full) {
  return String(full || '').trim().split(/\s+/)[0] || '';
}

/** CSV (עם מרכאות; מפריד , או ; או טאב, לפי שורת הכותרות) → מערך אובייקטים. */
function parseCsv(text) {
  var rows = [], cur = [], field = '', q = false;
  text = String(text).replace(/^\uFEFF/, '');
  var headLine = text.split(/\r?\n/)[0].replace(/"[^"]*"/g, '');
  var sep = [',', ';', '\t'].reduce(function (best, c) {
    return headLine.split(c).length > headLine.split(best).length ? c : best;
  }, ',');
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === sep) { cur.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      cur.push(field); field = '';
      if (cur.some(function (x) { return x !== ''; })) rows.push(cur);
      cur = [];
    } else field += c;
  }
  cur.push(field);
  if (cur.some(function (x) { return x !== ''; })) rows.push(cur);
  if (!rows.length) return [];
  var head = rows[0].map(function (h) { return h.trim(); });
  return rows.slice(1).map(function (r, idx) {
    var o = { _row: idx + 2 };
    head.forEach(function (h, j) { o[h] = (r[j] || '').trim(); });
    return o;
  });
}

/* ---------- ייבוא מקובץ של מערכת אחרת (ריצה 15) ---------- */

// שמות עמודה נפוצים. זה ניחוש: דפי העזרה של מורנינג לא מפרטים את שמות העמודות,
// ולכן תמיד מראים את ההתאמה לבעל העסק והוא יכול לשנות.
var COLUMN_ALIASES = {
  'שם': ['שם', 'שם מלא', 'שם לקוח', 'שם הלקוח', 'לקוח', 'name', 'full name', 'client'],
  'טלפון': ['טלפון', 'מספר טלפון', 'מספר הטלפון', 'נייד', 'טלפון נייד', 'סלולרי', 'phone', 'mobile', 'phone number'],
  'שירות': ['שירות', 'נושא', 'במה אפשר לעזור?', 'סוג עבודה', 'תיאור', 'service', 'subject'],
  'התקבל': ['התקבל', 'תאריך', 'תאריך יצירה', 'נוצר', 'נוצר בתאריך', 'תאריך פנייה', 'חותמת זמן', 'date', 'created', 'created at', 'timestamp'],
  'סטטוס': ['סטטוס', 'מצב', 'status'],
  'נשלחה_הצעה': ['נשלחה_הצעה', 'נשלחה הצעה', 'תאריך הצעה', 'תאריך הצעת מחיר', 'quote date'],
  'מעקב_אחרון': ['מעקב_אחרון', 'מעקב אחרון'],
  'מספר_מעקבים': ['מספר_מעקבים', 'מספר מעקבים'],
  'סכום_הצעה': ['סכום_הצעה', 'סכום הצעה', 'סכום', 'סה"כ', 'amount', 'total'],
  'הערות': ['הערות', 'הערה', 'notes', 'comments']
};

// התאמה מדויקת בלבד. "לא נסגר" לא הופך בטעות ל"נסגר"; מה שלא מוכר נשאר "חדש" עם הערה.
var STATUS_ALIASES = {};
STATUS_ALIASES[STATUS.NEW] = ['חדש', 'ליד חדש', 'פתוח', 'new', 'open'];
STATUS_ALIASES[STATUS.QUOTED] = ['נשלחה הצעה', 'הצעה נשלחה', 'נשלחה הצעת מחיר', 'ממתין לתשובה', 'quoted', 'quote sent'];
STATUS_ALIASES[STATUS.WON] = ['נסגר', 'נסגרה עסקה', 'הומר ללקוח', 'זכייה', 'won'];
STATUS_ALIASES[STATUS.LOST] = ['לא רלוונטי', 'אבוד', 'בוטל', 'נדחה', 'lost'];

function norm_(v) { return String(v === null || v === undefined ? '' : v).trim().toLowerCase().replace(/[״”“]/g, '"').replace(/\s+/g, ' '); }

/** כותרות של קובץ זר → { 'שם': 'Full Name', ... }. עמודה שלא נמצאה = לא מופיעה. */
function guessColumns(headers) {
  var map = {}, used = {};
  Object.keys(COLUMN_ALIASES).forEach(function (field) {
    COLUMN_ALIASES[field].some(function (alias) {
      return (headers || []).some(function (h) {
        if (used['$' + h] || norm_(h) !== alias) return false;
        map[field] = h; used['$' + h] = true;
        return true;
      });
    });
  });
  return map;
}

function mapStatus(raw) {
  var n = norm_(raw), found = null;
  if (!n) return STATUS.NEW;
  Object.keys(STATUS_ALIASES).forEach(function (st) { if (STATUS_ALIASES[st].indexOf(n) !== -1) found = st; });
  return found;
}

function leadKey_(row) {
  var p = normalizePhone(row['טלפון']) || norm_(row['שם']) + '/' + norm_(row['טלפון']);
  return p + '|' + norm_(row['שירות']);
}

/**
 * ממזג שורות מקובץ זר לרשימה קיימת. לא משנה ולא מוחק שום ליד קיים.
 * כפול = אותו טלפון ואותו שירות. פנייה "חדשה" ישנה מ-maxAgeDays לא נכנסת
 * (אחרת ביום הראשון "היום" מתמלא במאות שורות אדומות), אבל היא נספרת בדוח.
 */
function importLeads(foreignRows, map, existing, now, maxAgeDays) {
  if (!map || !map['שם'] || !map['טלפון']) throw new Error('צריך לבחור לפחות עמודת שם ועמודת טלפון');
  if (maxAgeDays === undefined) maxAgeDays = 30;
  now = toDate(now) || new Date();
  var seen = {};
  (existing || []).forEach(function (r) { seen[leadKey_(r)] = true; });
  var rep = { added: [], duplicates: 0, tooOld: 0, empty: 0, unknownStatus: [], badDates: 0, badPhones: 0 };
  (foreignRows || []).forEach(function (src) {
    var row = {};
    Object.keys(map).forEach(function (f) { if (map[f]) { var v = src[map[f]]; row[f] = v === undefined || v === null ? '' : v; } });
    if (!norm_(row['שם']) && !norm_(row['טלפון'])) { rep.empty++; return; }
    var key = leadKey_(row);
    if (seen[key]) { rep.duplicates++; return; }
    var raw = row['סטטוס'], st = mapStatus(raw);
    var got = toDate(row['התקבל']);
    if ((st === null || st === STATUS.NEW) && got && daysBetween(got, now) > maxAgeDays) { rep.tooOld++; return; }
    if (st === null) {
      if (rep.unknownStatus.indexOf(String(raw).trim()) === -1) rep.unknownStatus.push(String(raw).trim());
      row['הערות'] = (row['הערות'] ? row['הערות'] + ' · ' : '') + 'סטטוס במערכת הקודמת: ' + String(raw).trim();
      st = STATUS.NEW;
    }
    ['התקבל', 'נשלחה_הצעה', 'מעקב_אחרון'].forEach(function (f) {
      if (!norm_(row[f])) return;
      var d = toDate(row[f]);
      if (d) { row[f] = d; return; }
      rep.badDates++;
      row['הערות'] = (row['הערות'] ? row['הערות'] + ' · ' : '') + f + ' לא נקרא: ' + row[f];
      row[f] = '';
    });
    row['סטטוס'] = st;
    if (!normalizePhone(row['טלפון'])) rep.badPhones++;
    seen[key] = true;
    rep.added.push(row);
  });
  return rep;
}

function importSummary(rep) {
  var s = ['נוספו ' + rep.added.length + ' לידים.'];
  if (rep.duplicates) s.push(rep.duplicates + ' כבר היו ברשימה.');
  if (rep.tooOld) s.push(rep.tooOld + ' פניות ישנות מדי לא נכנסו.');
  if (rep.badPhones) s.push(rep.badPhones + ' עם טלפון לא תקין (יופיעו ב"לתקן").');
  if (rep.badDates) s.push(rep.badDates + ' תאריכים לא נקראו ונשמרו בהערות.');
  if (rep.unknownStatus.length) s.push('סטטוסים שלא מוכרים נכנסו כ"חדש": ' + rep.unknownStatus.join(', ') + '.');
  return s.join(' ');
}

/* ---------- הגדרות שבעל העסק עורך (ריצה 15) ---------- */

var SETTINGS_FIELDS = [
  { key: 'followUpAfterDays', label: 'מעקב אחרי כמה ימים', type: 'int', min: 1, max: 60 },
  { key: 'maxFollowUps', label: 'כמה מעקבים לכל היותר', type: 'int', min: 0, max: 10 },
  { key: 'newLeadAlertHours', label: 'ליד חדש דחוף אחרי (שעות)', type: 'int', min: 0, max: 168 },
  { key: 'skipShabbat', label: 'לא להציג פעולות בשבת', type: 'bool' },
  { key: 'weeklyEmail', label: 'דוח שבועי אליי במייל (יום שישי)', type: 'bool' },
  { key: 'replyTemplate', label: 'הודעה לליד חדש', type: 'template' },
  { key: 'followUpTemplate', label: 'הודעת מעקב על הצעה', type: 'template' }
];

/** שורות [שם הגדרה, ערך] → { settings, warnings }. ערך שגוי = ברירת המחדל + אזהרה, אף פעם לא נופל. */
function parseSettings(pairs) {
  var settings = {}, warnings = [], k;
  for (k in DEFAULT_SETTINGS) settings[k] = DEFAULT_SETTINGS[k];
  (pairs || []).forEach(function (p) {
    var f = SETTINGS_FIELDS.filter(function (x) { return x.label === String(p[0]).trim(); })[0];
    if (!f) return;
    var v = p[1], t = String(v === null || v === undefined ? '' : v).trim();
    if (t === '') return;
    if (f.type === 'int') {
      var n = Number(t);
      if (Math.floor(n) === n && n >= f.min && n <= f.max) settings[f.key] = n;
      else warnings.push('"' + f.label + '": צריך מספר שלם בין ' + f.min + ' ל-' + f.max + '. בינתיים: ' + DEFAULT_SETTINGS[f.key] + '.');
    } else if (f.type === 'bool') {
      if (v === true || norm_(v) === 'כן' || norm_(v) === 'true') settings[f.key] = true;
      else if (v === false || norm_(v) === 'לא' || norm_(v) === 'false') settings[f.key] = false;
      else warnings.push('"' + f.label + '": צריך כן או לא.');
    } else {
      settings[f.key] = t;
      (t.match(/\{[^}]*\}/g) || []).forEach(function (ph) {
        var name = ph.slice(1, -1).trim();
        if (name !== 'שם' && name !== 'שירות') warnings.push('"' + f.label + '": ' + ph + ' לא מוכר ויימחק מההודעה. אפשר רק {שם} ו-{שירות}.');
      });
    }
  });
  return { settings: settings, warnings: warnings };
}

/**
 * דוח שבועי (ריצה 15): רק מה שאפשר לדעת מהגיליון. "נענו תוך שעתיים" לא מופיע,
 * כי אין בגיליון עמודה של מתי ענו, ולא ממציאים.
 */
function weeklyReport(rows, now, settings) {
  now = toDate(now) || new Date();
  var inWeek = function (v) { var d = toDate(v); if (!d) return false; var n = daysBetween(d, now); return n >= 0 && n < 7; };
  var r = { newLeads: 0, quotesSent: 0, unanswered: 0, followUpsDue: 0, oldest: null, money: summarizeMoney(rows) };
  (rows || []).forEach(function (row) {
    if (inWeek(row['התקבל'])) r.newLeads++;
    if (inWeek(row['נשלחה_הצעה'])) r.quotesSent++;
  });
  var s = {}, k;
  for (k in (settings || {})) s[k] = settings[k];
  s.skipShabbat = false; // הדוח סופר מצב, גם אם הוא מופק בשבת
  computeActions(rows, now, s).forEach(function (a) {
    if (a.kind === 'reply') r.unanswered++;
    if (a.kind === 'followup') {
      r.followUpsDue++;
      if (!r.oldest || a.daysSince > r.oldest.days) r.oldest = { name: a.name, days: a.daysSince };
    }
  });
  return r;
}

function weeklyText(r) {
  var lines = ['השבוע: ' + r.newLeads + ' פניות חדשות, ' + r.quotesSent + ' הצעות נשלחו.'];
  if (r.money.openCount) lines.push(formatShekel(r.money.open) + ' מחכים לתשובה ב-' + r.money.openCount + ' הצעות.');
  if (r.unanswered) lines.push('עוד לא ענית ל-' + r.unanswered + ' פניות.');
  if (r.followUpsDue) lines.push(r.followUpsDue + ' הצעות מחכות למעקב. הכי ישנה: ' + r.oldest.name + ' (' + r.oldest.days + ' ימים).');
  if (!r.unanswered && !r.followUpsDue) lines.push('הכול מטופל 👍');
  return lines.join('\n');
}

/** טקסט שמגיע מבחוץ ומתחיל ב-= + - @ היה רץ כנוסחה בגיליון. גרש בהתחלה = טקסט רגיל. */
function safeCell(v) {
  return typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STATUS: STATUS, DEFAULT_SETTINGS: DEFAULT_SETTINGS, normalizePhone: normalizePhone,
    fillTemplate: fillTemplate, waLink: waLink, toDate: toDate, daysBetween: daysBetween,
    computeActions: computeActions, parseCsv: parseCsv, firstName: firstName,
    parseAmount: parseAmount, summarizeMoney: summarizeMoney, formatShekel: formatShekel,
    COLUMN_ALIASES: COLUMN_ALIASES, guessColumns: guessColumns, mapStatus: mapStatus, importLeads: importLeads,
    importSummary: importSummary, SETTINGS_FIELDS: SETTINGS_FIELDS, parseSettings: parseSettings, weeklyReport: weeklyReport, weeklyText: weeklyText, safeCell: safeCell };
}
