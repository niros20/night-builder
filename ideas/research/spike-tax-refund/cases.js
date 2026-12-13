// Classroom exercise (run 5): fictional payslips of fictional teens.
// Every name and number here is invented. `expected` lists the issue codes the
// engine (payslip.js) must find; the test keeps the two in sync.
export const CASES = [
  {
    id: 'noa', name: 'נועה', story: 'בת 16, עובדת בקיץ בבית קפה שפתוח 6 ימים בשבוע. ביום עמוס עבדה 9 שעות. מגיעה באוטובוס, 11 ₪ הלוך-חזור.',
    slip: { month: '2026-07', age: 16, hours: 80, basePay: 2400, maxDayHours: 9, maxWeekHours: 30, fiveDayWeek: false,
      travel: { workDays: 12, paid: 0, farePerDay: 11 } },
    shown: [['חודש', 'יולי 2026'], ['שעות', '80'], ['שכר בסיס', '2,400 ₪ (30 ₪ לשעה)'], ['נסיעות', '0 ₪'], ['ימי עבודה', '12']],
    expected: ['day_hours', 'travel_missing'],
  },
  {
    id: 'itay', name: 'איתי', story: 'נולד ב-20.8.2009, כלומר בן 17 ב-20 באוגוסט 2026. עבד 120 שעות באוגוסט, 70 מהן לפני יום ההולדת. המעסיק שילם 27.94 ₪ לשעה כל החודש.',
    slip: { month: '2026-08', birthDate: '2009-08-20', hours: 120, hoursBeforeBirthday: 70, basePay: 3352.8, latestEnd: '22:00', schoolHoliday: true },
    shown: [['חודש', 'אוגוסט 2026'], ['שעות', '120'], ['שכר בסיס', '3,352.80 ₪ (27.94 ₪ לשעה)'], ['סיום מאוחר', '22:00']],
    expected: ['below_min'],
  },
  {
    id: 'maya', name: 'מאיה', story: 'בת 15, עובדת בחופש הגדול בגלידרייה. המשמרת שלה נגמרת ב-21:30.',
    slip: { month: '2026-08', age: 15, hours: 60, basePay: 1564.2, latestEnd: '21:30', schoolHoliday: true },
    shown: [['חודש', 'אוגוסט 2026'], ['שעות', '60'], ['שכר בסיס', '1,564.20 ₪ (26.07 ₪ לשעה)'], ['סיום מאוחר', '21:30']],
    expected: ['night'],
  },
  {
    id: 'daniel', name: 'דניאל', story: 'בן 17, עבודה זמנית של 50 יום בקיץ, בשכר שעתי. בתלוש אין שום שורה של חופשה.',
    slip: { month: '2026-08', age: 17, hours: 100, basePay: 3092, shortTerm: true, vacationPay: 0 },
    shown: [['חודש', 'אוגוסט 2026'], ['שעות', '100'], ['שכר בסיס', '3,092 ₪ (30.92 ₪ לשעה)'], ['חופשה', '0 ₪']],
    expected: ['vacation_4pct'],
  },
  {
    id: 'yoav', name: 'יואב', story: 'בן 17 באוגוסט 2025 (שנה שעברה). קיבל 30 ₪ לשעה. היום המינימום לגילו גבוה יותר, אבל אז?',
    slip: { month: '2025-08', age: 17, hours: 100, basePay: 3000 },
    shown: [['חודש', 'אוגוסט 2025'], ['שעות', '100'], ['שכר בסיס', '3,000 ₪ (30 ₪ לשעה)']],
    expected: [],
    okText: 'הכול תקין. המינימום לגיל 17 באוגוסט 2025 היה 29.97 ₪ לשעה, והוא קיבל 30. התעריף משתנה כל אפריל.',
  },
  {
    id: 'shira', name: 'שירה', story: 'בת 20, עובדת 9 חודשים באותה חנות. לפני זה לא הייתה לה קרן פנסיה. בתלוש אין שורה של פנסיה.',
    slip: { month: '2026-09', age: 20, gender: 'f', monthsEmployed: 9, hadPensionBefore: false, hours: 150, basePay: 5310, pensionDeducted: 0 },
    shown: [['חודש', 'ספטמבר 2026'], ['שעות', '150'], ['שכר בסיס', '5,310 ₪ (35.40 ₪ לשעה)'], ['פנסיה (עובד)', '0 ₪']],
    expected: ['pension_missing'],
  },
  {
    id: 'omer', name: 'עומר', story: 'בן 17. בראיון אמרו לו בעל-פה שהנסיעות "כלולות בשכר". הוא לא חתם על שום דבר.',
    slip: { month: '2026-10', age: 17, hours: 60, basePay: 1855.2, travel: { workDays: 10, inWage: true, signedBeforeStart: false } },
    shown: [['חודש', 'אוקטובר 2026'], ['שעות', '60'], ['שכר בסיס', '1,855.20 ₪ (30.92 ₪ לשעה)'], ['נסיעות', '"כלול בשכר"']],
    expected: ['travel_in_wage_unsigned'],
  },
  {
    id: 'lior', name: 'ליאור', story: 'בן 16, חניך במוסך: לומד מקצוע תוך כדי עבודה, בפיקוח. מקבל 22.35 ₪ לשעה, פחות מחברים שלו בגילו.',
    slip: { month: '2026-10', age: 16, apprentice: true, hours: 80, basePay: 1788 },
    shown: [['חודש', 'אוקטובר 2026'], ['שעות', '80'], ['שכר בסיס', '1,788 ₪ (22.35 ₪ לשעה)']],
    expected: [],
    okText: 'הכול תקין. לחניך מתחת לגיל 18 המינימום הוא 60% משכר המבוגר: 22.35 ₪ לשעה מאפריל 2026.',
  },
  {
    id: 'tamar', name: 'תמר', story: 'בת 17, עובדת 6 שעות ביום. הייתה חולה יום אחד והביאה אישור מרופא. על היום הזה לא קיבלה כסף.',
    slip: { month: '2026-11', age: 17, hours: 60, basePay: 1855.2, sick: { days: 1, dailyWage: 185.52, paid: 0, certificate: true } },
    shown: [['חודש', 'נובמבר 2026'], ['שעות', '60'], ['שכר בסיס', '1,855.20 ₪ (30.92 ₪ לשעה)'], ['ימי מחלה', '1'], ['דמי מחלה', '0 ₪']],
    expected: [],
    okText: 'הכול תקין. על היום הראשון של מחלה לא משלמים לפי החוק. על הימים השני והשלישי 50%, ומהרביעי שכר מלא.',
  },
  {
    id: 'gal', name: 'גל', story: 'בן 17, עובד 6 שעות ביום. היה חולה 3 ימים ברצף, הביא אישור מרופא, ויש לו מספיק ימי מחלה צבורים. על כל שלושת הימים לא קיבל כסף.',
    slip: { month: '2026-11', age: 17, hours: 60, basePay: 1855.2, sick: { days: 3, dailyWage: 185.52, paid: 0, certificate: true, balance: 6 } },
    shown: [['חודש', 'נובמבר 2026'], ['שעות', '60'], ['שכר בסיס', '1,855.20 ₪ (30.92 ₪ לשעה)'], ['ימי מחלה', '3'], ['יתרת ימי מחלה', '6'], ['דמי מחלה', '0 ₪']],
    expected: ['sick_pay'],
  },
  {
    id: 'ron', name: 'רון', story: 'בן 16, עובד 4 חודשים בשכר שעתי, 5 שעות ביום. בספטמבר היו שני ימי חג (ראש השנה ויום כיפור) שבהם היה אמור לעבוד והמקום היה סגור. עבד יום לפני ויום אחרי כל חג.',
    slip: { month: '2026-09', age: 16, hours: 70, basePay: 1955.8, monthsEmployed: 4, holiday: { days: 2, avgDayHours: 5, hourly: 27.94, paid: 0, workedAround: true } },
    shown: [['חודש', 'ספטמבר 2026'], ['שעות', '70'], ['שכר בסיס', '1,955.80 ₪ (27.94 ₪ לשעה)'], ['ותק', '4 חודשים'], ['דמי חגים', '0 ₪']],
    expected: ['holiday_pay'],
  },
];

// The choices students tick before checking. Codes match payslip.js.
export const CHOICES = [
  ['below_min', 'שכר לשעה מתחת למינימום'],
  ['day_hours', 'יותר מדי שעות ביום'],
  ['night', 'עבודה מאוחר מדי בלילה'],
  ['travel_missing', 'חסרות נסיעות'],
  ['vacation_4pct', 'חסר תשלום חופשה'],
  ['pension_missing', 'חסרה הפרשה לפנסיה'],
  ['travel_in_wage_unsigned', 'נסיעות "כלולות בשכר" שלא כדין'],
  ['sick_pay', 'חסרים דמי מחלה'],
  ['holiday_pay', 'חסרים דמי חגים'],
  ['ok', 'הכול תקין'],
];
