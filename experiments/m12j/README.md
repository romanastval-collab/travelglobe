# M12j — exact hidden drawing-buffer allocation, generation receipt, comet dirty clear
**Experimental / DO NOT PROMOTE.** Parent M12i `4c3ca458335076c2916915a46ef9e79d9b04fb4a`. Main at entry `31fae0fb96388cea9e6bd0296e5b7c3ff1643a16`, published graphics test runtime M12b `622ff38208a48164cf86621c32a88493a3492c81`. Only new experiment files in feature branch. Main unchanged.

## Changes (all opt-in)
- `m12jorder=1`: leave the existing early transfer/worker decode untouched, defer GL prewarm to the ordinary app boot after catalog requests have been started. Avoid possible early driver competition with app module initialization. This experiment is not consistently faster.
- `m12jsize=1`: after the existing actual hidden still-scene gate knows final geometry, allocate the exact current drawing-buffer dimensions once, before the first full draw. Same formula, DPR, step, size, scene, textures and shaders; only changed dimensions assigned; draw still authoritative if geometry changes. No extra clear, draw or texture; do not activate for map, interaction, hidden document, loss, offscreen canvas, zoom or restored epoch. Drop gate references on handoff or loss.
- `m12jverify=1`: handoff needs a real draw submission for the current gate/epoch/base generation with healthy context; full relief receipt requires the existing blend, actual packed height/ice and no debug height disable. A dark fallback that merely reports `_FG` is not counted as full. Existing deadlines/fallback behavior unchanged. No `gl.finish` or readback in timed path; real presentation is not guaranteed by submission receipt.
- `m12jprofile=1`: one-shot marks for first real hidden draw, allocation and GPU submission.
- `m12jcomet=1` (requires prior M12g SKY flags), C/D only: clear the padded cumulative union of all previously painted comet geometry rather than whole trail bounds. Retains the globe clip and repeated clearing of potential antialiased edge residuals. Same path coordinates, time, colors, radii, haze, gradients, strokes, geometry. A/B unchanged. Test sequence hook is reachable only from existing M4 visual diagnostic flag. All 1,488 actual consecutive Canvas2D frames exactly match controls in two DPRs. Mean C/D cleared area 39.70% of full (about 60.3% less), not an FPS result; native frame time and energy remain unmeasured.

## Evidence
- M12j unit scenarios (sizing formula, skip guards, receipt and invalidation), previous M12i unit pass. 245 common files unchanged vs M12i. Five files changed (app, fields, early startup, sky, SW version only); no modified asset image, geometry, CSS, shader source, original textures or user data.
- Eight actual animated-splash navigations, same M12h baseline flags, M12i off, independent browser processes in opposing orders control/order/size/combined and combined/size/order/control. SwiftShader 160×320 DPR1; local synthetic data. Zero errors and step unchanged (1). Medians (ms from navigation):

| Variant | Base | Relief | First full submitted frame | Actual field draw | Buffer resize within draw |
|---|---:|---:|---:|---:|---:|
| Control | 4757.5 | 4964 | 5187.5 | 110.95 | 105 |
| Order only | 5543.5 | 5817 | 6415.5 | 141.8 | 119.5 |
| Size + verify | 3377.5 | 6853 | 3530 (one observed, other fallback) | 15.55 | 1.5 |
| Combined | 5253 | 5389 | 5657 | 15.35 | 0 |

Combined field draw segment decreased 86.2%, with no buffer resize inside that draw. Allocation was shifted earlier (33.1ms and 479.1ms); no trustworthy end-to-end cold speedup. Combined first full frame still worse than current control; zero of two met nominal clock. No default activation. One size-only test revealed a base-only fallback at 4183ms, full relief later at 10440ms; its receipt correctly did not claim a complete frame. Do not compare its one recorded full frame as a balanced median. Native GPU/frame distribution evidence absent; software render variance severe. Actual no quality degradation cannot be proven from timing alone.
- Real Fields mini-rig (M12i kick retained independently) control/candidate/injected loss during first shader compilation PASS. Two actual offline context restorations no critical network requests; initial and restored GPU texel samples byte-identical, GL error 0. Real full app with combined M12j flags also restored twice (current generation, full base/relief/ice and real rendered globe, no JS errors or repeated critical requests). Restore-event to full frame 2385ms and 1653ms; trigger-to-loss-event driver delay 17337ms and 11794ms; native stability not yet proven.
- Sky/commet: 48 sequences × 31 consecutive frames (A/B/C/D, 3 paths, 2 DPRs, several positions/radii including fractional coordinates); 1488/1488 SHA256 pixel matches, star fields and rotated sky equal. C/D mean clear area ratio 0.3970, range 0.3432–0.4567; A/B unchanged. No claims about real-device FPS based on clear area.

## Reproduce
```sh
python experiments/m12j/build_preview.py /absolute/new/preview
node experiments/m12j/unit.mjs /absolute/new/preview
node experiments/m12i/unit.mjs /absolute/new/preview
python experiments/m12j/startup.py /absolute/new/preview
ORDER=candidate,size,order,control OUT=experiments/m12j/startup-reverse-results.json python experiments/m12j/startup.py /absolute/new/preview
python experiments/m12j/sky_pixels.py /absolute/new/preview
python experiments/m12j/rig.py /absolute/new/preview
python experiments/m12j/app_lifecycle.py /absolute/new/preview
python experiments/m12j/gate.py
```
CHROME_PATH selects Chromium. Raw large reports in Git compressed with gzip; use `gzip -dk experiments/m12j/*.json.gz` before gate if necessary. Recovery archive also contains original JSON plus previous archive and exact preview overlay.

## M12k next / release rules
Use paired actual native GPU Mac and physical iPhone runs. Assess timing from navigation and exact full-frame submission/presentation before nominal splash, not shortened animation/changed gate. Candidate for follow-up: one final-sized drawing buffer before context creation where verified real viewport is known, avoiding a resize after creation. Compare with old prewarm and deferred GL without guesses about LUT or viewport. Retain M12j precise frame receipt and independent C/D comet experiment; benchmark quality, zoom, sky, comets, splash, day/night, map and restore individually. Cold/warm/offline, memory and real p95/p99 are still gates; no Main edits or merging old v403 tree. M12l then final startup gates; if 1–2s cannot be established, disclose architectural blocker instead of endless M12 substeps. M13 visual polish, M14 isolated latest-Main semantic integration/QA, M15 release candidate only after approval.
