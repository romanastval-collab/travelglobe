# World Visual Engine M5 — postpone unused satellite renderer

Experimental overlay on `feature/world-visual-engine`, built on M4
`029bebc78e8a75cf9a2a03b47844b8dce7df0894`. The approved application and
Main are not edited. Only experiments are committed. No real user data
was used. This is not a production release.

## Change

`MAP_MODES_ON=false` is the current approved design. Nevertheless the app
was creating `Earth` (a second WebGL program/context), sizing its screen
buffer, and generating/uploading a 2048 × 1024 RGBA country-status mask.
That work is not used by the default Fields-rendered globe. M5 starts the
satellite renderer and regenerates the same mask on the first existing
satellite share-card request. The original mode, theme, camera, textures,
country status and restore path are preserved. When the satellite modes
are enabled again, `setupEarth` still initializes Earth. The profile's
fallback note checks the actual Fields renderer when satellite modes are off.

The nominal omitted allocations before the first card are two 8 MiB
RGBA mask buffers (2D canvas + GPU texture); the second context, framebuffer
and shader allocations are also deferred. Actual process/device RSS,
peak memory and canvas backing-store overhead have not been measured. The
existing M4 scratch buffer optimization is unchanged. The satellite
context and country mask stay alive after an actual card request, as before.

## Actual timings (seconds from navigation)

393 × 852 CSS px, DPR 1, Chromium / SwiftShader, localhost, fixed fixture.
All runs below are measured; no simulated device FPS or native Safari data.
The target is both full base and full relief within **3 s of navigation**.
The approved 3.5 s splash is unchanged (duration is relative to first paint).

| Scenario | First paint | Base | Relief + ice | Handoff |
|---|---:|---:|---:|---:|
| M4 matched cold 1 | .524 | 4.246 | 4.274 | 5.193 |
| M5 matched cold 1 | .260 | 1.658 | 1.737 | 3.773 |
| M5 matched cold 2 | .192 | .803 | 1.142 | 3.701 |
| M4 matched cold 2 | .132 | .774 | 2.327 | 3.642 |
| M5 cold with SW enabled | .364 | 2.074 | 2.313 | 3.873 |
| M5 repeat in same tab | 6.600 | 8.106 | 8.198 | 10.114 |
| M5 offline cached | .828 | 2.066 | 2.747 | 4.336 |
| M5 install shell → first offline app launch | .720 | 4.765 | 4.970 | 5.714 |
| M5 additional diagnostic cold | .608 | 3.298 | 3.622 | 4.264 |
| M5 additional diagnostic same-tab repeat | 8.564 | 9.977 | 10.116 | 12.105 |
| M5 additional diagnostic fresh-tab repeat | .272 | .957 | 1.024 | 3.850 |
| M5 cold, prior readback deliberately omitted | .636 | 3.277 | 3.951 | 4.540 |
| M5 same-tab repeat after no readback | 12.640 | 13.869 | 13.997 | 16.149 |

Both matched M5 cold runs met the target. In the second pair M4 had an
earlier base, although its full relief was later. The constructor phase for
M4 was 174/16 ms; M5 it was 3/0 ms (marks have ms precision). One fewer
WebGL context and no satellite mask are consistently observed before a card.
M5 is not a proven across-device speedup: alternate cold 3.622 s, install
only offline 4.970 s and same-tab repeats miss the navigation target.

The key repeat diagnosis is that cached navigation HTML completed at 14.7 ms,
but the first early-start script did not execute until 8246 ms in the same
tab. When the old page was closed and a fresh page opened in the **same
browser context / installed SW / origin**, HTML ended at 8.2 ms and the early
script executed at 102 ms. This isolates an observed same-tab transition
problem rather than proving a network, shader, or cache bottleneck.
All base, metadata, worker and packed-height resource transfers were zero
on cached repeat and offline. The browser's page teardown/commit and test
readback were hypotheses. A same-tab repeat after explicitly skipping the
prior GPU readback still took 13.997 s to relief (HTML responded completely
at 5.3 ms; first early script only at 12522 ms). This rules out a prior
readback as a necessary cause; it does not identify a browser bug. The cold
no-readback control is a timing-only run, not an exact-pixel assertion. Inspect the same-tab
navigation path before changing the SW protocol or dropping any asset.

## Regression and rendering evidence

All full readbacks in the measured runs match the prior exact GPU digests:

- Base: `a372a8f78c0890d05f7e91485caa5e32984e4b1adfa1c409986a53d2a9559088`
- Full relief: `6baf6a0d83eba42c071772899d6cae92c00c9229b16dc25dc02442f4d1aaa30d`
- Existing real satellite snapshot 384 × 384 RGBA (589,824 bytes):
  `6891acd9ee2bd42f29bec73ea2b30f973afb5a7c701f3ff2cb63d788963420ac`

Two M4/M5 satellite snapshot comparisons matched exactly, including one
created after high-resolution rings and after opening/closing profile. No
erroneous profile fallback note before first card; M5 still had no Earth
context at that point. Real Earth context, same mask and mode restoration
were verified after card. No page, HTTP or WebGL errors in selected runs.
Still intro handoff 8/8; comets paths 63/63. The exact GPU resource hashes
verify texture contents, not equality of every animated screen pixel.

## Visual development and next technical step

No redesign was silently applied: splash choreography, default sky A,
existing pins, routes, globe and approved atmosphere remain as in M4.
The M4 sky B preview is still selectable with `?m4sky=B`; it is not the
new default. Next stage should verify the repeat delay on actual Safari
with and without QA readback, then compare alternative capture/cleanup
strategies without invalidating BFCache or offline operation. For visual
perfection, use the same fixed camera and exposure when comparing atmosphere,
star density, comet tails, relief at polar/Alpine views, and splash-to-globe
handoff; for every change require a timing and pixel/occlusion regression.

## Reproduce

From the repository root, generate packed height asset first if needed.
Python 3, Playwright, Chromium and existing Pillow/numpy asset tools.

```bash
python experiments/overview/build_packed_height.py
CHROME_PATH=/path/to/chromium MODE=compare REPS=2 python -u experiments/m5/probe.py
CHROME_PATH=/path/to/chromium MODE=cache python -u experiments/m5/probe.py
CHROME_PATH=/path/to/chromium MODE=install-offline python -u experiments/m5/probe.py
CHROME_PATH=/path/to/chromium MODE=card python -u experiments/m5/probe.py
CHROME_PATH=/path/to/chromium MODE=cache-diagnostic python -u experiments/m5/probe.py
CHROME_PATH=/path/to/chromium MODE=reload-no-readback python -u experiments/m5/probe.py
python experiments/m5/build_preview.py /new/isolated/m5/preview
python experiments/m5/build_report.py
CHROME_PATH=/path/to/chromium python experiments/m5/graph_probe.py
```

`startup-timeline.html` is self-contained and based on result JSON, with
separate navigation, first-paint and Fields clocks. The exported app and
SW carry matching M5 preview versions; never deploy it to a production
origin. Native iPhone/Apple GPU benchmarking and release QA still pending.
