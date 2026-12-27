#!/usr/bin/env bash
# No network, installs, device or Git ref changes outside synthetic tests.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
ARCHIVE="$2"
mkdir "$3"; OUT="$(cd "$3" && pwd)"
python3 "$HERE/candidate_catalog.py" --source "$SRC" --output "$OUT/candidates"
python3 "$HERE/test_guard.py" --source "$SRC" --out "$OUT/GUARD-TESTS.json"
python3 "$HERE/test_runner.py" --source "$SRC" --out "$OUT/RUNNER-TESTS.json"
python3 "$HERE/test_report.py" --archive "$ARCHIVE" --out "$OUT/REPORT-TESTS.json"
echo 'Preparation tested; M15 release gate remains closed.'
