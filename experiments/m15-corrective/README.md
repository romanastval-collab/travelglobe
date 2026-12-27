# Travel Lights — M15 corrective pass (software only)
27.12.2026. Parent checkpoint ce45b6a3d992e78c2cc8073019bca4499b226914.
Active M12k unchanged; M13f, M14b and all M15 hardware candidates remain not accepted. No release permission. No new Mac/iPhone runs. No changed runtime files in this checkpoint.

## Why code first
Raw M15 results: M14b visible full-relief handoff 1.694–1.718s (6/6). Its 4s RSS was +0.7…40.8 MiB in all six pairs; texture upload overlapped cold long intervals. The full-splash p99 has different frame counts (94–95 vs 207–209); equal first-second cold max actually improved. The original strict gates remain unchanged. These observations do not identify the exact backing-store or GPU allocation responsible; the edits below remove proven redundant operations rather than claiming a proven root-cause or a hardware win.

| Patch (pinned M12k only) | Correction | Evidence |
|---|---|---|
| startup-clean | Do not allocate or insert an unused DPR2 Canvas/context during ordinary Orbit/still/theme intro; retain identical plain/map/reduced-motion branch. Delete/detach linked shader source objects on the ordinary compile path, including incomplete failures. Only write changed WebGL canvas dimensions. No new synchronization. | Mock: 4 plain/Orbit cases, 7 shader cases, 4 resize cases. A 786×1704 RGBA8 surface has 5.11 MiB nominal storage; actual allocation/residency and RSS are unknown. |
| fast-clean | Same startup edits on the exact M14b fast/camera JS transform. Keep existing full-relief/native DPR, generation, viewport, context-loss and fallback proof; same timing. | Exact-source timeline/camera model passed, including slow proof, viewport change, loss and skip. 1716ms is simulated, not measured. |
| shadow-reuse | Only resize changed axes of fallback shading buffer; clear all physical pixels instead of resetting the canvas when only the view changes. | 5 exact CPU raster frames, 10→5 dimension writes across fixture. Not the normal Passport shader path. |
| sky-reuse | Keep glint positions, bright guide star, original sky-safe visual coefficients and comet motion/geometry; reuse fixed tier/glint/head arrays instead of recreating them on every frame. No additional draws. | 192 sky frames + glint states, 288 comet frames exact vs sky-safe, 4 synthetic viewports, 4 modes. |
| halo-reuse | Keep halo-pearl gradient geometry, stops and skin colors; cache only the seven resolved D-mode colors for the last skin hue. One bounded entry; skin changes invalidate it. | 80 exact CPU rasters (including repeated skin changes), same draw calls. |
| night-scalar | Revert the packed uFr vec4 experiment to the previous scalar Frost guard; retain premium coefficients and Frost protection. This removes the risky packed-uniform rewrite, not a guaranteed GPU performance benefit. | 24 actual Mesa/llvmpipe 768² shader pairs exact vs packed on synthetic states; zero extra clipped channels vs M12k in sampled scenes. Apple Metal hashes still open. |
| route-reuse | Retain the route-clarity style tokens and all strokes, reuse one identical current path for all layers of Silk/Thread/Glow/Dash; preserve map seam, visibility gaps and dash. | 64 exact CPU rasters incl map seams, 4 backgrounds, DPR1/3; path construction 2–5→1 per route, unchanged stroke count. |

The camera-only correction and owner-approved B Final concept are kept sealed, not approved for production. No speculative global CSS retime, no lower texture resolution, no adaptive-resolution changes, no altered guide star CSS, no changed QA thresholds. The two QA-only missing flags are still taken from pinned repository blobs in both native harness arms, not modified here. Do not combine independent optical variants before a specific acceptance decision. The fast-clean code uses the same m14fast query as M14b but has no native runner or acceptance record yet.

## Reproduction (no native runs)
Use the exact downloaded M12k preview as --source. Nothing in that tree is changed. On a software environment with Node, @napi-rs/canvas, Python, NumPy/Pillow and Mesa/EGL:
```sh
python experiments/m15-corrective/corrective.py --source /path/to/M12k/preview --output /new/path/patches
python experiments/m15-corrective/software_check.py --source /path/to/M12k/preview --output /new/path/proofs
```
Generation refuses a mismatching 248-file manifest or existing output folder. Each delta is syntax-checked and forward/reverse applied against exact original hashes. CANDIDATES.json records the hashes; CANVAS.json, LIGHTING.json and MODEL.log are actual software evidence. CPU raster tests use source functions, mocked DOM and fixed times; the GL lifecycle test is an API mock, not device evidence. In particular, Apple GPU residency, frame intervals, first paint, native WebGL recovery, browser/offline and physical iPhone have NOT been revalidated. No measured 10/10 or 1–2s claim for these patches.

## Next decision (not another full matrix)
After source fixes are reviewed, prepare one strictly gated M12k vs fast-clean pair using the existing native runner, identical QA inputs, validated 60 FPS / full DPR3 baseline and explicit patched identity. Preserve original thresholds; if initial short paired checks fail, do not run the full series. Also review age-matched RSS in addition to the original gates. Keep all optical and startup corrections separate until accepted; the existing integration guard still rejects any unrecognized corrective selection. No automatic candidate activation, merge, publication or Main writes.
