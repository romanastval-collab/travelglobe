# World Visual Engine M4 — exact boot bookkeeping and scratch lifetime

Experimental overlay on branch `feature/world-visual-engine`, based on M3
`5a8d143e8c49d34be7d86749affd969246bfd968`. Main and application sources
are not edited. Fixture data only. No UI, country geometry, routes, pins,
splash timing or asset-network format is changed by the selected startup
candidate. This is not a production release.

## Actual defect and correction

A base half's generation was captured when its decode job was queued,
before the first real ownership LUT was written. When it had already
been uploaded with the current LUT, later `catchUp` could still re-bake
the entire half. The M4 candidate records the actual LUT generation of
each boot strip; a uniform half can be declared current, while a mixed
half is marked generation zero and conservatively re-baked. Subsequent
ownership changes still use the existing dirty rectangles and shader.

Once both halves are complete, M4 frees the existing 2048×1024 RGBA scratch
and framebuffer. It recreates the same 8 MiB allocation only on the next
actual `bakeA` or `bakeOB` call. Texture resolution, shader calculations,
the permanent base and packed height assets are unchanged. The savings
is 8 MiB of **allocated scratch capacity at settled overview**, not a
measured process/device RSS or peak memory reduction. When a later zoom
or edit requires the scratch, it returns; no claim that 8 MiB is always
saved. The M3 temporary height-saving result remains independent.

An exploratory M4a also tried suppressing hidden drawing while height was
pending. It is not the selected variant: the still handoff must be able to
submit a real frame once the base is ready. The selected `patch.py` leaves
the M3 app handoff identical. Its marks and exact readbacks are recorded
separately from `exploratory-hidden-relief-results.json`.

## Measurement — all timings in seconds

393×852 CSS px, DPR 1, Chromium 158, SwiftShader, localhost, fixture only.
CPU and software GPU timings are variable. No physical iPhone test or
hardware FPS claim. The following table stores both clocks (from navigation
and FCP). The target is full relief **within 3 s of navigation**, not merely
3 s after the splash first paints.

| Scenario | Base (nav) | Full relief (nav) | Base (FCP) | Full relief (FCP) | End (FCP) | Bakes | Scratch |
|---|---:|---:|---:|---:|---:|---:|---:|
| m3-cold-1 | 1.976 | 2.170 | 1.412 | 1.606 | 3.509 | 2 | 8 MiB |
| m4-cold-1 | 1.741 | 1.811 | 1.389 | 1.459 | 3.551 | 0 | released |
| m4-cold-2 | 2.253 | 2.458 | 1.941 | 2.146 | 3.554 | 0 | released |
| m3-cold-2 | 1.770 | 1.867 | 1.534 | 1.631 | 3.512 | 0 | 8 MiB |
| cold | 9.605 | 9.952 | 7.317 | 7.664 | 8.178 | 0 | released |
| repeat | 6.681 | 6.724 | 0.737 | 0.780 | 3.518 | 0 | released |
| offline | 2.616 | 2.664 | 1.848 | 1.896 | 3.557 | 0 | released |

| install-only-offline | 4.424 | 4.602 | 3.988 | 4.166 | 4.941 | 0 | released |

Both selected M4 matched cold runs met the navigation target (1.81 and
2.46 s to full height). M3 controls also met it, and one M3 control was
faster than its pair, so no stable speedup percentage is justified.
The SW-series cold outlier is real: base and relief 9.605/9.952 s from
navigation. Its unexplained 5.259 s gap between photos setup and intro
start is a specific place to profile next, not evidence that the file
decode or network was slow. The repeat run had 0.780 s after FCP but 6.724 s
from navigation (FCP 5.944 s); this is not a fast full launch. Offline was
2.664 s from navigation; first app launch after install while offline was
4.602 s, also outside the target. Cached resources base, metadata, worker and
packed relief all transferred zero network bytes on repeat and offline.

The complete base and height GPU readback digests match the M3/M2 reference
in every selected run, including change/revert and WebGL loss/restore.
Both selected M4 cold runs performed zero startup re-bakes, compared with
two in one M3 control and zero in the other. The equivalent 8,388,608
unnecessary pixels in the first control are eliminated in M4. The scratch
returns only when needed: the changed/reverted ownership test re-created it,
performed two small dirty-rectangle bakes totaling 8,704 pixels, then
recovered the baseline texture hash. The mixed-generation fault injection
actually changed the LUT during the first half, triggered one conservative
4,194,304-pixel re-bake, and restored the exact base hash. During forced
WebGL restore the scratch was again released; old startup marks are not
used as a restoration performance benchmark.

