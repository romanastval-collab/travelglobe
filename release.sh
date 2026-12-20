#!/bin/sh
# W-167: номер версии ставит тот, кто вливает в main. В ветках номер временный.
#   sh release.sh            — следующий свободный номер (VERSION на origin/main + 1) в js/app.js и sw.js
#   sh release.sh N          — номер N (1–6 цифр, без ведущего нуля); отказ, если N <= номера на origin/main или vN уже есть в git log origin/main
#   sh release.sh [N] -m "текст" — пояснение в комментарий новой строки VERSION
#   sh release.sh --check    — только сверка: app.js = sw.js и больше, чем на origin/main; выход 0/1
# Правка точечная: одна строка в каждом файле, запись через временный файл, сверка размера (<= 500 байт), иначе откат.
# RELEASE_NOFETCH=1 — не делать git fetch (для тестов без сети; origin/main берётся как есть).
set -u
cd "$(dirname "$0")" || exit 1
APP=js/app.js; SW=sw.js
die() { echo "release.sh: $*" >&2; exit 1; }

N=''; NOTE=''; CHECK=0
while [ $# -gt 0 ]; do
  case "$1" in
    --check) CHECK=1 ;;
    -m) shift; [ $# -gt 0 ] || die "после -m нужен текст"; NOTE="$1" ;;
    *[!0-9]*|'') die "непонятный аргумент: $1 (нужно число, -m текст или --check)" ;;
    0*) die "номер $1 с ведущим нулём — нужно число без нулей впереди, например 364" ;;
    ???????*) die "номер $1 слишком длинный — не больше 6 цифр" ;;
    *) N="$1" ;;
  esac
  shift
done

if [ "${RELEASE_NOFETCH:-0}" != 1 ]; then
  git fetch -q origin main || die "git fetch origin main не прошёл — без свежего main номер не ставлю"
fi
MAIN=$(git show origin/main:$APP 2>/dev/null | sed -n "s/^const VERSION = '\([0-9]*\)';.*/\1/p")
[ -n "$MAIN" ] || die "не нашёл VERSION в origin/main:$APP"

A=$(sed -n "s/^const VERSION = '\([0-9]*\)';.*/\1/p" $APP)
S=$(sed -n "s/^const VERSION = 'world-v\([0-9]*\)';.*/\1/p" $SW)
[ "$(printf '%s\n' "$A" | wc -l)" -eq 1 ] && [ -n "$A" ] || die "в $APP не одна строка const VERSION = 'N';"
[ "$(printf '%s\n' "$S" | wc -l)" -eq 1 ] && [ -n "$S" ] || die "в $SW не одна строка const VERSION = 'world-vN';"

taken() {  # номер уже есть в истории main (коммит «vN …»)
  git log origin/main --format=%s | grep -Eq "^v$1([^0-9]|\$)"
}

if [ $CHECK = 1 ]; then
  [ "$A" = "$S" ] || { echo "не совпадает: app.js $A, sw.js $S"; exit 1; }
  [ "$A" -gt "$MAIN" ] || { echo "номер $A не больше, чем на origin/main ($MAIN)"; exit 1; }
  taken "$A" && { echo "v$A уже есть в git log origin/main"; exit 1; }
  echo "ok: $A (origin/main $MAIN)"; exit 0
fi

[ -n "$N" ] || N=$((MAIN + 1))
[ "$N" -gt "$MAIN" ] || die "номер $N занят: на origin/main уже $MAIN"
taken "$N" && die "номер $N занят: v$N уже есть в git log origin/main"

# замена одной строки: файл → временный → сверка → на место; иначе файл не трогаем
swap() {  # $1 файл, $2 sed-скрипт, $3 ожидаемая разница строк
  f=$1; t="$f.release.$$"
  old=$(wc -c < "$f"); oldl=$(wc -l < "$f")
  sed "$2" "$f" > "$t" || { rm -f "$t"; die "sed не прошёл на $f"; }
  new=$(wc -c < "$t"); newl=$(wc -l < "$t"); d=$((new - old)); [ $d -lt 0 ] && d=$((-d))
  if [ $d -gt 500 ] || [ $((newl - oldl)) -ne "$3" ] || [ "$new" -eq 0 ]; then
    rm -f "$t"; die "$f: размер изменился на $d байт, строк $oldl → $newl — откат, файл не тронут"
  fi
  cat "$t" > "$f" && rm -f "$t"
  [ "$(wc -c < "$f")" -eq "$new" ] || die "$f: запись не сошлась по размеру"
}

# откат: файлы из *.release.bak (какие успели сделать), копии и временные *.release.$$ удаляются
restore() {
  [ -f "$APP.release.bak" ] && cat "$APP.release.bak" > $APP
  [ -f "$SW.release.bak" ] && cat "$SW.release.bak" > $SW
  rm -f "$APP.release.bak" "$SW.release.bak" "$APP.release.$$" "$SW.release.$$"
}
# прерывание (Ctrl-C, kill) посередине — тот же откат
trap 'rm -f "$APP.release.bak" "$SW.release.bak"; exit 130' INT TERM  # пока копии пишутся, файлы ещё не тронуты
cp $APP "$APP.release.bak" && cp $SW "$SW.release.bak" || { rm -f "$APP.release.bak" "$SW.release.bak"; die "не сделал резервные копии"; }
trap 'restore; echo "release.sh: прервано — откат, файлы прежние" >&2; exit 130' INT TERM
[ -n "$NOTE" ] && NOTE=" $NOTE"
NOTE=$(printf '%s' "$NOTE" | sed 's/[\\&|]/\\&/g')
( swap $APP "s|^const VERSION = '$A';\(.*\)\$|const VERSION = '$N';   // v$N$NOTE\\
// VERSION = '$A';\1|" 1 ) || { restore; exit 1; }
( swap $SW "s|^const VERSION = 'world-v$S';|const VERSION = 'world-v$N';|" 0 ) || { restore; exit 1; }

A2=$(sed -n "s/^const VERSION = '\([0-9]*\)';.*/\1/p" $APP)
S2=$(sed -n "s/^const VERSION = 'world-v\([0-9]*\)';.*/\1/p" $SW)
if [ "$A2" != "$N" ] || [ "$S2" != "$N" ]; then restore; die "после замены app $A2, sw $S2 вместо $N — откат"; fi
trap - INT TERM
rm -f "$APP.release.bak" "$SW.release.bak"
echo "$N"
echo "release.sh: $A → $N (origin/main $MAIN); обе строки заменены" >&2
