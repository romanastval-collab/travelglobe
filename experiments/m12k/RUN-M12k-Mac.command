#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
if [[ "$(uname -s)" != Darwin ]]; then echo 'This runner is for macOS.'; exit 1; fi
CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
if [[ ! -x "$CHROME" ]]; then echo 'Google Chrome not found in /Applications; set CHROME_PATH when running the script.'; fi
CHROME="${CHROME_PATH:-$CHROME}"
[[ -x "$CHROME" ]] || exit 1
PY="${PYTHON:-python3}"
if ! "$PY" -c 'import playwright' >/dev/null 2>&1; then
  echo 'Playwright not found. Run: python3 -m pip install playwright'
  echo 'Then run this file again.'; exit 1
fi
OUT="M12k-Mac-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$OUT"
echo "Travel Lights native M12k QA. Fresh isolated Chromium profiles; no real user data. Keep Chrome in foreground. Result: $OUT"
"$PY" -u native_qa.py preview --chrome "$CHROME" --pairs 3 --cache --poses --relief-wake --motion-ms 5000 --out "$OUT/report.json" 2>&1 | tee "$OUT/run.log"
"$PY" summarize.py "$OUT/report.json" --out "$OUT/summary.json" > "$OUT/summary.log"
/usr/bin/zip -qr "$OUT.zip" "$OUT"
echo "Attach $OUT.zip in this chat. Native Chrome renderer is checked in the result."
