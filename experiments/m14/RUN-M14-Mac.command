#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KIT="${M12K_KIT:-$HOME/Downloads/Travel-Lights-M12k-Mac-QA/Mac-QA}"
# Reuse the already downloaded textures and Python environment; no downloads.
if [[ ! -x "$KIT/.venv/bin/python" || ! -d "$KIT/preview" ]]; then
  for candidate in "$HOME"/Downloads/Travel-Lights-M12k-Mac-QA*/Mac-QA "$HOME"/Downloads/Travel-Lights-M12k*/Mac-QA; do
    if [[ -x "$candidate/.venv/bin/python" && -d "$candidate/preview" ]]; then KIT="$candidate"; break; fi
  done
fi
PY="$KIT/.venv/bin/python"
if [[ ! -x "$PY" || ! -d "$KIT/preview" ]]; then
  printf '%s\n' "Не найден исходный комплект M12k в Downloads." 'Нужны папки preview и .venv из ранее запущенного M12k. Ничего не установлено.'
  exit 1
fi
printf '%s\n' 'M14: комплексная проверка M12k на Apple M4. Оставьте тестовое окно Chrome на переднем плане, не сворачивайте.' 'Результат ZIP появится в Downloads. Изображения и зависимости повторно не скачиваются.'
"$PY" "$HERE/run-m14.py" --source "$KIT/preview" "$@"
