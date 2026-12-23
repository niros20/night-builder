#!/usr/bin/env bash
# For the student: compile, run the tests on MyAnswers (or another class), write report.html.
#   ./run.sh              -> MyAnswers
#   ./run.sh OtherClass
cd "$(dirname "$0")"
cls="${1:-MyAnswers}"
rm -rf out && javac -encoding UTF-8 -d out *.java 2>&1 | grep -v '^Picked up' || exit 1
java -cp out Bank "$cls" --summary --html report.html 2>/dev/null
echo "פתח את report.html בדפדפן כדי לראות את התוצאות והרמזים."
