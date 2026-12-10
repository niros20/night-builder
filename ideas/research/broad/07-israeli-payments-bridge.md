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
