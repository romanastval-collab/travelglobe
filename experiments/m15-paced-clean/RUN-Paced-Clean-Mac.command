#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo 'Physical arm64 Mac required. No software substitute.'; exit 1; }
KIT="${M12K_KIT:-$HOME/Downloads/Travel-Lights-M12k-Mac-QA/Mac-QA}"
if [[ ! -x "$KIT/.venv/bin/python" || ! -d "$KIT/preview" ]]; then
 for candidate in "$HOME"/Downloads/Travel-Lights-M12k-Mac-QA*/Mac-QA "$HOME"/Downloads/Travel-Lights-M12k*/Mac-QA; do
  if [[ -x "$candidate/.venv/bin/python" && -d "$candidate/preview" ]]; then KIT="$candidate"; break; fi
 done
fi
PY="$KIT/.venv/bin/python"
[[ -x "$PY" && -d "$KIT/preview" ]] || { echo 'Existing M12k kit / .venv not found. Nothing installed.'; exit 1; }
DEST="$HOME/Documents/ChatGPT/Travel Lights"; mkdir -p "$DEST"
OUT="$(mktemp -d "$DEST/M15-paced-clean-XXXXXXXX")"
echo "One short pair only. Results: $OUT/results"
"$PY" -B "$HERE/short_mac.py" --kit "$KIT" --output "$OUT/results"
