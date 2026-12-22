# מאגר שאלות לרעיון 1 (ריצה 16)
15 שאלות בסגנון בגרות + פתרון + פתרון שגוי טיפוסי לכל אחת + בדיקות. השאלות והרמזים: `QUESTIONS.md`.
```bash
cd ideas/research/spike/bank
./check.sh                          # הפתרון עובר 54/54, והטעות בכל אחת מ-15 השאלות נתפסת
java -cp out Bank WrongStudent      # דוח מלא: שאלה, מקרה, צפוי, התקבל
java -cp out Bank WrongStudent --summary
```
תלמיד יכתוב מחלקה עם אותם שמות פעולות (למשל `MyAnswers.java`), יקמפל יחד, ויריץ `java -cp out Bank MyAnswers`. פעולה חסרה מסומנת `MISSING METHOD` ולא מפילה את השאר.
