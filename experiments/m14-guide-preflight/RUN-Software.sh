#!/usr/bin/env bash
# Read-only source and Git object checkout, new output only; no installs.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
SRC="$(cd "$1" && pwd)"
REPO="$(cd "$2" && pwd)"
PIN=aa8d9bf240b29b3f4bc982a0544377c9fc7c7764
[[ "$(git -C "$REPO" rev-parse "$PIN")" == "$PIN" ]]
mkdir "$3"; OUT="$(cd "$3" && pwd)"
mkdir "$OUT/fixtures"
for v in control sky-safe; do
 python3 "$HERE/../m14-celestial-uniform/build_uniform.py" --source "$SRC" --variant "$v" --destination "$OUT/fixtures/$v" > "$OUT/build-$v.json"
done
M="$OUT/fixtures/main-v411"
mkdir -p "$M/js" "$M/css"
# Snapshot exact blobs from known commit. Never switch/reset/change checkout.
for rel in index.html js/app.js js/sky401.js js/globe.js js/fields.js js/theme.js css/sky401.css css/sky396.css css/app.css sw.js; do
 git -C "$REPO" show "$PIN:$rel" > "$M/$rel"
 [[ "$(git hash-object "$M/$rel")" == "$(git -C "$REPO" rev-parse "$PIN:$rel")" ]]
done
cmp "$M/css/sky401.css" "$SRC/css/sky401.css"
cmp "$M/css/sky396.css" "$SRC/css/sky396.css"
node "$HERE/guide_probe.cjs" "$OUT/fixtures" "$OUT/guide-probe.json"
python3 "$HERE/integration_context.py" --source "$SRC" --upstream "$M" > "$OUT/context-audit.json"
