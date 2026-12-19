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
  var m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ T](\d{1,2}):(\d{2}))?$/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 0, m[5] ? +m[5] : 0);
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

/** CSV פשוט (עם מרכאות) → מערך אובייקטים לפי שורת הכותרות. */
function parseCsv(text) {
  var rows = [], cur = [], field = '', q = false;
  text = String(text).replace(/^\uFEFF/, '');
  for (var i = 0; i < text.length; i++) {
    var c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { cur.push(field); field = ''; }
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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { STATUS: STATUS, DEFAULT_SETTINGS: DEFAULT_SETTINGS, normalizePhone: normalizePhone,
    fillTemplate: fillTemplate, waLink: waLink, toDate: toDate, daysBetween: daysBetween,
    computeActions: computeActions, parseCsv: parseCsv, firstName: firstName,
    parseAmount: parseAmount, summarizeMoney: summarizeMoney, formatShekel: formatShekel };
}
