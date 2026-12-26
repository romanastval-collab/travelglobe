# World visual-engine — 401d reference (26 Dec 2026)

Base: `91b0c729d6951ffe24e05b57a8251186eff9443e` (published Main, merge #57). All work is confined to `feature/world-visual-engine`. The cloud runtime snapshot was reconstructed from 218 verified Git blobs (not a full checkout; unrelated historical tests and most flags are excluded). `SHELL`, `MEDIA_SHELL`, and `GLOBE_SHELL` mandatory files were present. Real app, fixture `trips_main.json`, no personal data.

## Reference checks before any engine changes
- Existing renderer: custom WebGL + Canvas; 401d sky uses `js/sky401.js`. Three.js is not a runtime dependency. No engine migration.
- Default 401d startup uses `stillIntro`, synchronized to first-contentful-paint + 3500ms, with an additional reveal when surface textures are ready. `w-go` → `w-end` is **not** total startup duration.
- Comets: 63 trajectory/clearance checks passed; 100,000 deterministic choices: 35,034 / 45,075 / 19,891. No repeated adjacent route.
- Actual Chromium 158 browser run at 393 × 852, DPR 1, SwiftShader software GPU, service worker blocked for an isolated application diagnostic. Cold and subsequent navigation both reached `w-end` and `fields.ready`. The latter showed `canvas#globe` at center. On cold navigation the first readiness sample did not yet hit `canvas#globe` (diagnostic check failed). This does **not** establish a persistent bug on an iPhone; distinguish `fields.ready`, visible canvas, and first successful input in follow-up.
- After subsequent navigation: `w-go` → `w-end` = 3423 ms. Cold `w-end` preceded `w-fields` (4498 vs 7408 ms since the document time origin). Real gesture changed longitude −75.7° → −48.4405°, bright star CSS transform changed, both sky canvases attached. 0 page errors / local HTTP errors / failed local requests during this run.
- Cloud rAF intervals were unstable (software renderer and too few cold-start frames); DPR 2 screenshot timed out. No valid mobile FPS baseline and no claim of a speed-up. Repeat on physical iPhone/Mac with matching viewport, DPR, data, cold/warm cache and PWA state.

## First controlled experiment
`sky401.js`: cache procedural fine-star base positions, radius, brightness and color per viewport size; preserve seed, operation order and output. For 393 × 852 CSS px, avoid regenerating 212 stars (848 pseudo-random steps per redraw). No change to comet schedules, camera, globe, title, pins, routes or layout. Actual GPU benefit is not yet measured.

`node tests/sky401_camera.mjs` compares ten exact 401d Canvas command/bright-star state hashes (initial, rotation, zoom, rotation again, simplified stars, full-globe occlusion, zoom out, resize, reduced-motion and map). The original and optimized module both pass 10/10. This is deterministic drawing-command equivalence with a mocked Canvas, not a pixel screenshot or full-browser post-change QA.

`node tests/comets401.mjs` passed 63/63 after the experiment.

`CHROME_PATH=/path/to/chromium python tests/visual_probe401.py` is an isolated diagnostic; it starts a local loopback server unless `BASE` is supplied, uses fixture data and writes `.baseline-out/report.json`. Optional `DPR` and `SCREENSHOTS=1`. The strict early cold-hit check failed in the reference run; it is not a passing release gate yet. Full browser suite and physical device checks are still outstanding.

## Experiment 2 — wait for visible surface before still-intro handoff

The 401d still-intro previously ended on an independent CSS clock even if `#globe` was still hidden. The new bounded gate preserves the original 3500 ms first-paint clock on fast loads; only the slow path delays the controls fade until the surface is visible. Pending surfaces get a render-frame opportunity and a hard 5500 ms fallback from `stillIntro` entry; the late controls fade remains 400 ms. A skip immediately restores visibility, and cancellation clears timers/listeners. No design, camera, textures, pins, routes, or normal startup duration were changed.

- `node tests/still401_handoff.mjs`: 8/8 deterministic cases passing (ready, early async, late, timeout, skip, frame starvation, watchdog cancellation, already-late app startup). The actual function is extracted from app.js, fake clock / DOM.
- `MODE=slow CHROME_PATH=/path/to/chromium python tests/visual_handoff_browser.py`: **PASS**, real Chromium 158 / SwiftShader, 393 × 852 CSS px, DPR 1, service worker blocked, 4.5 s delayed base request. `w-fields` 6666 ms, `w-intro-surface-visible` 6709 ms, `w-end` 7139 ms; center hit `CANVAS#globe`, visibility `visible`, pointer events `auto`, control opacities `[1,1,1]`, no JavaScript or HTTP errors. Absolute cloud times are diagnostic only.
- `MODE=skip ...`: **PASS** with deliberately aborted base texture, surface released at 6066 ms, end 6126 ms, center hit globe, all controls visible, no JavaScript errors. Two 404s (`img/relief/hb0.webp`, `img/relief/shade0.webp`) are absent in the original repository tree; investigate separately as pre-existing fallback asset references. This is not a clean offline/fallback release gate.
- Existing deterministic sky and comet regression checks: 10/10 and 63/63 respectively.
- No physical-device measurement, full 34-test browser QA, or confirmed startup speed improvement yet. The gate fixes ordering, not texture transfer/decode time.

## Experiment 3 — repair reserve textures and overlap globe startup

The old fallback requested `img/relief/hb0.webp`, `shade0.webp`, `base.webp` and higher tiles that are not in the 401d tree. The reserve renderer now reuses the already-shipped 2048 × 1024 packed HL6 (signed quadratic elevation R and relief G), whose URL is already in GLOBE_SHELL. The ocean shader stays below the vector land fill; the retired RGB base is not replaced with a new dataset. If HL6 or WebGL is unavailable, the vector path remains. This is intentionally a simplified emergency rendering, not pixel-equivalence to the primary globe.

Fields now starts base and metadata transfers before shader compilation finishes; both decoders share one downloaded buffer. Secondary (height/ice) transfer begins as soon as the base bytes arrive. Each base half enters the GPU merge queue upon decode; secondary decode begins after both halves are queued and overlaps their upload. FIFO keeps both base merges ahead of secondary GPU jobs. The optional 64 MiB warm-up waits for settled height loading and an inactive gesture/intro (bounded retries; real zoom still allocates on demand). Stale initialization completions are guarded by generation and unused decoded strips are closed. No assets, primary texture resolution or shader palette changed.

Controlled local Chromium 158, 393 × 852 CSS px, DPR 1, SwiftShader, service workers blocked, fresh browser contexts; original 401d fields.js served by MODE=before, other visual-branch files held constant:

| Stage (relative to w-fields0) | 401d loader | New loader |
| --- | ---: | ---: |
| Base bytes available | 4630 ms | 2575 ms |
| Both base halves ready | 7909 ms | 7060 ms |
| Full heights ready | 9213 ms | 7854 ms |
| Still-intro ends | 8617 ms | 7557 ms |

The first proposed schedule (secondary decode after ready) delayed full heights in a trial; it was discarded. Final primary trial: both halves ready at 7790 ms, heights decode begins at 5537 ms after both halves queued, full heights at 8584 ms (document clock); zero page/HTTP errors, center canvas globe. One comparison each is diagnostic, not a statistically established speedup or a physical-device measurement.

- `MODE=primary`: PASS, actual browser and pipeline-order assertions.
- `MODE=noheight`: PASS with deliberately aborted HL6 transfer. Base ready, heights absent, center globe; zero page/HTTP errors. Bounded intro timeout was exercised under slow cloud rendering.
- `MODE=fallback`: PASS with deliberately aborted primary base transfer, fallback HL6 loaded and rendered, nonzero sampled alpha, no WebGL/page/HTTP errors and no obsolete relief requests.
- Regression checks: still-intro 8/8, sky 10/10, comets 63/63.
- Reproduce: `CHROME_PATH=/path/to/chromium MODE=primary python tests/fields_startup401_browser.py` (also fallback/noheight; before needs the original fields.js in .baseline-out). Full browser suite, real iPhone/Mac, PWA warm/cold cache verification and visual screenshots of fallback still outstanding. Branch-only engineering iteration; no Main release and no service-worker version bump.
