#!/bin/sh
# v232 (Роман, 14.12.2026: Р4 А): общий прогон проверок перед выпуском — check.sh, затем все сценарии tests/ui_*.py по очереди.
# Браузер — только через общий замок машины (не больше одного Chrome от этого прогона). Сервер поднимается на PORT (по умолчанию 8907),
# если он там ещё не отвечает, и останавливается в конце (только свой, по PID). Красный сценарий — код выхода 1.
# Запуск из любого места: PORT=8907 sh tests/run.sh
cd "$(dirname "$0")/.." || exit 1
PORT=${PORT:-8907}; LOCK=${WORLD_LOCK:-/tmp/world-chrome.lock}; export PORT
fail=0; srv=
sh check.sh || { echo "FAIL check.sh"; exit 1; }
if ! python3 -c "import urllib.request,sys; urllib.request.urlopen('http://localhost:$PORT/index.html', timeout=2)" 2>/dev/null; then
  python3 -m http.server "$PORT" > /dev/null 2>&1 &
  srv=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do python3 -c "import urllib.request; urllib.request.urlopen('http://localhost:$PORT/index.html', timeout=1)" 2>/dev/null && break; sleep 0.5; done
fi
for t in tests/ui_*.py; do
  echo "— $t"
  if flock "$LOCK" timeout 300 python3 "$t"; then :; else echo "FAIL $t"; fail=1; fi
done
[ -n "$srv" ] && kill "$srv" 2>/dev/null
[ "$fail" = 0 ] && echo "ok tests" || echo "FAIL tests"
exit $fail
