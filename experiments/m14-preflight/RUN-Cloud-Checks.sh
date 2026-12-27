#!/usr/bin/env bash
# Read-only software checks. No browser, package installation or deployment.
set -euo pipefail
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
source=$(cd "${1:?Usage: bash RUN-Cloud-Checks.sh /path/to/verified/M12k/Mac-QA/preview}" && pwd)
python3 -B "$here/assets.py" "$source"
node "$here/cache_model.cjs" "$source"
node "$here/handoff_model.cjs" "$source"
node "$source/tests/comets401.mjs"
node "$source/tests/sky401_camera.mjs"
python3 -B "$here/../m14b/test_patch.py" --source "$source"
python3 -B "$here/../m14b-diagnostic/test_run.py"
python3 -B "$here/test_visual_flags.py"
printf '\nCloud checks complete: not hardware QA or acceptance.\n'
