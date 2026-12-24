#!/usr/bin/env bash
# For the student: compile, run the tests on MyAnswers (or another class), write report.html.
#   ./run.sh              -> MyAnswers
#   ./run.sh OtherClass
# If the code does not compile, the errors are explained in Hebrew ("paper mode": the exam has no compiler).
cd "$(dirname "$0")"
cls="${1:-MyAnswers}"
rm -rf out
if ! javac -encoding UTF-8 -d out *.java 2> out.log; then
  rm -f report.html   # an old results page would look like the current one
  if javac -encoding UTF-8 -d out-tools tools/Explain.java 2>/dev/null; then
    java -cp out-tools Explain out.log 2>/dev/null
  else grep -v '^Picked up' out.log; fi
  rm -f out.log; echo "תקן והרץ שוב: ./run.sh"; exit 1
fi
rm -f out.log
java -cp out Bank "$cls" --summary --html report.html 2>/dev/null
echo "פתח את report.html בדפדפן כדי לראות את התוצאות והרמזים."
