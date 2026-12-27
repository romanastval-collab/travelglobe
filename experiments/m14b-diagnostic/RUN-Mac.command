#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
KIT="${M12K_KIT:-$HOME/Downloads/Travel-Lights-M12k-Mac-QA/Mac-QA}"
if [[ ! -x "$KIT/.venv/bin/python" || ! -d "$KIT/preview" ]]; then
 for candidate in "$HOME"/Downloads/Travel-Lights-M12k-Mac-QA*/Mac-QA "$HOME"/Downloads/Travel-Lights-M12k*/Mac-QA; do
  if [[ -x "$candidate/.venv/bin/python" && -d "$candidate/preview" ]]; then KIT="$candidate"; break; fi
 done
fi
PY="$KIT/.venv/bin/python"
[[ -x "$PY" && -d "$KIT/preview" ]] || { echo 'Не найден ранее скачанный комплект M12k с .venv и preview. Ничего не скачиваю.'; exit 1; }
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo 'Нужен физический Mac arm64.'; exit 1; }
DEST="$HOME/Documents/ChatGPT/Travel Lights"
mkdir -p "$DEST"
OUT="$(mktemp -d "$DEST/M14b-diagnostic-XXXXXXXX")"
echo "Результаты: $OUT"
"$PY" -B "$HERE/run.py" --source "$KIT/preview" --output-dir "$OUT/results"
