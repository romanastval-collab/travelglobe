#!/usr/bin/env bash
# Offline, no installs. A new output directory only.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
mkdir "$2"; OUT="$(cd "$2" && pwd)"
mkdir "$OUT/fixtures" "$OUT/results"
for v in control night-frost-guard night-packed-uniform sky-optical sky-safe; do
  python3 "$HERE/build_uniform.py" --source "$SRC" --destination "$OUT/fixtures/$v" --variant "$v" > "$OUT/results/build-$v.json"
done
node "$HERE/uniform_probe.cjs" "$OUT/fixtures" "$OUT/results/uniform-probe.json"
node --expose-gc "$HERE/sky_transitions.cjs" "$OUT/fixtures" "$OUT/results/sky-transitions.json"
python3 "$HERE/lighting_uniform.py" "$OUT/fixtures" "$OUT/results"
python3 "$HERE/sphere_uniform.py" "$OUT/fixtures" "$OUT/results"
python3 "$HERE/summarize.py" "$OUT/results" "$OUT/EVIDENCE.json"
echo 'Software-only gates completed; no device acceptance.'
