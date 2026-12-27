#!/usr/bin/env bash
# Requires the same locally installed tools as m14-celestial. No installs.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
mkdir "$2"
OUT="$(cd "$2" && pwd)"
mkdir "$OUT/fixtures" "$OUT/results"
for v in control comet-premium sky-premium halo-premium night-premium integrated-review-only; do
  python3 "$HERE/build.py" --source "$SRC" --destination "$OUT/fixtures/$v" --variant "$v" > "$OUT/build-$v.json"
done
for v in comet-cache sky-occlusion halo-cache night-balanced; do
  python3 "$HERE/../m14-celestial/build.py" --source "$SRC" --destination "$OUT/fixtures/$v" --variant "$v" > "$OUT/build-$v.json"
done
for i in 0 1 2 3; do
  for job in comet-native sky halo-premium; do
    node --expose-gc "$HERE/raster.cjs" "$OUT/fixtures" "$OUT/results" "$i" "$job"
  done
done
python3 "$HERE/shader.py" "$OUT/fixtures" "$OUT/results"
python3 "$HERE/summarize.py" "$OUT/results" "$OUT/EVIDENCE.json"
echo 'Software-only evidence; not browser, hardware or acceptance.'
