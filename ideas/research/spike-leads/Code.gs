/**
 * Google Apps Script: עוטף את leads.js בתוך גיליון Google של העסק.
 * התקנה (בחשבון Google של העסק, לא שלנו): הרחבות → Apps Script → להדביק את leads.js כקובץ אחד
 * ואת הקובץ הזה כקובץ שני → לשמור → להריץ setup() פעם אחת ולאשר הרשאות.
 *
 * מה זה עושה:
 * - גיליון "לידים": כל שורה = פנייה. אם יש Google Form מחובר, שורה חדשה נכנסת עם סטטוס "חדש".
 * - גיליון "היום": נבנה מחדש כל בוקר (ובתפריט "לידים → רענן"), עם קישור וואטסאפ מוכן לכל פעולה.
 * - לא שולח שום הודעה בעצמו. בעל העסק לוחץ על הקישור ושולח מהטלפון שלו.
 * - הנתונים לא יוצאים מהחשבון של העסק.
 *
 * לא נבדק בתוך Google (זה דורש חשבון). הלוגיקה נבדקת ב-Node (test/leads.test.js),
 * והקובץ הזה נבדק מול חיקוי של SpreadsheetApp (test/code-gs.test.js, ריצה 13). החיקוי לא מוכיח שהכול עובד ב-Google.
 */

var LEADS_SHEET = 'לידים';
var TODAY_SHEET = 'היום';
var HEADERS = ['שם', 'טלפון', 'שירות', 'התקבל', 'סטטוס', 'נשלחה_הצעה', 'מעקב_אחרון', 'מספר_מעקבים', 'סכום_הצעה', 'הערות'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('לידים')
    .addItem('רענן את "היום"', 'refreshToday')
    .addItem('סמן: שלחתי מעקב בשורה הנבחרת', 'markFollowUpSent')
    .addToUi();
}

function setup() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(LEADS_SHEET) || ss.insertSheet(LEADS_SHEET);
  if (sh.getLastRow() === 0) sh.appendRow(HEADERS);
  sh.setRightToLeft(true);
  var statusRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([STATUS.NEW, STATUS.QUOTED, STATUS.WON, STATUS.LOST], true).build();
  var rows = Math.max(sh.getMaxRows() - 1, 1);
  sh.getRange(2, colOf_(sh, 'סטטוס'), rows, 1).setDataValidation(statusRule);
  // טלפון כטקסט: אחרת Google מוחק את האפס בהתחלה (0501234567 → 501234567)
  sh.getRange(2, colOf_(sh, 'טלפון'), rows, 1).setNumberFormat('@');
  // רענון יומי ב-8 בבוקר
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('refreshToday').timeBased().everyDays(1).atHour(8).create();
  ScriptApp.newTrigger('onFormSubmitHandler').forSpreadsheet(ss).onFormSubmit().create();
  refreshToday();
}

/** Google Form מחובר לגיליון: מעתיק את התשובה לגיליון "לידים" עם סטטוס "חדש". */
function onFormSubmitHandler(e) {
  var nv = e.namedValues || {};
  var pick = function (names) {
    for (var i = 0; i < names.length; i++) if (nv[names[i]]) return nv[names[i]][0];
    return '';
  };
  var sh = SpreadsheetApp.getActive().getSheetByName(LEADS_SHEET);
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  var values = { 'שם': pick(['שם', 'שם מלא']), 'טלפון': pick(['טלפון', 'מספר טלפון']),
    'שירות': pick(['שירות', 'במה אפשר לעזור?']), 'התקבל': new Date(), 'סטטוס': STATUS.NEW, 'מספר_מעקבים': 0 };
  sh.appendRow(head.map(function (h) { var v = values[String(h).trim()]; return v === undefined ? '' : v; }));
  refreshToday();
}

/** מספר העמודה (1..) לפי שם הכותרת, כדי שסידור עמודות אחר אצל העסק לא ישבור כלום. */
function colOf_(sh, name) {
  var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  for (var j = 0; j < head.length; j++) if (String(head[j]).trim() === name) return j + 1;
  throw new Error('חסרה עמודה "' + name + '" בגיליון "' + LEADS_SHEET + '"');
}

function readLeads_() {
  var sh = SpreadsheetApp.getActive().getSheetByName(LEADS_SHEET);
  var values = sh.getDataRange().getValues();
  var head = values[0];
  return values.slice(1).map(function (r, i) {
    var o = { _row: i + 2 };
    head.forEach(function (h, j) { o[String(h).trim()] = r[j]; });
    return o;
  });
}

function refreshToday() {
  var ss = SpreadsheetApp.getActive();
  var actions = computeActions(readLeads_(), new Date());
  var sh = ss.getSheetByName(TODAY_SHEET) || ss.insertSheet(TODAY_SHEET, 0);
  sh.clear();
  sh.setRightToLeft(true);
  var label = { reply: 'לענות לליד חדש', followup: 'מעקב על הצעה', close: 'לסגור?', fix: 'לתקן' };
  var out = [['דחוף', 'מה לעשות', 'שם', 'שורה', 'הודעה מוכנה', 'שליחה']];
  actions.forEach(function (a) {
    out.push([
      a.priority === 0 ? '🔴' : '',
      label[a.kind],
      a.name,
      a.row,
      a.text,
      a.link ? '=HYPERLINK("' + a.link + '","פתח וואטסאפ")' : ''
    ]);
  });
  if (out.length === 1) out.push(['', 'אין מה לעשות היום 👍', '', '', '', '']);
  var m = summarizeMoney(readLeads_());
  if (m.openCount) {
    out.push(['', '', '', '', '', '']);
    out.push(['', 'מחכים לתשובה', formatShekel(m.open), m.openCount + ' הצעות',
      m.closeRate !== null ? 'אחוז סגירה: ' + m.closeRate + '%' : '', '']);
  }
  sh.getRange(1, 1, out.length, out[0].length).setValues(out);
  sh.getRange(1, 1, 1, out[0].length).setFontWeight('bold');
  sh.autoResizeColumns(1, 4);
}

/** אחרי ששלחת מעקב: עומדים על השורה בגיליון "לידים" ובוחרים בתפריט. */
function markFollowUpSent() {
  var sh = SpreadsheetApp.getActive().getActiveSheet();
  if (sh.getName() !== LEADS_SHEET) {
    SpreadsheetApp.getUi().alert('עמוד על שורה בגיליון "' + LEADS_SHEET + '"');
    return;
  }
  var r = sh.getActiveRange().getRow();
  if (r < 2) return;
  var countCell = sh.getRange(r, colOf_(sh, 'מספר_מעקבים'));
  countCell.setValue((parseInt(countCell.getValue(), 10) || 0) + 1);
  sh.getRange(r, colOf_(sh, 'מעקב_אחרון')).setValue(new Date());
  refreshToday();
}
