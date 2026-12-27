#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
[[ $# == 1 ]] || { echo 'Usage: bash RUN-One-Mac.command camera-only|sky-safe|halo-pearl|night-packed-uniform|route-clarity'; exit 2; }
[[ "$(uname -s)" == Darwin && "$(uname -m)" == arm64 ]] || { echo 'Physical arm64 Mac needed.'; exit 1; }
KIT="${M12K_KIT:-$HOME/Downloads/Travel-Lights-M12k-Mac-QA/Mac-QA}"
if [[ ! -x "$KIT/.venv/bin/python" || ! -d "$KIT/preview" ]]; then
 for candidate in "$HOME"/Downloads/Travel-Lights-M12k-Mac-QA*/Mac-QA "$HOME"/Downloads/Travel-Lights-M12k*/Mac-QA; do
  if [[ -x "$candidate/.venv/bin/python" && -d "$candidate/preview" ]]; then KIT="$candidate"; break; fi
 done
fi
PY="$KIT/.venv/bin/python"
[[ -x "$PY" && -d "$KIT/preview" ]] || { echo 'Existing M12k kit/.venv missing; no automatic installation.'; exit 1; }
DEST="$HOME/Documents/ChatGPT/Travel Lights"; mkdir -p "$DEST"
OUT="$(mktemp -d "$DEST/M15-device-handoff-XXXXXXXX")"
echo "Results: $OUT/results"
"$PY" -B "$HERE/run_mac_pair.py" --kit "$KIT" --output "$OUT/results" --variant "$1"
