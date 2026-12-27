# M15 Paced Safari — isolated experiment, 28 December 2026

Parent: d2d5972aa0de3028e3c2b78d19ba54e6f5f01348 (Paced Clean iPhone QA).
Physical iPhone preliminary result: Safari foreground 60.030015 FPS, 121 rAF callbacks, DPR3, CSS 393×695; online, secure, focused. Existing test storage/control was detected; scheduler.postTask was not supported. No globe A/B results, no native memory measurement.

The new opt-in `m15portable=1` enables MessageChannel only when native scheduler.postTask is absent and AbortController is available. It does not install a global shim. The task finishes/cleans both ports on completion, error or cancellation. Existing hidden boot eligibility, FIFO 1-stripe job, native scheduler path, context-loss abort and raw pixel/rendering paths remain intact. The old timer fallback is explicit failure evidence. Do not interpret channel availability as proof of frame cadence or latency.

Build from the exact downloaded M12k QA preview and known private HTTPS origins:
```sh
python3 -B experiments/m15-portable-paced/build_mobile.py --source "$M12K_PREVIEW" --out "$TEMP_PAIR" --control-origin "$CONTROL" --candidate-origin "$CANDIDATE" --authorized-private-host "$CONTROL_HOST" --authorized-private-host "$CANDIDATE_HOST"
```
Each root is an untimed preflight only, with actual portable task execution, immediate abort proof, foreground rAF, native DPR3, empty app storage and no prior service worker registrations/caches. The app is isolated in /app/index.html and uses its original relative SW and asset paths. Two distinct owner-only HTTPS origins, no real user data. No changes to main, feature or active runtime. Private test deployment is not activation or release.

User opens control root in actual iPhone Safari, presses "Проверить Safari" then "Начать тестирование"; after startup press "QA · Продолжить" and follow phase instructions, save JSON for each arm. The candidate path is evaluated from actual backend in the native receipt's start marks; no fake scheduler support. Three profiles and 3 offline WebGL restores per arm, unchanged startup/FCP/interval/motion/pixel/pose criteria. Missing JS heap or independent device memory/footprint is not accepted; full visual review is external. Do not repeat after failure without a new diagnosis. No Mac A/B until mobile report.

Tests: 27 software-level backend, cancellation, gating, original FIFO, native backend, unchanged pump/strip and context lifecycle checks; 16 synthetic evidence checks. Actual physical Safari capability, startup, frame cadence, WebGL, quality, and memory not yet measured for Paced Safari.
```sh
python3 -B experiments/m15-portable-paced/derive.py /tmp/pinned-paced-fields.js
node experiments/m15-portable-paced/test_portable.mjs /tmp/pinned-paced-fields.js /tmp/original-paced-fields.js
python3 -B experiments/m15-portable-paced/test_review.py "$TEMP_PAIR/PORTABLE-FIXTURES.json"
python3 -B experiments/m15-portable-paced/review.py --fixtures "$TEMP_PAIR/PORTABLE-FIXTURES.json" --control "$CONTROL_REPORT" --candidate "$CANDIDATE_REPORT" --out "$PAIR_REPORT"
```
