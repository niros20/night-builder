# רעיון 5: מתחרים מעמיקים + מפרט ה-API (ריצה 2, 10.12.2026)

**[S]** = יש מקור. **[E]** = הערכה.

## ⚠️ ממצא שמחליש את רעיון 5
**SPIRITT.ai כבר משווקת בעברית כמעט את המוצר הזה** [S]:
- מיועד גם למשרדי הנה"ח, עם סביבת עבודה לכל לקוח.
- קולט חשבוניות ממייל, מתיקייה ומוואטסאפ.
- מסמן חשבוניות מ-5,000 ₪ בלי מספר הקצאה ומפיק רשימת מעקב מול ספקים.
- מייצא לחשבשבת ול-Priority.
- מחיר: 32$, 256$ או 1,024$ לחודש.

מצד שני, SPIRITT היא פלטפורמת סוכנים כללית, ולא מצאנו אצלה עדות ללקוחות. גם לא ברור אם היא מאמתת את המספרים מול הרשות אוטומטית.

**ובנוסף:** האימות עובר לתוך תוכנות ההנה"ח עצמן. Priority (מגרסה 22) ולינט כבר מאמתות אוטומטית, וכנראה שהשאר יצטרפו [S/E].

## שאר השוק
| מוצר | למי | מאמת מול הרשות? | מחיר |
|---|---|---|---|
| OptiPay | עסק קטן + רואה החשבון שלו | לא | מ-39 ₪ לחודש |
| invoicedataextraction | חילוץ ל-Excel | לא | 50 עמודים בחודש חינם |
| Dokka | מחלקות כספים בחברות | לא | מ-400$ לחודש |
| Finbot | **משרדי מייצגים** (גייסה 4.3M$, חלק מקבוצת Guideline) | לא מתואר | לא פורסם |
| מכפל לירם | משרדי הנה"ח | לא מתואר | לא פורסם |
| חשבונית עצלה | עסקים קטנים (כ-500 עסקים בחודשיים) | לא | לא פורסם |
| Priority, לינט | ERP / הנה"ח | **כן** | — |

## גודל השוק
- כ-80 אלף מנהלי חשבונות עובדים בישראל (טענה של מייסד Invoice4u, יולי 2026) [S].
- רואי חשבון מורשים: בערך 28–32 אלף היום [E, לפי נתוני 2015 + צמיחה].
- משרדים מייצגים: הערכה של 8,000–12,000, רובם 1–5 אנשים [E].

## איפה עוד יכול להיות פער (אם בכלל)
התהליך במשרד, ולא ה-OCR או האימות:
- תור חריגים אחד לכל הלקוחות.
- **פנייה אוטומטית לספק בוואטסאפ ומעקב עד שמגיעה חשבונית מתוקנת.**
- חסימה לפני דיווח המע"מ.
- עבודה מעל חשבשבת או ריווחית, בלי להחליף אותן.

הלקוח: משרדים של 1–10 אנשים שלא עובדים על Finbot, לירם או AccountBox. **הראיונות יכריעו אם הכאב הזה מספיק חזק.**

## עובדות טכניות מהמפרט הרשמי (לאב-הטיפוס)
- **פורמט מספר ההקצאה:** המספר המלא ארוך: בדוגמאות הרשמיות יש 25–26 ספרות, והשדה מוגדר עד 30 תווים. **"המספר המקוצר" הוא 9 התווים הימניים**, ומותר להדפיס רק אותם. אין ספרת ביקורת מתועדת [S].
  - לכן אב-הטיפוס מקבל 9 ספרות או 25–26 ספרות, ומשווה לפי 9 הספרות האחרונות.
