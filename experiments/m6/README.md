# World Visual Engine M6 — early geography, reload diagnosis, visual C

Experimental overlay on `feature/world-visual-engine`, built on M5
`b65d489d91d2495d40e6c2fb343bba0dd92531ce`. No production files or Main
are changed. All captures use the existing synthetic travel fixture, never
real user data. The separate preview is not a production release.

## Selected performance change: prepare exact geography early

Five original JSON dictionaries (catalog, coarse borders, capitals,
population, area) are fetched and parsed during the existing early start
script, before app module evaluation. Boot claims the original promises.
The five former preload hints are removed to prevent duplicated requests;
normal boot falls back to `getJSON()` if the early script or a request fails.
No approximation, data changes, new lasting cache or duplicate asset.
The globe, labels, pins, routes, user data logic and M5 lazy Earth remain.

Actual paired tests, 393 × 852 CSS px / DPR 1, Chromium / SwiftShader:
**all values seconds from navigation**, not time after the splash paints.

| Scenario | FCP | Geography ready | Base | Relief + ice | Handoff |
|---|---:|---:|---:|---:|---:|
| M5 cold 1 | 1.444 | 2.526 | 3.882 | 4.427 | 4.952 |
| M6 cold 1 | .504 | .714 | 1.716 | 1.875 | 4.031 |
| M6 cold 2 | .176 | .392 | 1.193 | 1.275 | 3.715 |
| M5 cold 2 | .240 | .617 | 1.104 | 1.246 | 3.747 |
| M6 install → first app start offline | .200 | .597 | 1.628 | 2.145 | 3.595 |

Geography ready earlier in both pairs, but in pair 2 M5 completed base
and relief slightly earlier. These are variable software-GPU measurements,
not a stable percentage speedup. M6-cold-1/2 and installed-offline met the
3 s target. In the first installed-offline launch, all five dictionaries
transferred zero network bytes; the actual base and packed height assets
also came from SW cache and were read back exactly. M5 memory changes kept.
The exported M6 A and optional C were tested. An injected one-time failure
of the early `borders-lo.json` request caused exactly one ordinary fetch
retry and preserved full readback hashes. The preview build has matching
app/SW version strings and uses the existing offline code and assets.

## Repeat delay: trace and rejected candidate

The repeat-delay problem is not an unmeasured hypothesis any more. Actual
Chromium browser-wide CDP traces recorded navigation, pagehide, GPU work,
renderer commit and init. M5 is the isolated diagnosis control, with the SW
installed **before** the first globe navigation. The same-tab vs fresh-tab
test uses the same browser context, origin, fixture and cache.

| Control | HTML complete | New init | Full relief | Handoff |
|---|---:|---:|---:|---:|
| Installed SW, first navigation | .013 | .039 | 3.930 | 4.619 |
| Installed SW, same-tab repeat | .052 | 8.319 | 12.678 | 13.558 |
| Installed SW, fresh-tab repeat | .010 | .080 | 3.608 | 4.862 |
| No SW, first navigation | .025 | .044 | 3.080 | 4.410 |
| No SW, same-tab repeat | .011 | 12.454 | 15.850 | 16.342 |
| No SW, fresh-tab repeat | .010 | .031 | 1.721 | 4.014 |
| Terminal pagehide loseContext, repeat | .086 | 4.631 | 11.696 | 12.200 |

In the SW same-tab trace, `RenderFrameImpl::CommitNavigation` took
8269 ms. `LocalDOMWindow::FrameDestroyed` took 8252.6 ms, and the GPU
process's `GpuChannel::OnDestroyCommandBuffer` took 7920.8 ms **inside that
interval**. Without SW, old frame destruction took 12416 ms and GPU command
buffer destruction took 12348.8 ms. HTML, network, JSON and new application
JS were not the source of this delay. These are nested timings and must
not be added together. The software GPU is a possible contributor;
we do not generalize this trace to Metal or Safari without hardware tests.

The exploratory terminal `pagehide` candidate (`patch.py`) guards persisted
BFCache entries and calls `WEBGL_lose_context` only on terminal exit. It moved
4468.3 ms into the handler itself (start 100.61, end 4568.95); the same-tab
full relief still took 11.696 s. It is rejected, **not included in M6 preview**.
No artificial clock reset or hidden wait is used to report fast restart.
Next step: reproduce the exact same-tab teardown on hardware Safari/Chrome,
profile GPU queues and compare graceful lifetime/backpressure strategies.
Do not change SW or add a permanent pre-reload timeout based on this trace.

## Optional visual C, default A unchanged

`?m6visual=C` in the isolated preview enables three independent improvements:

1. Halo: one existing radial fill and rim stroke, two density falloff scales,
   narrower less neon-like limb, same accent and NW light direction. No new
   texture/render target. C is a design option, not a silently chosen skin.
2. Sky/comets: retains M4 B depth layers, reuses the 17 sampled points for
   both the centerline and tapered ribbon (rather than resampling the curve),
   softens head/tail fade and shrinks the length near the end. Three paths,
   occlusion, timing cadence, reduced motion and gesture cancellation stay.
3. Late dark splash handoff: one opacity veil above the final composed
   surface, not three independent canvas opacity animations. The 3.5 s
   normal clock, title/star timing, skip and timeout unchanged. Light theme
   keeps existing handoff pending design review. No extra fade when on time.

