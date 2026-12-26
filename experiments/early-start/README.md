# World Visual Engine M3 — exact base startup and atmosphere A/B

**Experimental only**. Parent of this work is M2,
`9bf498bdc6d73dd3432bd61e1c9157ea1e880ee0` on
`feature/world-visual-engine`. No app/runtime file, Main, deployed service worker,
user data, borders, pin styles, theme or approved splash animation is changed.
All probes use the existing fixture trips on a fresh loopback origin.

## Startup remedy

M2 showed that prepared packed R/G/B height/light + unchanged A ice can avoid a
temporary GPU combine pass, but exact base decode/merge was still the bottleneck.
M3 uses the same original full 4096×2048 texture (894,158-byte source pack), same
blocks manifest, original worker and bitmap/strip logic, and the M2 packed height
experiment. No reduced-resolution overview or geographic approximation.

1. Preload the original base and two metadata files early, then start the
   original Worker with one small, same-origin script before blocking CSS and
   the main modules. The existing worker decodes both original pairs before
   WebGL allocation. The initial renderer adopts that worker, consumes each
   half, and reuses the already-requested bytes/metadata. Negative message
   IDs are reserved for early requests. The early helper closes unclaimed
   bitmaps, disposes on unclaimed timeout/page hide, and breaks back to the
   original decoder on missing capability or failure. No relaxation to CSP:
   initial inline-script experiment was blocked by the application's
   `script-src 'self'`; discarded. The final script is an external local file
   included in the test-only SW shell.
2. While the existing still intro explicitly hides the globe canvas and the
   base is not ready, update the exact ownership LUT and pump boot strips
   using the existing boot budget, without doing an invisible full globe
   render. The ordinary render loop resumes as soon as the base is ready
   or the canvas becomes visible (skip/timeout). This path does not run on
   the actual interactive/visible globe, map, or animated orbit.
3. Preserve the precise M2 packed height path and original height/ice pair
   as backup. No predecoded 32 MiB IDB copy. Atlas allocation, map dimensions,
   full base and details are unchanged. Extra early code is ~3.4 KB; exact base
   network payload is unchanged. For M2 packed heights, the test SW retains
   the original fallback pair and adds the 1.77 MB packed asset. Temporary
   decoded bitmaps may live earlier; total device memory has not been measured
   in this M3 experiment.

## Actual timings

Chromium 158, SwiftShader, 393×852 CSS px, DPR 1; cold tests were alternated
between control and candidate with new contexts, same local files, exact
fixture and packed final heights. Time is relative to first-contentful-paint
(FCP) to match the actual splash clock; it is **not** real iPhone performance.
Every completed measurement below verified both entire WebGL mip-0 textures,
all rows, against the M2 reference hashes. Each normal M3 start has one
request each for original base, blocks metadata, territory IDs.

