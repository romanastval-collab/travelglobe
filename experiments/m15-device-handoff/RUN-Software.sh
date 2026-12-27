#!/bin/bash
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
[[ $# == 3 ]] || { echo 'Usage: bash RUN-Software.sh /path/to/preview /path/to/historical-M14b-results.zip /new/path/to/report.json'; exit 2; }
python3 -B "$HERE/test_handoff.py" --source "$1" --historical-zip "$2" --out "$3"
