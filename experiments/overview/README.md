# World visual engine — 401-visual-m2 (experiments only)

Base: visual branch `bd0d611fe69425c177454dd8e7b6b7e7af7a4568`.
No change to the deployed renderer, index, service worker, splash, data or Main.
The scripts generate the test assets from the exact published source and serve a
temporary overlay only on a loopback test origin. They use fixture trips, **not
real user data**. Generated images, patched JS, screenshots and browser logs
are not checked in. No app release or merge is implied by these results.

## Reproduce

Python 3 with numpy, Pillow (lossless WebP, `exact=True`), Playwright and local
Chromium with WebGL. Use `CHROME_PATH` for the installed browser, or Playwright's
bundled Chromium. Run from repository root:

```bash
python experiments/overview/build_overview.py
python experiments/overview/build_packed_height.py
CHROME_PATH=/path/to/chromium MODE=baseline SHOTS=1 python -u experiments/overview/browser_probe.py
CHROME_PATH=/path/to/chromium MODE=hold SHOTS=1 python -u experiments/overview/browser_probe.py
CHROME_PATH=/path/to/chromium MODE=progressive DIRECT=1 PACKED=1 SHOTS=0 python -u experiments/overview/browser_probe.py
CHROME_PATH=/path/to/chromium MODE=height HEIGHT_ONLY=1 SHOTS=0 python -u experiments/overview/browser_probe.py
CHROME_PATH=/path/to/chromium python -u experiments/overview/cache_probe.py
python experiments/overview/build_report.py
```

The generated `img/fv4/overview2048.webp` and
`img/hl6-2048-packed-experiment.webp` may be removed after the experiment.
Results and actual screenshots are under `.baseline-out/overview-1*`.
`browser_probe.py` compares full-resolution WebGL readbacks with the baseline
when the baseline is available. Screenshots use a fixed sphere center, size
and three fixed geographic viewpoints; the comparison is of the visible globe
region, not an isolated geometry test.

## Findings and decision

### A. 2048×1024 temporary overview (not approved)

A lower-resolution overview reduces the base texture from 32 MiB to 8 MiB
before full upgrade. The naive 2×2 categorical mode removed **26 territory
identifiers**; the candidate restores one source-containing cell for each
missing ID (including Tuvalu), preserving all **245 identifiers including water**.
It does **not** preserve original geography: 0.656% source texels change
territory ID; 0.523% switch land/water and 0.122% change the land-lake sentinel.
Preserving IDs is not proof of selecting every island or boundary correctly.

The full screenshot pair comparison at DPR 1 and zoom 1× (America, Europe,
Pacific) found mean absolute RGB differences 1.347, 1.478, and 0.794 / 255.
Pixels with at least one channel differing by over 30 were 1.662%, 1.368%,
0.936%, respectively. Pin/route rendering and temporal differences can also
contribute; this is not a map geometry acceptance test. Do not select this
candidate without visual and tap tests at native iPhone DPR 3.

The original 894,158-byte base is extremely compact. A temporary overview is
854,142 bytes (only 4.5% smaller), and afterwards the full base must still be
downloaded. During swap both 8 and 32 MiB base textures coexist: peak base
allocation rises temporarily from 32 to 40 MiB. The direct progressive
candidate did restore the exact original base and full heights, but a user
could still see a surface change (coasts/territories) or extra delay at zoom.
**Do not ship as the default.**

### B. Exact packed heights/ice (preferred candidate, still experimental)

Offline preparation joins the existing original 2048×1024 RGB height/light
texture and ice mask into one RGBA lossless WebP. Pillow round-trip matches raw
RGBA exactly. The new file adds 19,584 bytes (~1.12%) compared with the
original pair. This avoids separate ice decode, extra source height and ice
GPU allocations (8+2 MiB), and the GPU combine pass. The final texture (and
mipmap chain) is unchanged. This is a reduction in temporary GPU allocation,
not a measured total device-memory saving.

Both the direct-progressive run and the standalone full-map height run
returned the **same SHA-256 WebGL mip-0 readback fingerprints** as the original
for both base (all rows) and heights/ice (all rows). Chromium did preserve
height RGB even where alpha=0. Safari/WebKit still requires a real verification,
particularly alpha-zero behavior, direct uploads, and context restoration.
The exact-height-only candidate compares original shader and base loading
unchanged; it uses a separate packed resource and a fallback to the original
height and ice pair. The temporary SW precaches the packed asset AND the
original fallback pair, adding ~1.77 MB to installed disk cache until adoption.
This is not a release SW change.

### C. Exact predecoded full-map format (not pursued for cold startup)

A CPU compression experiment derived exact RGB from the original maps:
zlib RGB interleaved 4,503,149 bytes; planar 3,336,101; horizontal delta
3,009,840; two-axis delta 2,881,161. This is 3.22× the original base even for
the smallest tested format. CPU decompression alone was 0.13–0.18 s on this
host; it excludes predictor reconstruction, RGBA/LUT merge, transfers and
GPU upload. A prepared warm-cache-only path is worth testing if device traces
show decode dominates, but not another cold-network copy and not a raw 32 MiB
IDB entry.

## Measurement protocol

Single local Chromium 158, SwiftShader, 393×852 CSS pixels, DPR 1, fresh
context (unless the cache test explicitly reuses one), fixture data, external
requests blocked. Timing is highly variable under software rendering and
shared CPU; no physical-device FPS or speedup claim. All times in the table
below are from `w-fields0`, not navigation or FCP. Also report
surface-visible relative to FCP, which is the meaningful clock for the
3.5-second splash. A timeout marking visible before readiness is not a
successful textured surface reveal.