- **מספר עוסק / ח.פ.:** 9 ספרות עם ספרת ביקורת בשיטת Luhn [S, לפי python-stdnum ורשימת קודי שגיאה של הרשות: קוד 110, "ספרת הביקורת של מספר העוסק לא תקינה"]. ח.פ. של חברה מתחיל ב-5.
- **ספים:** 20,000 ₪ (2025), 10,000 ₪ (מ-1.1.2026), 5,000 ₪ (מ-1.6.2026). לא נמצאו הורדות נוספות מתוכננות [S, gov.il]. החובה חלה על חשבונית מס עם מע"מ ללקוח שהוא עוסק מורשה [S].
- **המספר 999999998** הוא "לקוח שלא מקזז מס תשומות" [S, משני].
- **ה-API** (בטא):
  - `invoice-information/v1/details`: מקבל את מספר העוסק של הקונה, מספר ההקצאה ומספר העוסק של הספק.
  - `/confirmationNumber`: מקבל גם סכום, מע"מ ותאריך.
  - יש sandbox בכתובת `ita-api.taxes.gov.il/shaam/tsandbox/...`.
  - האימות OAuth2 "User Restricted", ו-refresh token פג אחרי 90 יום.
  - לא ברור: סוג ה-grant וה-scopes (מדריך ה-OAuth של הרשות נחסם בגישה), וקודי השגיאה המדויקים.
- **מע"מ:** 18% מ-1.1.2025 [S].

## מקורות
- https://spiritt.ai/he/ai-invoice-scanning
- https://www.optipay.co.il
- https://dokka.com/he/?p=13554 · https://www.capterra.co.il/software/191519/dokka
- https://www.startuphub.ai/startups/finbot · https://www.funder.co.il/article/148841
- https://www.calcalist.co.il/article/h13auzpg2
- https://www.mako.co.il/nexter-news/Article-93dfa47245f3e91027.htm
- https://finance.walla.co.il/item/3852973
- https://www.priority-software.com/il/?p=15458 · https://www.linet.org.il/verify-supplier-allocation-number/
- https://www.gov.il/BlobFolder/generalpage/hor-software-other/he/vat_software-houses-180724.pdf
- https://www.gov.il/BlobFolder/generalpage/israel-invoice-160723/he/IncomeTax_software-houses-en-040723.pdf
- https://www.gov.il/BlobFolder/generalpage/tax-vat-online-invoice-reporting/he/IncomeTax_IncomeTaxSoftwareHousesInfo_odaa250310.pdf
- https://www.gov.il/he/service/request-assignment-number-for-tax-invoice
- https://docs.sovos.com/indirect-tax/indirect-tax-products/einvoicing/compliance-network/country-setup-guides/israel
- https://www.kolzchut.org.il/he/מס_ערך_מוסף_(מע"מ)

## עדכון ריצה 4 (11.12.2026)
- **לרשות המסים יש שירות חינמי לקונה:** "אימות פרטי חשבונית הספק על סמך מספר הקצאה". פתוח לעוסקים מורשים ולמי שקיבל מהם הרשאה, דורש כניסה למערכת, **חשבונית אחת בכל פעם**, בלי אפשרות לרשימה ובלי API שמוזכר בדף [S, gov.il, עודכן 12.5.2025]. [E] זה מחזק את הפער של רעיון 5: הבדיקה קיימת אבל ידנית, אחת-אחת. מצד שני זה אומר שכל משרד כבר יכול לבדוק בחינם, ולכן הערך שלנו הוא רק **כמות ומעקב**.
- אתר LookupTax (מקור משני, לא אומת) טוען שיש גם API לקונה, ושבחוק הנוכחי אין ירידה נוספת של הסף ב-2027 (5,000 ₪ נשאר).
- מדריך ה-OAuth (secapp.taxes.gov.il/openapiuserguide/openapiuserguide.pdf) **לא נקרא שוב**: הגישה נחסמה. מסמך ה-API של "תרומות ישראל" (12.2025) נקרא ונותן את מבנה הכתובות: ניסוי `https://ita-api.taxes.gov.il/shaam/tsandbox/...`, ייצור `https://openapi.taxes.gov.il/shaam/production/...`, ו-OAuth2 מסוג "User Restricted". טלפון תמיכה בהזדהות: ‎*4954; תמיכה טכנית: APISupport@taxes.gov.il. [E] סביר שהמבנה זהה לשירותי החשבוניות.
- מקורות: https://www.gov.il/he/service/verify-vendor-invoice-information ; https://lookuptax.com/docs/einvoicing/israel-invoices-allocation-number-einvoicing-israel ; https://www.gov.il/BlobFolder/generalpage/hor-software-other/he/IncomeTax_IncomeTaxSoftwareHousesInfo_software-houses-181225-1.pdf
