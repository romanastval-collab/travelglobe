#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KIT="${M12K_KIT:-$HOME/Downloads/Travel-Lights-M12k-Mac-QA/Mac-QA}"
PY="$KIT/.venv/bin/python"
if [[ ! -x "$PY" || ! -d "$KIT/preview" ]]; then
  printf '%s\n' "Не найден первоначальный комплект M12k: $KIT" 'Укажите его путь через M12K_KIT. Ничего не установлено.'
  exit 1
fi
"$PY" "$HERE/run-m13c.py" --source "$KIT/preview" --pairs 3 --poses --restore-cycles 3 --motion-ms 5000 "$@"
