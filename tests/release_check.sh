#!/bin/sh
# W-167: release.sh во временной копии репозитория (свой origin — голый репозиторий в /tmp), без сети и браузера, ~2 с.
# Запуск: sh tests/release_check.sh  → «ok» и код 0
set -u
SRC=$(cd "$(dirname "$0")/.." && pwd)
T=$(mktemp -d /tmp/release_check.XXXXXX)
trap 'rm -rf "$T"' EXIT
fail() { echo "FAIL: $*"; exit 1; }
g() { git -c user.name=t -c user.email=t@t -c commit.gpgsign=false "$@"; }
ver() { sed -n "s/^const VERSION = '\([0-9]*\)';.*/\1/p" "$1/js/app.js"; }
swv() { sed -n "s/^const VERSION = 'world-v\([0-9]*\)';.*/\1/p" "$1/sw.js"; }

# копия рабочего дерева (с незакоммиченным release.sh) → origin.git (main) → рабочий клон W
mkdir "$T/src" && (cd "$SRC" && git ls-files -co --exclude-standard | grep -v '^img/\|^fonts/\|^icons/\|^data/' | tar cf - -T -) | (cd "$T/src" && tar xf -) || fail "копия"
(cd "$T/src" && g init -q -b main && g add -A && g commit -qm "v$(ver .) база") || fail "init"
g clone -q --bare "$T/src" "$T/origin.git" && g clone -q "$T/origin.git" "$T/W" || fail "clone"
export RELEASE_NOFETCH=1
M=$(ver "$T/W"); W="$T/W"
A0=$(wc -c < "$W/js/app.js"); S0=$(wc -c < "$W/sw.js"); L0=$(wc -l < "$W/js/app.js")

# 1. без аргумента: origin/main + 1, обе строки, старая — комментарием, размер почти тот же
out=$(cd "$W" && sh release.sh 2>/dev/null) || fail "release.sh без аргумента: код $?"
[ "$out" = $((M + 1)) ] || fail "напечатал '$out', ждали $((M + 1))"
[ "$(ver "$W")" = $((M + 1)) ] && [ "$(swv "$W")" = $((M + 1)) ] || fail "строки: app $(ver "$W"), sw $(swv "$W")"
grep -q "^// VERSION = '$M';" "$W/js/app.js" || fail "прежняя строка не стала комментарием"
[ "$(wc -l < "$W/js/app.js")" -eq $((L0 + 1)) ] || fail "app.js: строк не +1"
da=$(( $(wc -c < "$W/js/app.js") - A0 )); ds=$(( $(wc -c < "$W/sw.js") - S0 ))
[ $da -gt 0 ] && [ $da -le 500 ] && [ $ds -ge 0 ] && [ $ds -le 5 ] || fail "размер: app.js +$da, sw.js +$ds"
n=$(cd "$W" && git diff --numstat | awk '{print $3":"$1"+"$2"-"}' | tr '\n' ' ')
[ "$n" = "js/app.js:2+1- sw.js:1+1- " ] || fail "дифф не точечный: $n"
(cd "$W" && sh release.sh --check > /dev/null) || fail "--check после выпуска"

# 2. отказ на занятый номер: N <= main, и номер из git log origin/main
(cd "$W" && git checkout -q -- . && sh release.sh "$M" 2>/dev/null) && fail "принял занятый номер $M"
(cd "$W" && sh release.sh $((M - 5)) 2>/dev/null) && fail "принял номер меньше main"
[ "$(ver "$W")" = "$M" ] && [ "$(wc -c < "$W/js/app.js")" -eq "$A0" ] || fail "после отказа файл изменён"
# другой тред влил v(M+1) в main → у нас +1 даёт M+2, а явный M+1 — отказ
(cd "$W" && sh release.sh > /dev/null 2>&1 && g commit -qam "v$((M + 1)) чужой" && git push -q origin HEAD:main && git reset -q --hard HEAD~1 && git fetch -q origin) || fail "чужой выпуск"
(cd "$W" && sh release.sh $((M + 1)) 2>/dev/null) && fail "принял номер $((M + 1)), уже влитый в main"
out=$(cd "$W" && sh release.sh 2>/dev/null) && [ "$out" = $((M + 2)) ] || fail "после чужого выпуска ждали $((M + 2)), вышло '$out'"
(cd "$W" && git checkout -q -- .)

# 3. --check ловит несовпадение, номер не больше main и «как было в ветке»
(cd "$W" && sh release.sh --check > /dev/null) && fail "--check пропустил номер, равный main"
(cd "$W" && sh release.sh $((M + 3)) > /dev/null 2>&1 && sed "s/world-v$((M + 3))/world-v$((M + 4))/" sw.js > sw.tmp && cat sw.tmp > sw.js && rm sw.tmp)
(cd "$W" && sh release.sh --check > /dev/null) && fail "--check пропустил несовпадение app/sw"
(cd "$W" && git checkout -q -- .)

# 4. защита размера: если замена раздувает файл (>500 байт), откат и ошибка, файлы прежние
long=$(printf '%0600d' 0)
(cd "$W" && sh release.sh -m "$long" 2>/dev/null) && fail "принял правку больше 500 байт"
[ "$(wc -c < "$W/js/app.js")" -eq "$A0" ] && [ "$(wc -c < "$W/sw.js")" -eq "$S0" ] && [ "$(ver "$W")" = "$M" ] || fail "после отказа по размеру файлы не прежние"
[ -z "$(cd "$W" && git status --porcelain --ignored)" ] || fail "остались временные файлы: $(cd "$W" && git status --porcelain --ignored)"   # --ignored: *.release.* в .gitignore

# 5. номер с ведущим нулём (и слишком длинный) — отказ, файлы целы
(cd "$W" && sh release.sh "0$((M + 5))" 2>/dev/null) && fail "принял номер с ведущим нулём 0$((M + 5))"
(cd "$W" && sh release.sh 1234567 2>/dev/null) && fail "принял номер длиннее 6 цифр"
[ "$(wc -c < "$W/js/app.js")" -eq "$A0" ] && [ "$(wc -c < "$W/sw.js")" -eq "$S0" ] && [ "$(ver "$W")" = "$M" ] && [ -z "$(cd "$W" && git status --porcelain --ignored)" ] || fail "после отказа по номеру файлы не прежние"
echo ok
