#!/usr/bin/env bash
# Builds student-bagrut-code.zip: everything a classmate needs, WITHOUT the solutions and the wrong students.
# Only builds the file locally; sending it is up to the owner.
set -e
cd "$(dirname "$0")"
out="${1:-student-bagrut-code.zip}"
tmp=$(mktemp -d); mkdir "$tmp/bagrut-code"
cp Bank.java Stack.java Queue.java Node.java BinNode.java MyAnswers.java QUESTIONS.md run.sh "$tmp/bagrut-code/"
# The student's README: only how to run.
cat > "$tmp/bagrut-code/README.md" <<'R'
# תרגול לבגרות: 22 שאלות (5 מסומנות "לא במיקוד 2027")
1. השאלות: QUESTIONS.md (עמודות "הטעות הנפוצה" ו"רמז" הן ספוילר קטן; אפשר לדלג עליהן).
2. כותבים פתרונות ב-MyAnswers.java (פעולה שעוד לא נכתבה לא נחשבת טעות).
3. מריצים ./run.sh (או: javac -d out *.java && java -cp out Bank MyAnswers --summary --html report.html)
4. פותחים report.html בדפדפן. שום דבר לא נשלח לאינטרנט.
R
rm -f "$out"; (cd "$tmp" && zip -qr - bagrut-code) > "$out"; rm -rf "$tmp"
echo "built $out (no Solution / WrongStudent inside)"
