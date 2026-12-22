#!/usr/bin/env bash
# Quality gate for the question bank: the reference passes everything, and the
# typical wrong answer of EVERY question is caught by at least one test.
set -e
cd "$(dirname "$0")"
rm -rf out && javac -d out *.java 2>&1 | grep -v '^Picked up' || true
java -cp out Bank Solution > /dev/null 2>&1 && echo "Solution: all tests pass" || { echo "Solution FAILS"; exit 1; }
missed=$(java -cp out Bank WrongStudent --summary 2>/dev/null | grep -E '^Q[0-9]+ .* OK ' || true)
if [ -n "$missed" ]; then echo "Wrong answers NOT caught:"; echo "$missed"; exit 1; fi
echo "WrongStudent: the bug in every question is caught"
