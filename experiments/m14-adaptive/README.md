# M14 — adaptive-resolution diagnosis and exact-pixel work reduction

27 December 2026. Parent checkpoint `3faab31fe873a5db718cc7ac8e945209bd76194a`. These are **QA tools and independent experimental derivatives only**. Never activate, deploy or merge into the live app from these results. M12k frozen and active, M14b not accepted; no M14c startup candidate created. Main and graphics feature branch unchanged. No edits to the actual runtime files in the repository. No setting, texture, shader, resolution cap, rendering budget or original acceptance gate weakened. Native Mac/iPhone QA deferred.

## Historical evidence: why 28 captures were degraded

`inspect_history.py` verifies original SHA-256 for all 116 archived scene PNGs, reads the actual `scenes.json` (four runs), and separates state before/after navigation. All four scene suites reported 14/14, but 28 of 112 normal (non-injected fault) captures had smaller `step`. **12 before the first reload and 16 afterwards.**

| Run | First captured .83 | First captured .67 | Already .5 before reload |
|---|---|---|---|
| control 1 | country, frame 173 | return, 216 | internal deselect, 285; early Back 470 |
| fast 1 | Plans, 106 | return, 218 | internal deselect, 318; early Back 366 |
| control 2 | country, 174 | return, 217 | internal deselect, 286; early Back 471 |
| fast 2 | Plans, 106 | return, 219 | internal deselect, 317; early Back 365 |

All landscape, portrait, skip and reduced-motion captures (4 × 4) recorded .5 after the first reload. This **is not evidence that orientation or reduced motion caused new reductions**. Those runs were already at .5. The first captured state is not the exact transition instant. The control reported 6/28 low-step normal captures per run, fast 8/28, not a causal comparison.

Exact current source explains persistence: `app.js` `stepProbe` averages 60 qualifying inter-render intervals. Only moving (not pure auto), ready fields, dt in `(0,100]`, and no *current* pumped strips or jobs count. Mean >20ms calls next `GSTEP`: 1 → .83 → .67 → .5. Otherwise one-time probe marks done. `fields.js setStep` writes `world-gstep` to **sessionStorage**, constructor reads it on same-tab reload (>0.4 and <1). There is **no upward branch**, even after fast frames return; new storage starts at 1. This is source-level persistence plus actual archived chronology, not a recorded historical storage read. DPR3 viewport 1179×2556: native 3,013,524 field pixels; .83 = 979×2121, .67 = 790×1713, .5 = 590×1278, roughly 25% of native pixel count, 50% per dimension. PNG stays native size; pins/labels not subject to this specific field scale.

Why the first 60-frame average crossed 20ms **not established**. Archive omitted actual per-frame/decision timestamps and current storage reads. Earlier separate Mac runs saw ~33.3ms callbacks; later 60Hz recovered, so do not ascribe all 28 cases to system 30Hz, GPU, texture upload, sheet motion or a specific regression without trace. Original `moving` also includes sheet animation, intro, curvature and camera; probe samples span different scene workloads. The existing >100ms interval exclusion and one-time probe are existing behavior, not evidence that no long stall occurred.

## Diagnostic and independent candidates

### `sample-clean` — evidence-led measurement correction for review only

Exact original model reveals that `stepProbe.last` is the prior **render** timestamp, not necessarily prior loop callback. First render after a short idle/non-render span <=100ms or after previous upload can inflate the next sample. Candidate measures only consecutive loop renders whose previous and current frame were eligible, and ignores hidden motion (no new timer, event, forced frame or resolution resize). The 60-sample count, >20ms downshift, minimum .5, stored factor, disqualification of >100ms and one-time `done` remain; **no automatic upshift and no adaptation disabled**.

8 exact-source synthetic comparisons: continuous 60Hz stays 1; actual consecutive 30Hz and alternating 16.7/33.3ms all reach .5; slow segments still reduce. Idle gaps and prior-upload examples dropped baseline to .67 but candidate stayed 1. Intentionally sparse render example also stays 1 with **zero eligible samples**; this is a critical caution, NOT a pass: if skipping indicates true motion problems rather than intentional sparse draws, candidate may under-detect regression and must NOT be promoted. Queued work and >100ms exclusions retain original behavior. Separate exact constructor/setter models confirm both variants read stored .5 on reload and never ascend; fresh storage 1. No claim any synthetic scenario was the historical cause.

No forced clearing of the user's storage and no speculative restoration of full buffer. Jump from .5 to 1 roughly quadruples field pixels, could stall GPU/resize and increase memory. First get actual cadence and reconstruct decision windows. A later bounded hysteretic restoration must be tested separately with native actual motion/restore FPS, p95/p99, RSS and no flicker; a high-resolution idle screenshot alone is insufficient. Until hardware evidence, keep M12k with existing safety adaptation.

