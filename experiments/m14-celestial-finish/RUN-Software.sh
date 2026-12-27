#!/usr/bin/env bash
# No network installs. Use a fresh output folder and pinned M12k inputs.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
mkdir "$2"; OUT="$(cd "$2" && pwd)"
mkdir "$OUT/fixtures" "$OUT/results"
for v in control comet-premium sky-premium halo-premium comet-silk comet-silk-cache sky-hierarchy sky-hierarchy-occlusion halo-pearl night-premium night-frost-guard review-only; do
  python3 "$HERE/build_finish.py" --source "$SRC" --destination "$OUT/fixtures/$v" --variant "$v" > "$OUT/build-$v.json"
done
for i in 0 1 2 3; do
  for job in motion fixed sky halo occlusion combined; do
    node --expose-gc "$HERE/raster_finish.cjs" "$OUT/fixtures" "$OUT/results" "$i" "$job"
  done
done
for v in night-premium night-frost-guard; do python3 "$HERE/lighting_stress.py" "$OUT/fixtures" "$OUT/results" "$v"; done
python3 "$HERE/review_sphere.py" "$OUT/fixtures" "$OUT/results"
python3 "$HERE/review_motion.py" "$OUT/results" "$OUT/fixtures/control" "$OUT/Review.html"
python3 "$HERE/summarize.py" "$OUT/results" "$OUT/EVIDENCE.json"
echo 'Software-only visual finishing -- no device acceptance.'
