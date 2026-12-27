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
OUT="$(mktemp -d "$HOME/Downloads/Travel-Lights-M14b-Mac-XXXXXXXX")"
echo "M14b: полный A/B контроль ↔ кандидат, без Main и активации. Результаты: $OUT"
"$PY" "$HERE/runner.py" --source "$KIT/preview" --variant control --output-dir "$OUT"
"$PY" "$HERE/runner.py" --source "$KIT/preview" --variant fast --output-dir "$OUT"
controls=("$OUT"/M14b-control-*/report.json); candidates=("$OUT"/M14b-fast-*/report.json)
[[ ${#controls[@]} -eq 1 && ${#candidates[@]} -eq 1 ]]
"$PY" "$HERE/compare.py" "${controls[0]}" "${candidates[0]}" "$OUT/AB-VERDICT.json"
"$PY" - "$OUT" <<'PY'
from pathlib import Path
import sys,zipfile
p=Path(sys.argv[1]);out=p.with_suffix('.zip')
with zipfile.ZipFile(out,'x',zipfile.ZIP_DEFLATED) as z:
 for f in p.rglob('*'):
  if f.is_file() and f.suffix!='.zip':z.write(f,f.relative_to(p))
print('RESULT ZIP:',out)
PY