| Local cold case | first base ready | complete height ready | full base ready | final base + HL readback |
|---|---:|---:|---:|---|
| original (screenshot run) | 13.579 s | 13.750 s | 13.579 s | reference |
| overview FBO hold | 6.711 s | 8.005 s | — | not full |
| overview direct + packed progressive | 5.795 s | 7.266 s | 8.813 s | exact |
| exact height only, original 4096 map | 6.647 s | 6.725 s | 6.647 s | exact |

The separate previous m1 real-SW run had 6.701 / 7.009 s cold,
5.492 / 9.464 s warm, 4.715 / 8.574 s offline and
4.281 / 5.118 s install-only offline (base / HL). Do not use the unusual
13.579 s base run as a speedup denominator. In the exact height-only cold
run the gap base-to-height is 78 ms; that shows the direct method can remove
height assembly from the critical path, but the main base is still too late.
The **2.5–3 s target is not met**; no production variant changed.

### Real service-worker cache experiment: exact height only

Five launches on a temporary origin with opt-in packed heights cached alongside
the original pair. All five returned the exact full-base and full-height GPU
fingerprints and no GL errors. The isolated final install-only rerun had no
page or HTTP errors; the first process stopped before its final page/HTTP
listener summary (the four completed readbacks still passed). Only the intentional missing packed
resource used the original cached pair. The virgin offline fixture was rerun
after correcting the test harness's check to use an absolute cache URL (the
fixture starts under /tests/fixtures/, unlike the root app).

| Cache scenario | Base from fields0 | Height from fields0 | Base → height | Result |
|---|---:|---:|---:|---|
| Cold | 7.268 s | 7.767 s | 0.499 s | exact |
| Repeat, SW installed | 4.352 s | 4.571 s | 0.219 s | exact |
| Offline, SW installed | 12.878 s | 12.979 s | 0.101 s | exact |
| Offline, packed asset deleted | 13.445 s | 14.180 s | 0.735 s | original fallback exact |
| Install-only, first app launch offline | 7.039 s | 7.204 s | 0.165 s | exact |

The very slow software-rendered offline run demonstrates that reducing
network requests is not sufficient. In this series the time between base
and height is at most 0.499 s with packed heights; two launches timed out the
intro surface before actual textured readiness. Do not equate that timeout
with a successful 3.5 s handoff. The primary next bottleneck is exact base
decode/merge and startup CPU scheduling. No physical iPhone test yet.

### QA performance graph prototype

`build_report.py` generates a self-contained HTML timeline from
`browser-results.json` and `cache-results.json`, with comparison and offline
scenario selectors, FCP / fields0 clocks where available, and separate marks
for actual base, full terrain, full 4096 swap, visibility and splash end.
It warns about timeout rather than treating it as texture readiness.
Frame-time/orbit data is explicitly excluded until collected. Open
`startup-timeline.html` in a browser; no library or network dependencies.
Optional `report_mcp_probe.py` exercises both selections at phone widths with
Chrome DevTools MCP.

## Next visual and performance pass

The previously approved still intro, pin styles and land masks stay fixed.
Follow `tests/visual401d-proposals.md` for the separate MCP-backed visual
concepts, with the higher priority order now:

1. Exact full map first: instrument worker post/receive, bitmap decode per
   asset, GPU submission, first frame with full base + relief, FCP, actual
   handoff, first successful rotate/pinch. Investigate decoding before large
   GPU allocation, deferring nonessential drawing/CPU work before handoff,
   and exact prepared data only for repeat/offline. Audit native iPhone
   WebKit, cold/warm/install-only-offline, low-memory/context loss and
   reduced-motion/skip. Only adopt packed heights with exact readback on
   WebKit plus fallback and cache gates.
2. Splash and handoff: same final camera and light across the last visible
   splash and first true map frame. Keep the 3.5 s target and approved visual;
   don't extend animation to hide delivery delay. Compare a subtle progressive
   light/relief reveal only if 2.5–3 s cannot be reached with exact data.
3. Globe: keep full terrain, coastline, islands and pins. A/B thin directional
   atmosphere versus the current rim at equal camera and light, including
   black/grey-ocean appearance as a separate optional skin, not a default.
4. Sky/comets: bounded depth/parallax, no changes during pinch, small cold
   comet head and short uneven tail, preserving 3 trajectories and 35/45/20
   probabilities; no animation over UI/globe. Test in real app before adoption.
5. Performance display: separate startup timeline (fetch, decode, upload,
   actual ready, visible, end) and interactive frame-time series (p95, spikes,
   dropped/long frames, zoom, estimated texture allocation). Show cold,
   repeat and offline independently; compare p95 on physical 60/120 Hz devices.

The preceding 3 MCP/tool checks are documented in the previous review. New
evidence here is real browser texture readback and the QA timeline prototype. The 3D design
proposals remain in the previous review; Blender live MCP connection was not
available in this headless workspace, and Three.js is only an independent
prototype, not a replacement for the app's custom WebGL.

The Chrome DevTools MCP smoke test (38 tools available) passed both graph
views: four cold comparison runs and five cache/fallback runs at 393 CSS px;
the narrow 320 CSS px view had no horizontal overflow. Both rendered
screenshots were inspected; the target markers were separated into a labelled
legend to prevent overlap on a phone. This is a startup-chart prototype, not
a change to the actual application's performance UI.
