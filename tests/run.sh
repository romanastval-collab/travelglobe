#!/bin/sh
# v232 (Роман, 14.12.2026: Р4 А): общий прогон проверок перед выпуском — check.sh, затем все сценарии tests/ui_*.py по очереди.
# Браузер — только через общий замок машины (не больше одного Chrome от этого прогона). Сервер поднимается на PORT (по умолчанию 8907),
# если он там ещё не отвечает, и останавливается в конце (только свой, по PID). Красный сценарий — код выхода 1.
# W-166 (Роман 20.12: не выпускать при красных автотестах, итог прогона прикладывать к PR): замок WORLD_LOCK берётся один раз
# на весь прогон (ждём не дольше LOCK_WAIT с, по умолчанию 3600), предел 300 с (W-114: GEO_TAP_TIMEOUT, 3600 с), в конце — сводка
# «сценарий — OK/FAIL — время» и итог «ok tests» или «FAIL tests: список». Сводку целиком прикладывать к PR.
# Запуск из любого места: PORT=8907 sh tests/run.sh
cd "$(dirname "$0")/.." || exit 1
PORT=${PORT:-8907}; LOCK=${WORLD_LOCK:-/tmp/world-chrome.lock}; WAIT=${LOCK_WAIT:-3600}; export PORT
fail=; srv=; sum=; t00=$(date +%s)
sh check.sh || { echo "FAIL check.sh"; echo "FAIL tests: check.sh"; exit 1; }
if ! python3 -c "import urllib.request,sys; urllib.request.urlopen('http://localhost:$PORT/index.html', timeout=2)" 2>/dev/null; then
  python3 -m http.server "$PORT" > /dev/null 2>&1 &
  srv=$!
  for i in 1 2 3 4 5 6 7 8 9 10; do python3 -c "import urllib.request; urllib.request.urlopen('http://localhost:$PORT/index.html', timeout=1)" 2>/dev/null && break; sleep 0.5; done
fi
# замок — на дескрипторе 9 этого процесса; сценариям и браузерам дескриптор не передаётся (9>&-), чтобы оставшийся Chrome не держал замок
exec 9>"$LOCK"
if ! flock -w "$WAIT" 9; then
  [ -n "$srv" ] && kill "$srv" 2>/dev/null
  echo "FAIL tests: замок $LOCK занят дольше $WAIT с"; exit 1
fi
for t in tests/ui_*.py; do
  echo "— $t"
  t0=$(date +%s)
  # W-114: 251 карточка + регрессии; не урезать полный географический прогон до 300 с.
  limit=300
  [ "$t" = tests/ui_geo_tap.py ] && limit=${GEO_TAP_TIMEOUT:-3600}
  timeout "$limit" python3 "$t" 9>&-; rc=$?
  dt=$(( $(date +%s) - t0 ))
  if [ "$rc" = 0 ]; then st=OK; else st=FAIL; [ "$rc" = 124 ] && st="FAIL (предел $limit с)"; echo "FAIL $t"; fail="$fail $(basename "$t" .py)"; fi
  sum="$sum$(printf '%-24s %-20s %4d с' "$(basename "$t" .py)" "$st" "$dt")
"
done
flock -u 9
[ -n "$srv" ] && kill "$srv" 2>/dev/null
echo
echo "Сводка tests/run.sh (VERSION $(sed -n "s/^const VERSION = '\([0-9]*\)'.*/\1/p" js/app.js), всего $(( $(date +%s) - t00 )) с):"
printf '%s' "$sum"
if [ -z "$fail" ]; then echo "ok tests"; exit 0; fi
echo "FAIL tests:$fail"
exit 1
