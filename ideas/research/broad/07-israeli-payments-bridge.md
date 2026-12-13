# העמקה: סליקה ישראלית לאפליקציות שנבנו עם AI (ריצה 2, 10.12.2026)

**[S]** = יש מקור. **[E]** = הערכה.

## השורה התחתונה
יש פער, אבל הוא צר. "קישור תשלום + חשבונית אוטומטית" כבר נפתר בזול, וגם עוסק פטור יכול להשתמש בזה [S]:
- Morning + Grow
- SUMIT + Upay: בלי דמי הקמה ובלי דמי חודשיים, 1.1% לעסקה

**מה שחסר: הצעד שאחרי התשלום.** כלומר לפתוח גישה באפליקציה שנבנתה ב-Lovable/Supabase/Base44 (או ב-Skool, Discord), ולסגור אותה כשיש החזר או ביטול.

## למה עכשיו
- Base44 **הסירה** את Tranzila ו-Max by Hyp כאפשרויות מובנות מאוגוסט 2026, ואומרת למשתמשים "לבקש מצ'אט ה-AI לחבר את הספק" [S]: https://docs.base44.com/Setting-up-your-app/accepting-payments-israel
- Stripe עדיין לא פעילה בישראל. באוקטובר 2026 פורסמה משרת מנכ"ל ישראל, בלי תאריך השקה [S]: https://en.globes.co.il/en/article-payments-giant-stripe-to-launch-israel-operations-1001560134
- Lemon Squeezy נסגרת (אין הרשמות חדשות מ-16.11.2026, הסליקה נעצרת ב-31.3.2027) [S]. Paddle לא מקבלת אימון, ייעוץ או גישה לקהילה בלי מוצר תוכנה [S].
- מדריך בתשלום (practice-ai.co.il, נובמבר 2026) מונה את הכאבים [S]:
  - החזר כספי לא מבטל גישה
  - תשלום כפול
  - לקוח שסוגר את הטאב לפני שחזר לאפליקציה
  - שינוי מחיר בדפדפן
  - מעבר ממצב בדיקה לחיוב אמיתי

  המדריך לא מטפל בחשבוניות.

## המוצר (הצעה)
"צ'קאאוט ישראלי לאפליקציות AI":
- תבנית קוד פתוח (Supabase Edge Function) + חבילת פרומפטים ל-Lovable/Base44.
- שירות webhook מנוהל, 49–99 ₪ לחודש [E], שעושה את הדברים הבאים:
  1. יוצר דף תשלום ב-Grow או ב-SUMIT.
  2. מאמת את התשלום בצד השרת.
  3. מנפיק מסמך ב-Morning או ב-iCount.
  4. כותב את הרשאת הגישה למסד הנתונים של הלקוח.
  5. מטפל בהחזרים ובביטולים.

## סיכונים
- **שוק קטן:** בונים ישראלים יחידים עם כלי AI הם כנראה אלפים בודדים [E].
- Grow, Morning או SUMIT יכולים להוסיף את זה בעצמם. סוכני AI כבר יודעים לכתוב את החיבור בחינם (חבילת skills-il: 161 התקנות [S]).
- כש-Stripe תגיע (כנראה 2027–28 [E]) הערך יירד, אבל רק בחלקו, כי Stripe לא תנפיק חשבוניות מס ישראליות [E].

## מסקנה
מתאים כ**פרויקט צד / נכס שמביא לקוחות**, לא כעסק עיקרי. יתרון: ממש בנוי לבונה עם רקע בקוד, ומלמד הרבה על תשלומים.

## מקורות
- https://www.greeninvoice.co.il/payment-links · https://www.greeninvoice.co.il/market/clearing/meshulam
- https://intercom.help/sumit/he/articles/5832995
- https://www.make.com/integrations/grow
- https://feedback.base44.com/p/israeli-recurring-payment
- https://skills.sh/skills-il/tax-and-finance/israeli-payment-orchestrator
- https://practice-ai.co.il/guides/claude/claude-code-payments
- https://docs.lemonsqueezy.com/migration
- https://paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle
- https://www.jotform.com/answers/39661181-i-would-like-to-add-grow-hyp-or-transzila-as-payment-options
- https://danielmashkov.com/insights/israeli-payment-gateways-comparison

## עדכון ריצה 6 (13.12.2026): הפער עדיין פתוח
- **Base44:** ההסרה של Tranzila ו-Max by Hyp מאוגוסט 2026 **עדיין בתוקף** ("As of August 2026, Tranzila and Max by Hyp are unavailable as built-in payment providers"). ההמלצה עדיין "לבקש מצ'אט ה-AI לחבר ספק". מאמר העזרה של Wix עדיין מציג את Tranzila כזמין, כלומר הוא לא מעודכן. אנשים יתבלבלו.
- **"Base44 Payments" (סליקה של Wix):** רק ל-13 מדינות, **ישראל לא ביניהן**, ובשאלות הנפוצות כתוב שהוא מיועד לעסקים בארה"ב. ביטול, השהיה וחידוש מנויים נוספו רק לאפליקציות מ-17.11.2026. אין חשבונית מס ישראלית, רק קובץ CSV.
- **Stripe:** משרת ה-Country Manager שפורסמה באוקטובר מסומנת עכשיו "Role no longer open" (עותק מ-3.12.2026; הדף לא מראה מיקום, אז לא בטוח שזו המשרה של ישראל). אם זו היא, הגיוס הסתיים, וזה **מקרב את הסיכון** ש-Stripe תגיע. עדיין אין תאריך השקה.
- **מסקנה:** "למה עכשיו" של רעיון 6 עדיין נכון, אבל החלון עלול להיות קצר יותר ממה שהערכנו. החלק שלא ייעלם גם עם Stripe הוא **חשבונית מס ישראלית + פתיחה וסגירה של גישה**.
- מקורות: https://docs.base44.com/Setting-up-your-app/accepting-payments-israel , https://docs.base44.com/he/Setting-up-your-app/setting-up-wix-payments , https://support.wix.com/en/article/base44-payments-accepting-payments-in-israel , https://stripe.com/careers/listing/country-manager/8267857