### `route-reuse` — work reduction with unchanged pixels

Four approved styles Silk, Thread, Glow, Dash: within one route draw build same current Canvas path only once, then use unchanged stroke passes. No new cache, memory allocation for Path2D, color, width, dash, gradient, occlusion, map seam rule or pass count. 96 native CPU Canvas raster pairs = four styles × eight geometry/background/clip cases × DPR 1/2/3. All raw RGBA hashes identical, extra subsequent stroke hash and context state identical. Four 50-route stress pairs also exact. Path builds 150→50 Silk (−66.7%), 100→50 Thread/Dash (−50%), 250→50 Glow (−80%); identical stroke counts; line command counts in evidence. These are counts of path constructions, not physical CPU time or FPS. Real app routes and Safari/Metal must match hardware native pixel and cadence gates.

### `river-cull` — dense pin / river clipping

In detailed view, grouping river exclusion circles around pins: conservatively reject clearly separated x/y axis bounds before `Math.hypot`, retaining exact original strict comparison near boundary. No extra clip, draw, cache, layer, marker hitbox or change to approved river/terrain design. 32 actual CPU raster pairs including empty, one, tangent/near-tangent, tip, card, out-of-bounds, dense and clustered, DPR1/3, all raw pixel hashes and clip/draw counts equal. Synthetic 300 spread pins: `hypot` 38,909→436 (−98.88%), 7 clips, 1 river draw both. Not measured performance on actual map/GPU; extra comparisons may have costs. Compare high-zoom country and dense-pin gestures on Mac/iPhone before acceptance, retain prior exact raster and all quality gates. The user-facing card/flags/markers are not redesigned; optional flag coverage remains separate.

## Reproduction (software)

`bash experiments/m14-adaptive/RUN-Software.sh /absolute/path/to/M12k/Mac-QA/preview /new/results` uses existing Python, Node and local `@napi-rs/canvas`, no install/network. Verifies all 248 files of each input, builds independent disposable fixtures, runs exact-source model / trace helper tests and CPU raster hashes. `inspect_history.py /path/to/Travel-Lights-M14b-QA-20261227-results.zip --out /new/history.json` reads supplied archive directly (no app data). `EVIDENCE.json` is compact evidence, not screenshots. Original 14 checks and new strict scene pixel/region/splash evidence from prior checkpoint still required. CPU software canvas is not Chrome, Metal or Safari; no measured FPS, native memory or actual WebGL result. No code above has been activated.

## Next physical action (not another full A/B)

Existing M14b startup crossover d8189c6 remains intact. For the **separate visual-quality adaptation** problem, on Mac M4 use existing M12k kit Python venv and isolated temporary repository checkout:
```
/path/to/Mac-QA/.venv/bin/python experiments/m14-adaptive/run_trace.py --source /path/to/Mac-QA/preview --output /new/adaptive-control
```
One cumulative original 14-scene diagnostic (no startup matrix and no restore loops), new browser profile with demo data, service workers blocked exactly as original scene run, loopback only. Blank rAF before/after. Stop before scene run if blank not near 60/focused/visible/DPR3 (diagnostic guard, not new release thresholds). Observer records actual loop/render timestamps, previous loop/render, original probe count/sum/avg, step before/after, stored value, current queue/pump, render and field JS timings, sheet/flight/intro etc, visibility and buffer; independent observer RAF timestamps. Drains before navigation and per scene so storage inheritance is recorded. Reconstructs each exact 60-interval window, records sparse renders, previous ineligible sample, delayed callbacks and missing/over-100ms evidence; no causal guess from overlaps. No tracing in release, no user/system settings changed. Extra tracing/eval/screenshot overhead changes cadence; do not use as acceptance, compare uninstrumented afterwards. If control reproduces and diagnosis requires comparison, separately run `--variant fast-trace` on same conditions; no activation. If no reproducible reason, keep active baseline and halt acceleration candidate loop. Do not mix visual proposals into M14c startup decision.

**Strict next order:** reproduce stable native control, then isolate possible sample contamination versus true delayed callbacks and actual camera/sheet/terrain cost. Test `sample-clean` only if evidence supports; do not promote if sparse actual motion/dropped frame issue is masked. Compare route/river independent proposals with actual geometry/pixel/pose and speed on target hardware. Only then consider any bounded native-quality recovery mechanism. No quality/perf regression tolerated. Preserve original raw FPS/first-frame/RSS/offline/WebGL gates and prior strict per-scene checks, including iPhone (still needs authorized Safari/private trusted HTTPS). M14 open, M15 not started.