Early decode alone is **not sufficient**: measured actual last worker
completion at 0.849 and 0.535 s from navigation, but the base did not reach
GPU-ready until 7.360 and 9.072 s. Those runs timed out the intro's surface
wait. The time gap after decode was still 6.510 / 8.299 s (using the main
thread's half-receipt mark). Therefore don't ship early-only.

| Matched series with instrumented upload | Base from FCP | Full height from FCP | Intro end from FCP |
|---|---:|---:|---:|
| M2 control #1 | 5.388 s | 5.447 s | 5.885 s |
| M3 early + hidden GPU #1 | 2.230 s | 2.433 s | 3.515 s |
| M2 control #2 | 3.223 s | 3.316 s | 4.551 s |
| M3 early + hidden GPU #2 | 1.927 s | 2.119 s | 3.600 s |

In both paired M3 starts the 3 s surface goal was reached, without a timeout.
The body canvas returned identical full-base and height SHA-256 fingerprints.
This is a promising candidate, not a statistically established speedup and
not a guarantee for every run: the separate real-SW series below was slower.

| Independent actual SW series | Base from FCP | Full height from FCP | Intro end from FCP |
|---|---:|---:|---:|
| Cold | 4.262 s | 4.606 s | 5.348 s |
| Repeat, SW active | 3.800 s | 3.955 s | 5.365 s |
| Offline, SW active | 3.880 s | 3.960 s | 5.124 s |
| Install-only, first app launch offline | 2.790 s | 3.059 s | 3.657 s |

All four cases are exact, with no JS/CSP, HTTP or WebGL errors. Network
transfer of original base and packed height is zero for the three cached
launches. The early helper was used in all four cases. The gate of three
seconds in **every** scenario is still not satisfied. In slower runs a long
gap remains before the first hidden pump (app/module/data work and GPU
allocation), plus individual uploads varying with host load. Background
GPU work is not free: a physical iPhone test for frame time, peak RSS,
texture memory, reduced motion and skip is still essential.

### Other observed gates

The early Worker constructor failure fault injection passed: standard decoder,
exact full base and relief, no JS/HTTP/GL errors, intact globe. Forced WebGL
context loss/restore after launch passed exactly; the early bitmap helper is
not reused for restoration, and the normal worker path recovered all eight
boot strips across both generations. The restore timings are not startup
benchmarks.

## Reproduce / preview

Python 3 + Playwright, numpy, Pillow with lossless WebP support, Chromium,
optional Chrome DevTools MCP. Run from repo root:

```bash
python experiments/overview/build_packed_height.py
CHROME_PATH=/path/to/chromium MODE=compare REPS=2 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=compare REPS=2 PUMP=1 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=cache PUMP=1 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=fallback PUMP=1 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=restore PUMP=1 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=skip PUMP=1 python -u experiments/early-start/probe.py
CHROME_PATH=/path/to/chromium MODE=missing-packed PUMP=1 python -u experiments/early-start/probe.py
```

All server overlays are local; source JS/HTML/SW files remain untouched.
`build_preview.py` exports a new directory outside the clone with actual
patched JS, HTML, and SW, and *only in that preview* enables M3 by default.
Verify with the fixture at `?demo=1`; use `?packedhl=0` for the original
height path. Export checked (35 MB local snapshot, all four JS files pass
syntax check, CSP unchanged, packed asset present). To test locally:

```bash
python experiments/early-start/build_preview.py /tmp/travel-lights-m3-preview
python -m http.server 8765 --directory /tmp/travel-lights-m3-preview
# Open http://localhost:8765/?demo=1 on the Mac.
```

For physical iPhone/PWA, host the preview at a **separate HTTPS test origin**
rather than the production origin; never reuse live user data/localStorage or
production service worker. This export is not a published deployment. The
generated files are not checked into the app's working source.

## Visual studies and performance timeline

`halo_patch.py` switches only the actual globe's existing directional
atmosphere: A = current 28 CSS px halo with original 0.75 px thin edge;
B = 18 CSS px halo, 0.65 px edge, subtle reduction of gradient opacity, same
existing skin palette, same upper-left light and render operations. No
change to continents, terrain, routes, pins, sky coordinates or comet logic.
B is an optional A/B concept, not a replacement of the user's approved halo.
`halo_mcp_probe.py` uses real Chrome DevTools MCP, not a synthetic Three scene,
to capture both variants with fixed globe camera and reduced motion. The
repeat-A picture establishes a temporal control.

The updated standalone `startup-timeline.html` compares the actual
M2/M3 cold, early-only and SW cases; shows decode, base, full terrain, visibility
and handoff independently; targets only when measured from FCP; warns about
timeouts. It uses no external services and preserves the verified M2 mobile
layout. It does not claim motion FPS from startup metrics.

Prior graphic directions (splash match camera, thin directional halo,
controlled sky parallax and natural short comet tail, quieter secondary
routes, low-memory QA) remain in `tests/visual401d-proposals.md`. This pass
implements the startup prototype and tests the actual app atmosphere first;
no other proposed looks were silently changed.

### Additional completed gates

- Actual skip-splash click with deliberately delayed base data: resumed the
  visible globe and completed exact base and relief; no stuck hiding or GL
  error. See `skip-results.json`.
- Offline launch with the optional packed height file removed from the
  installed Service Worker cache: the original height + ice pair was used
  from cache, all transfers were zero, and both full GPU readback hashes
  matched. The slower fallback is not part of the 3 s performance target.
  See `missing-packed-results.json`.
- Chrome DevTools MCP (38 tools), actual two camera views: A/B difference
  inside the globe matched A/A control (Europe mean 0.093 RGB levels,
  Americas 0); p95 inside was 0 in both. Halo ring mean absolute RGB change
  was 5.75 and 5.83 (A/A 0), confirming the intended local effect. Camera,
  texture generation and WebGL status identical. Visual candidate B remains
  optional pending review; this is not a GPU performance benchmark.
- Timeline tested through the same MCP: all three comparison groups have
  four result rows, clock selector works, and no horizontal overflow at
  393 and 320 CSS px. See `halo-mcp-results.json` for measured verification.
