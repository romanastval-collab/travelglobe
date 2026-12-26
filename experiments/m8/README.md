# M8 — hard performance gate, exact renderer work avoidance

## Isolation and recovery
- Base: visual source M7 `fd6f829b064fde0928ad73674aa4fb29e1317051`, built M7 `26c826bb2b6cbfb61d8dbcc59fd4ab77928724ac`.
- Verified immutable checkpoint ref `checkpoint/world-visual-m7-fd6f829`.
- Main v403: `72208acb07a99c9d3b98cade517474570b3992aa`, already an ancestor of M7 so no new Main content was needed. Do not edit Main.
- M8 is an isolated source experiment and separate materialized test preview. No production deployment. Default visual design stays M6 A; all M7/M8 flags remain optional. Candidate is **BLOCKED** by performance gate, not promoted.

## Candidates
- `m8perf=1`: reuse the exact same-size atmosphere canvas on geometry updates, clearing full pixel backing store and preserving Canvas2D state. Avoid resetting width/height on zoom. Use conservative squared-distance star culling outside softness intervals; preserve original math at edges. Skip unchanged tile lookup texture uploads; use texSubImage2D on changed bytes, preserve texture units and reset cached bytes for every WebGL init. No reduction of resolution/mesh/texture detail, no new texture or frame rate cap.
- `m8ocean=1`: prewarm the existing 4096x4096 L2 atlas only if existing 7x9 view/prefetch ring sampling finds L2 content at idle k>=6. Keep original fetch threshold k>=8 and L2 blend from k16. Existing place/alloc path for moving and actual requested blocks remains. In open water, avoid allocating 64 MiB (minus original 4-byte placeholder). Warm-up is preserved on land. Still optional until high zoom gestures on device are verified.
- Combined with `m7early=1&m6visual=C` in installed/restore/cache tests; no new music, assets or user data.

## Exact diagnostics (Chromium requested SwiftShader, 393x852, DPR1)
- Raw atmosphere and sky RGBA bytes equal A/B/A after readback warm-up at 3 fixed poses. Earlier first-read A/A mismatches motivated the controlled warm-up; no unsupported exactness across all render backends.
- Both tile lookup textures read back exactly equal to CPU arrays at k=1,2.1,1.1. Base and full relief reference hashes match startup, same-tab reload, fresh offline, and forced context restoration. First installed run omits GPU readback to avoid contaminating teardown timing.
- 24 stillIntro fixture scenarios passed (A/C/C-light), 63 comet geometry paths, and 100000 transition draws with correct stationary weights (35034,45075,19891; no consecutive repeat).
- Estimated GPU texture payload (not total memory, actual driver accounting, CPU or canvas memory): at ocean center -145,-35, k6.5, 42.67 MiB with selector, 106.67 MiB control, saving exactly 67,108,860 bytes. L2 drops at k1, prewarms at 15,45 k6.5; no L2 block requested before k8. Same diagnostic peak payload A/B for each measured interaction scene, including 122.67 MiB in zoom-tiles.
- Work counts (different sample lengths, not a timing speedup): control made 2 tile definitions per observed draw (52,22,16; 90 total). Candidate 0 redefinitions during measured windows; six sub-image updates in zoom-halo. Control 24 background dimension resets during zoom windows vs candidate 0. Initial upload before measurement and genuine table changes still happen.

## Startup with installed SW (all M8 flags and early packed height)
| Scenario | Base (s) | Full relief (s) | Intro end (s) |
|---|---:|---:|---:|
| Installed first | 3.301 | 3.814 | 5.382 |
| Same-tab repeat | 8.136 | 11.416 | 11.374 |
| Fresh offline | 1.688 | 1.761 | 3.797 |

All listed packed relief and borders transfers 0; two packed-height resource entries due to preload/early fetch, not demonstrated duplicate network transfers. The full hashes match on repeat and offline. Same-tab revisit is still unreliable; M6 renderer-teardown trace remains the most relevant diagnosis, no force loss at pagehide.

## Frame timing: do not claim a speed win
Real app renderer was driven directly in rAF at fixed step=1 and DPR1, with A/B/B/A order. Some app-loop draws overlapped. Host/software GPU had enormous frame intervals even in A; n=2–11 per run, so no stable speed inference. All raw data, including outliers, preserved in perf-results.json. Candidate did less GPU API work without new memory, but it does not pass frame or repeat startup targets. A/B render pixel control passed; this is not physical iPhone certification.

## Promotion rules
`gate.py` returns nonzero for the present results. Provisional 60 Hz device gates: p95 <=18.5 ms, <=1% >25 ms, zero >50 ms in measured interaction windows, no p95 regression >1 ms vs the control, min 120 samples per variant per scene, no increased estimated texture peak, native fixed-resolution comparison, same pixel buffers. Main texture and full relief <=3 s from navigation including installed first, same-tab and offline. Real Apple device and release QA still required. Frame timing on actual hardware must use the app-loop driver; physical device memory/thermal, 120 Hz, actual touch gestures, all modes and fallback must be checked before approval. Do not sacrifice quality just to pass the gate.

## Reproduce
```bash
python experiments/overview/build_packed_height.py
python experiments/m8/build_preview.py /new/isolated/m8-preview
CHROME_PATH=/path/to/chromium MODE=perf DPR=1 python -u experiments/m8/probe.py /new/isolated/m8-preview
CHROME_PATH=/path/to/chromium MODE=memory DPR=1 python -u experiments/m8/probe.py /new/isolated/m8-preview
CHROME_PATH=/path/to/chromium MODE=cache DPR=1 python -u experiments/m8/probe.py /new/isolated/m8-preview
python experiments/m8/gate.py .baseline-out/m8/perf-1.json --cache .baseline-out/m8/cache-1.json
node experiments/m6/handoff_test.mjs /new/isolated/m8-preview/js/app.js
```
For a future hardware benchmark (not yet run), use `GPU=native DRIVER=loop DPR=3 FRAME_DURATION_MS=4000 CHROME_PATH=/path/to/native/chrome`; verify reported renderer is actual hardware. Never label software emulation as iPhone. The physical-device run and full release suite are pending.
