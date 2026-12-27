# M14 — guide star and read-only integration preflight

Parent acc2a9f2e66b98f5a9d2c35666895c918aa53702. M12k is active. Main and feature/world-visual-engine remain unchanged. No promotion, runtime changes, threshold or source resolution changes.

## User's original bright guide star

The original 2nd .lights i has white 2.6 CSS px core, three halo shadows, 10 × 8 CSS px crossed rays and a 7.8 s smooth guide401 pulse (.66–.85 opacity). Existing guide anchors above/right of the globe; ordinary stars retain smaller sizes and separate breath timings. Original css/sky401.css and css/sky396.css exact Git blobs survive in both pinned M12k and Main v411 (aa8d9bf240b29b3f4bc982a0544377c9fc7c7764). Both index.html files include the CSS in the same relative order. No new star, canvas, animation or asset. The previous visual review drew these lights as HTML/CSS overlays; static composites without that overlay did not show them. The updated review includes a raster illustration (approximate CSS shadows at representative bright phase, based on a prior 393×852 native Canvas/GLSL composite scaled for presentation), deliberately with a locator and close-up. Not a real screen capture.

GUIDE-EVIDENCE.json: run exact sky401.js from pinned M12k (control), sky-safe candidate, and read-only Main v411 snapshot with native CPU Canvas mocked DOM. 12 successful sequences (3 variants × 4 viewports/DPR): same initial anchor and dominant outer opacity, zoom does not move anchor, deep-zoom occlusion, exact return, four longitude poses incl dateline, reduced-motion no parallax, resize reanchors. Only sky-safe explicitly hides guide on invalid map in JS (4/4); the other versions left it unhidden at that JS transition. Actual CSS may hide the whole layer depending on UI mode; not asserting a production visual defect. CSS reduced-motion hides lights as in M12k, not changed. Actual CSS compositing on iPhone and Mac still mandatory.

## No-loss integration preflight

INTEGRATION-AUDIT.json: exact Git blob comparisons of 10 paths to the read-only Main v411 snapshot, seven differ, three identical. Exact unique old-source context inventory for five independent candidates (three context lines on each side). 15/26 unique matches in current Main, not a patch application. Sky-safe 1/9, halo-pearl 0/1, night-packed-uniform 7/9: semantic port blocked until current Main structure is understood and isolated candidates have hardware acceptance. Camera-only 6/6 and route-clarity 1/1 uniquely match but still require semantic and hardware QA. No whole-file overwrite, no cherry-picking old runtime, no merging or publishing. Do not start implementation on stale Main: re-read exact latest main SHA immediately before authorized isolated port. Current v411 includes approved avatar B; preserve all UI changes.

Run without hardware from an existing checkout containing v411 objects:
```sh
bash experiments/m14-guide-preflight/RUN-Software.sh /absolute/path/to/M12k/Mac-QA/preview /path/to/disposable-or-existing-repository /new/output
```
Requires Node with existing @napi-rs/canvas, Python, Git; no installs. Does not modify the source, Git HEAD/working copy or any Main ref. For artifact review, guide_review.py uses the previously saved visual review before inserting the new figure.

## Remaining M14 / M15 boundary
1. On Mac, use existing M14b diagnostic (two orders, raw rAF/marks, matched-age RSS); only a reproducible cause authorizes a targeted M14c. No speculative startup edits.
2. Independently validate camera-only first, then sky-safe, halo-pearl, night-packed-uniform, route-clarity. Optical variants retain startup policy and must not regress baseline startup, actual buffer/DPR, 60 FPS/p95/p99, RSS, texture/relief pixels, intra-variant restore readback and offline cache. Existing strict fast gate (all nine ≤2 s) stays unchanged for acceleration candidate; baseline itself is slow, do not claim passed launch target through optical testing. Lighting intentionally changes only allowed night colors; compare approved day/Frost/deep zoom and unchanged asset bytes, then visual sign-off; do not silently waive existing fast gate's fixed-pose pixel equality.
3. On physical iPhone 15 Pro with authorized trusted private HTTPS, check all M14 UI scenes and each guide/comet transition (including profile/plans, map, returning from country, theme, zoom, rotation and reduced motion), brightness and CSS compositing; no artificial rerouting or device settings changes. Hardware data missing remains open.
4. Only after independent hardware acceptance: fresh isolated branch from then-current Main, re-run context inventory, port semantic hunks, verify upstream UI/design/data preservation, repeat all strict regressions against that Main and review. M15 release candidate is not started; reserve final approval and publish only with explicit user permission.

Three graphics MCP integrations not exposed, Chromium binary missing. No Mac/iPhone measurements, no new visual scores.
