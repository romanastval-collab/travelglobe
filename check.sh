#!/bin/sh
# Проверка перед публикацией: синтаксис модулей и JSON. Запуск: sh check.sh
set -e
for f in js/*.js sw.js; do node --input-type=module --check < "$f" || { echo "Ошибка в $f"; exit 1; }; done
for f in data/*.json manifest*.webmanifest; do node -e "JSON.parse(require('fs').readFileSync('$f','utf8'))"; done
# личные файлы: в корне — только белый список, в data/ только справочники, картинки только из img/ и icons/
# W-167: release.sh в корне — номер версии при вливании в main
# v347 (было v330 в ветке): генератор контуров спорных земель tools/geo/*.py — в белом списке, как tools/relief
bad=$(git ls-files 2>/dev/null | grep -Ev '^(data/(catalog|borders-lo|borders-hi|capitals|population|area|popular-cities)\.json|(img|icons|fonts|js|css)/[^/]+|img/(fv[2-4]?|pk)/[^/]+|data/geo/[^/]+\.json|img/flags-svg/(LICENSE|(4x3|1x1)/[a-z]{2}\.(svg|webp))|tests/[^/]+|tests/fixtures/[^/]+\.json|tools/(relief|geo)/[^/]+\.py|\.github/workflows/[^/]+\.yml|index\.html|sw\.js|manifest(-light|-globe|-globe-light)?\.webmanifest|README\.md|DESIGN\.md|check\.sh|release\.sh|\.gitignore|\.nojekyll)$' || true)
pics=$(git ls-files 2>/dev/null | grep -Ei '\.(jpe?g|heic|png|webp)$' | grep -Ev '^(img|icons)/' || true)
if [ -n "$bad$pics" ]; then echo "Личные или лишние файлы в репозитории:"; echo "$bad $pics"; exit 1; fi
# v68: поиск (js/geo.js) на записанных ответах tests/fixtures — без сети, ~2 с
python3 tests/search_check.py > /dev/null || { python3 tests/search_check.py | grep -v '^ok'; exit 1; }
# v90: столицы (data/capitals.json) — запись у каждой страны каталога, точка в своём контуре; без сети, <1 с
python3 tests/capitals_check.py > /dev/null || { python3 tests/capitals_check.py | grep -v '^ok'; exit 1; }
# v201: формат поездок города (city.trips): старая копия открывается, trips переживают экспорт → импорт; без браузера, <1 с
node tests/store_check.mjs > /dev/null || { node tests/store_check.mjs; exit 1; }
# v229: sw.js не пустой, номер кэша совпадает с VERSION в js/app.js (в v228 sw.js случайно ушёл пустым)
A=$(sed -n "s/^const VERSION = '\([0-9]*\)';.*/\1/p" js/app.js); S=$(sed -n "s/^const VERSION = 'world-v\([0-9]*\)';.*/\1/p" sw.js)
[ -n "$A" ] && [ "$A" = "$S" ] && [ "$(wc -l < sw.js)" -gt 40 ] || { echo "sw.js: пустой или версия не совпадает (app $A, sw $S)"; exit 1; }
# v232 (S-036): связи модулей — каждое импортируемое имя есть в export, файлы импортов существуют (опечатка = вечная заставка); <1 с
node tests/imports_check.mjs > /dev/null || { node tests/imports_check.mjs | grep -v '^ok'; exit 1; }
# v232 (S-036): каждый js/css из index.html и из js/, css/ есть в SHELL sw.js; файлы SHELL и MEDIA существуют; <1 с
node tests/shell_check.mjs > /dev/null || { node tests/shell_check.mjs | grep -v '^ok'; exit 1; }
# v233: флаги — для каждой страны каталога оба файла (4x3 списки, 1x1 пины), FLAG_RASTER в js/globe.js и sw.js один; <1 с
node tests/flags_check.mjs > /dev/null || { node tests/flags_check.mjs | grep -v '^ok'; exit 1; }
# v234: маршруты «Шёлк» — токены T.silk, цвет rt у 8 цветов, перекраска по «Маршрутам», без shadowBlur, кэш градиента; <1 с
node tests/silk_check.mjs > /dev/null || { node tests/silk_check.mjs; exit 1; }
# v232 (страховка от v228): js/*.js, css/*.css и sw.js не уменьшились больше чем вдвое против последнего коммита (HEAD)
if git rev-parse --verify -q HEAD > /dev/null 2>&1; then
  for f in js/*.js css/*.css sw.js; do
    o=$(git cat-file -s "HEAD:$f" 2>/dev/null || echo 0); n=$(wc -c < "$f")
    if [ "$o" -gt 0 ] && [ $((n * 2)) -lt "$o" ]; then echo "$f уменьшился больше чем вдвое: было $o байт, стало $n"; exit 1; fi
  done
fi
node --test tests/browser_regression_check.mjs > /dev/null || { node --test tests/browser_regression_check.mjs; exit 1; }
echo "ok"
