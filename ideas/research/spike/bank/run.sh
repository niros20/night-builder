#!/usr/bin/env bash
# For the student: compile, run the tests on MyAnswers (or another class), write report.html.
#   ./run.sh              -> MyAnswers
#   ./run.sh OtherClass
cd "$(dirname "$0")"
cls="${1:-MyAnswers}"
rm -rf out
if ! javac -encoding UTF-8 -d out *.java 2> out.log; then grep -v '^Picked up' out.log; rm -f out.log; echo "הקוד לא מתקמפל. תקן את השגיאות למעלה והרץ שוב."; exit 1; fi
rm -f out.log
java -cp out Bank "$cls" --summary --html report.html 2>/dev/null
echo "פתח את report.html בדפדפן כדי לראות את התוצאות והרמזים."
