#!/usr/bin/env bash
# Quality gate for the question bank:
# 1. the reference passes everything;
# 2. the typical wrong answer of EVERY question is caught by at least one test;
# 3. each wrong student gets exactly the hint we expect (which test, and where the hint comes from:
#    case | question | +crash | missing | notwritten | timeout | recursion). See expected/*.hints;
# 4. the starter template counts nothing as passed;
# 5. the results page is written and has one section per question.
set -e
cd "$(dirname "$0")"
rm -rf out && javac -encoding UTF-8 -d out *.java 2>&1 | grep -v '^Picked up' || true
run() { java -cp out Bank "$@" 2>/dev/null; }
run Solution > /dev/null && echo "Solution: all tests pass" || { echo "Solution FAILS"; exit 1; }
missed=$(run WrongStudent --summary | grep -E '^Q[0-9]+ .* OK ' || true)
if [ -n "$missed" ]; then echo "Wrong answers NOT caught:"; echo "$missed"; exit 1; fi
echo "WrongStudent: the bug in every question is caught"
for c in WrongStudent WrongStudent2; do
  if ! diff <(run $c --hints || true) expected/$c.hints; then echo "$c: hints changed (see diff above)"; exit 1; fi
  echo "$c: hints as expected ($(wc -l < expected/$c.hints) questions)"
done
passed=$(run MyAnswers --summary | sed -n 's/^TOTAL: \([0-9]*\) passed.*/\1/p' || true)
[ "$passed" = "0" ] || { echo "MyAnswers template: $passed tests pass but nothing is written"; exit 1; }
echo "MyAnswers template: 0 tests pass, as it should"
tmp=$(mktemp -d); run WrongStudent2 --html "$tmp/r.html" > /dev/null || true
n=$(grep -c '<section class="q ' "$tmp/r.html" || true); rm -rf "$tmp"
[ "$n" = "22" ] || { echo "results page: expected 22 questions, found $n"; exit 1; }
echo "results page: 22 questions"
# 6. the student zip has no solutions, and run.sh works inside it
tmp=$(mktemp -d); ./make-student-zip.sh "$tmp/s.zip" > /dev/null; (cd "$tmp" && unzip -q s.zip)
if ls "$tmp/bagrut-code" | grep -qE 'Solution|WrongStudent|expected'; then echo "student zip contains solutions"; rm -rf "$tmp"; exit 1; fi
(cd "$tmp/bagrut-code" && ./run.sh > /dev/null 2>&1 || true); [ -f "$tmp/bagrut-code/report.html" ] || { echo "run.sh did not work inside the student zip"; rm -rf "$tmp"; exit 1; }
rm -rf "$tmp"; echo "student zip: no solutions inside, run.sh works"
# 7. "paper mode": broken code gets the expected Hebrew explanation of each compile error (run 18).
#    Three fixtures, one per javac stage: syntax (; and brackets), names (java.util habits), flow (return, init).
for f in PaperSyntax PaperNames PaperFlow; do
  tmp=$(mktemp -d); cp Bank.java Stack.java Queue.java Node.java BinNode.java run.sh "$tmp"; mkdir "$tmp/tools"; cp tools/Explain.java "$tmp/tools"
  cp fixtures/$f.java.txt "$tmp/MyAnswers.java"; touch "$tmp/report.html"
  got=$(cd "$tmp" && ./run.sh 2>/dev/null | sed '$d' || true)
  [ ! -f "$tmp/report.html" ] || { echo "$f: stale report.html left after a compile error"; rm -rf "$tmp"; exit 1; }
  rm -rf "$tmp"
  if ! diff <(echo "$got") expected/$f.explain; then echo "$f: compile-error explanation changed (see diff above)"; exit 1; fi
  echo "$f: $(grep -c '^•' expected/$f.explain) compile errors explained as expected"
done
