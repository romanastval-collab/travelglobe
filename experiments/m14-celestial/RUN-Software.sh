#!/usr/bin/env bash
# No network installs. Work only in a new directory.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
OUT="$2"
mkdir "$OUT"
OUT="$(cd "$OUT" && pwd)"
mkdir "$OUT/fixtures" "$OUT/results"
for v in control comet-tail comet-cache sky-depth sky-occlusion halo-density halo-shell halo-cache night-light night-balanced; do
  python3 "$HERE/build.py" --source "$SRC" --destination "$OUT/fixtures/$v" --variant "$v" > "$OUT/build-$v.json"
done
python3 "$HERE/raster_run.py" "$OUT/fixtures" "$OUT/results"
python3 "$HERE/shader.py" "$OUT/fixtures" "$OUT/results"
blender -b -t 2 -noaudio --factory-startup --python "$HERE/blender_reference.py" -- "$OUT/results"
test -f "$OUT/results/blender.json"
echo 'Software-only evidence. No hardware FPS/RSS/startup/WebGL acceptance.'