Chrome DevTools MCP ran actual application screenshot comparisons on
Europe, Americas, Alps and Greenland (A/C/A-repeat, same camera). In Europe
mean absolute RGB difference inside the disc was .093, exactly the A/A
control; halo difference 6.38 with A/A zero. In Americas inside zero and
halo difference 6.47 with A/A zero. The zoom comparisons had asynchronous
tile upgrades: within-disc differences equalled the A/A control (7.36 Alps,
1.22 Greenland); no claim of stable pixel equality for every zoom frame.
C does not change the terrain shader. All three comet paths, three variants,
four phases (36 actual snapshots of trail state) were read from actual
canvas. Zero pixels inside the globe, and late opacity fell below mid-flight
in all paths, with no WebGL/page errors. There was a normal QA getImageData
performance warning; no runtime app error. Test fixture only.

Handoff: 24 deterministic actual function scenarios (A, C dark, C light)
including ready, late, skip, timeout, watchdog and late module init. The
actual browser A/C artificially delayed readiness showed 3 original canvas
animations vs 1 composited veil of 360 ms, with 408 ms after the surface mark
to finish in both cases. C retained canvas opacity 1 under veil and restored
visibility. Both exact base/relief hashes. Forced delay is a test, not a
performance result. No claim of faster real iPhone animations.

## Alps reference — Three.js / Blender

Three.js DevTools MCP (69 tools) inspected a separate real scene constructed
from the original `img/pk/alps.webp` height/hillshade, 129² samples per mesh:
33,282 vertices, 65,536 triangles across two matched material meshes.
The contrast material uses existing hillshade, not fabricated topography.
The side-by-side reference intentionally exaggerates vertical extent for
visibility, is **not the Travel Lights renderer** and is not a benchmark.
Blender 4.3.2 background CLI verified the unexaggerated sampled mesh in
approximate geographical metres (98.9 × 142.3 km, 740–4474 m sampled height,
16,641 vertices, 16,384 quads, median sampled slope 8.39°, p95 16.04°).
Sampling smooths steep slopes; not a precise land survey. The live Blender
MCP bridge was not available in this headless workspace, so this is a real
Blender CLI check, not a claimed live MCP success. Recommendation for
future actual app shader: modest earlier slope contrast on ice/snow using
existing shading channels; no new height textures or geometry exaggeration.

## M6 installed-cache repeat series

One repeat series, exact GPU readbacks, same installed SW context:

| scenario | FCP | geography | base | full relief | intro end |
|---|---:|---:|---:|---:|---:|
| first app after SW installation | 0.828 | 1.899 | 4.937 | 6.070 | 6.741 |
| same-tab repeat | 0.868 | 1.037 | 2.407 | 2.466 | 4.378 |
| fresh-tab repeat | 0.592 | 1.599 | 2.686 | 3.303 | 4.131 |

All values seconds from navigation. All five geography dictionaries zero
network transfer. This is a separate single series, not proof of a stable
improvement in GPU teardown. First installed-cache run missed the 3 s
target, and fresh-tab repeat marginally missed. The same-tab result is
encouraging but variability persists. Full details in
`early-geo-repeat-results.json`.

## Exact readbacks

- Base `a372a8f78c0890d05f7e91485caa5e32984e4b1adfa1c409986a53d2a9559088`
- Full relief `6baf6a0d83eba42c071772899d6cae92c00c9229b16dc25dc02442f4d1aaa30d`

All explicit GPU readbacks in the M6 performance, handoff and preview series
match the M5 reference. First runs of the trace diagnosis omitted the readback
to avoid influencing teardown, and are labelled timing-only. No real user
photos, travel data or production assets modified. Physical iPhone and full
release QA remain pending.

## Reproduce

From repository root, existing packed asset generator if needed:

```bash
python experiments/overview/build_packed_height.py
CHROME_PATH=/path/to/chromium MODE=diagnose python -u experiments/m6/reload_probe.py
CHROME_PATH=/path/to/chromium MODE=control python -u experiments/m6/reload_probe.py
CHROME_PATH=/path/to/chromium MODE=teardown python -u experiments/m6/reload_probe.py
CHROME_PATH=/path/to/chromium MODE=compare REPS=2 python -u experiments/m6/early_geo_probe.py
CHROME_PATH=/path/to/chromium MODE=offline python -u experiments/m6/early_geo_probe.py
CHROME_PATH=/path/to/chromium MODE=repeat python -u experiments/m6/early_geo_probe.py
python experiments/m6/build_preview.py /new/isolated/m6/preview
CHROME_PATH=/path/to/chromium python -u experiments/m6/preview_probe.py /new/isolated/m6/preview
node experiments/m6/handoff_test.mjs /new/isolated/m6/preview/js/app.js
CHROME_PATH=/path/to/chromium python -u experiments/m6/handoff_browser.py
CHROME_PATH=/path/to/chromium python -u experiments/m6/visual_mcp_probe.py
CHROME_PATH=/path/to/chromium python -u experiments/m6/relief_lab.py
python experiments/m6/build_report.py
CHROME_PATH=/path/to/chromium python experiments/m6/graph_probe.py
python experiments/m6/build_review.py /new/Travel-Lights-M6-Visual-Review.html
```

Python 3, Playwright, Pillow/numpy; Chrome DevTools MCP and Three.js DevTools
MCP for the lab and actual visual comparisons. Raw CDP traces stay local,
compact trace summaries in JSON. The visual review uses actual screenshots
from the probe and the separate lab. The graph is self-contained with real
measurements. Test preview only, no production origin/deployment.
