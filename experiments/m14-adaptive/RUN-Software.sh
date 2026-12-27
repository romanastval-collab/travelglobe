#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source=$(cd "${1:?Usage: bash RUN-Software.sh /path/to/verified/M12k/Mac-QA/preview [new-result-folder]}" && pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
out=${2:-$tmp/results};mkdir "$out"
node -e "require('@napi-rs/canvas')" || { echo 'Local @napi-rs/canvas unavailable; no raster verification.' >&2; exit 1; }
for v in control sample-clean route-reuse river-cull trace fast-trace; do
  python3 -B "$here/build.py" --source "$source" --destination "$tmp/$v" --variant "$v" > "$out/build-$v.json"
done
python3 -B "$here/test_trace.py"
node "$here/probe_model.cjs" "$tmp/control" "$tmp/sample-clean" "$out/probe.json"
node "$here/route_raster.cjs" "$tmp/control" "$tmp/route-reuse" "$out/routes.json"
node "$here/river_raster.cjs" "$tmp/control" "$tmp/river-cull" "$out/rivers.json"
printf '\nSoftware checks: not hardware QA or acceptance.\n'
