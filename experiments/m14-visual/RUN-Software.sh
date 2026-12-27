#!/usr/bin/env bash
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source=$(cd "${1:?Usage: bash RUN-Software.sh /path/to/verified/M12k/Mac-QA/preview [new-result.json]}" && pwd)
tmp=$(mktemp -d);trap 'rm -rf "$tmp"' EXIT
# No packages fetched or installed; require the CPU Canvas backend available in current environment.
node -e "require('@napi-rs/canvas')" || { echo 'Optional local @napi-rs/canvas unavailable; no raster verification.' >&2; exit 1; }
for v in control motion-safe comet-polish route-clarity camera-only; do
  python3 -B "$here/build_visual.py" --source "$source" --destination "$tmp/$v" --variant "$v"
done
python3 -B "$here/test_proofs.py"
if [[ $# -ge 2 ]]; then node "$here/raster_checks.cjs" "$tmp" "$2"; else node "$here/raster_checks.cjs" "$tmp"; fi