## Reproduce

Python 3, Playwright, Chromium, Pillow/numpy (for the existing packed asset
generator). The MCP sky probe additionally uses Chrome DevTools MCP with
local Chromium and the Python MCP client. From repo root:

```bash
python experiments/overview/build_packed_height.py
CHROME_PATH=/path/to/chromium MODE=compare REPS=2 python -u experiments/m4/probe.py
CHROME_PATH=/path/to/chromium MODE=cache python -u experiments/m4/probe.py
CHROME_PATH=/path/to/chromium MODE=update python -u experiments/m4/probe.py
CHROME_PATH=/path/to/chromium MODE=mixed python -u experiments/m4/probe.py
CHROME_PATH=/path/to/chromium MODE=restore python -u experiments/m4/probe.py
CHROME_PATH=/path/to/chromium MODE=install-offline python -u experiments/m4/probe.py
node tests/still401_handoff.mjs
python experiments/m4/sky_patch.py
node tests/sky401_camera.mjs ../.baseline-out/m4/sky401.mjs
node tests/comets401.mjs
CHROME_PATH=/path/to/chromium python -u experiments/m4/sky_mcp_probe.py
```

Timeline `startup-timeline.html` has the navigation, FCP, and Fields
start clocks, measured stages, zero/actual re-bake counts, and scratch
state. It is a standalone diagnostic, not a new user-facing screen.
18 group/clock/viewport combinations (320, 393, 1000 px) verified without
horizontal overflow. Splash handoff baseline unchanged: 8/8 deterministic
gates pass. No request was made to force an altered splash.

## Graphics: optional A/B in actual sky renderer

A is the existing appearance. B: distant parallax .006→.0025, medium .04→.022,
bright tier differentiated .020–.037; original seeds, camera, star positions
on pure zoom, occlusion logic, and schedule retained. Comet path and frequency
unchanged (63 paths and 100,000 seeded choices tested, 35/45/20, no repeats);
B reduces trail lengths 31/46/36→26/38/30 CSS px, glow radius 4.2→3.4,
and replaces the same-width three strokes with a tapered filled ribbon and
thin outer trace. A's original sky command hashes match 10/10 baseline
camera scenarios. The actual Chrome DevTools MCP 38-tool session captured A/B for all three
comets and sky. Same fixed camera and fixed trajectory phases. In the
trail canvas 164→96, 227→132, and 182→111 nontransparent pixels respectively
(~39–42% fewer pixels), with zero pixels entering the disk in all six
samples. Both variants preserved bright-star position on zoom, stopped on
pointer-down, hid sky in map and at full-disk zoom, restored the field
on exit, and had zero WebGL errors. The test samples are not a full motion
or FPS benchmark; the console warning is from test readback, not a JS
or renderer error. The actual screenshots form a separate user review
artifact. B is a visual proposal and not a measured FPS gain.
The preview defaults to A, with B only on `?demo=1&m4sky=B`.

## Isolated preview

```bash
python experiments/m4/build_preview.py /tmp/travel-lights-m4
python -m http.server 8765 --directory /tmp/travel-lights-m4
# Mac: http://localhost:8765/?demo=1
# Optional B: http://localhost:8765/?demo=1&m4sky=B
```

Export validated in a separate directory (35 MB working snapshot, JS
syntax checks passed, matching preview app/SW version handshake). The
export is a local QA build, not a separate published HTTPS deployment.
For iPhone, use a unique test HTTPS origin without existing real user
localStorage/service worker. Do not serve on the production origin.

## Next gate

Instrument first navigation and the long setup interval from photos to
intro (Globe construction, ring prep, layout, syncGlobe, renderSheet,
module/style loads and Long Task entries). Avoid hiding a bad startup by
moving the FCP clock. Validate on a native iPhone with DPR 3, cold/repeat/
offline install + launch, surface handoff recording, and real zoom/orbit
frame-time series. Do not merge solely from this software benchmark.
