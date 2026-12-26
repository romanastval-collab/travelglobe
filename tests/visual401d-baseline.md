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

## Experiment 4 — memory and startup (401-visual-m1, separate branch)

- Full-world base uses four 1024-row boot strips instead of sixteen 256-row merge strips. Reuse 2048×1024 scratch as RB source and a temporary 2 MiB gray source; write final RGBA into base FBO with the same FS_A math, no copyTexSubImage2D on the boot path. If FBO is unavailable or decoded image is too tall for the scratch, use the existing merge path. Detail tiles keep the original 256-row budget. HL/ice use larger initial strips, and shaders/program/texture for height and own blur are deferred. The worker starts early, and partial/stale decoded bitmaps are closed on errors/context restore.
- Removed unconditional L1 warm-up at globe overview. L1 (64 MiB) and own-blur texture (8 MiB) allocate on demand, and release after 60s below k=1.3 when no jobs/loaders are busy. Compressed bins remain available for repeat zoom. This avoids ~72 MiB of **allocated texture storage**, not a measurement of total process/driver memory. Actual k=2.2 → k=1 test (shortened 200ms idle configuration): one tile baked, L1/blur allocated, both released, base still ready, zero GL errors.
- Both full 4096×2048 RGBA base and 2048×1024 RGBA heights were read back, split by 256 rows, hashed and compared against the previous visual commit in the same fixture/environment. Exact sampled-by-all-bytes SHA-256 aggregate: base a372a8f78c0890d05f7e91485caa5e32984e4b1adfa1c409986a53d2a9559088; heights 6baf6a0d83eba42c071772899d6cae92c00c9229b16dc25dc02442f4d1aaa30d. These are aggregate SHA-256 of row-block SHA-256 strings; not hashes of compressed WebP files.
- Branch-specific shell version 401-visual-m1 prevents mixing cached app/shell versions. GLOBE_SHELL now includes ice6.webp for first installed offline startup. Bulk flag prefetch no longer starts on activation, and is requested after intro/settled primary loading (bounded delay, idle callback); concurrency 3 instead of 8. Visible flag requests still cache on demand. On loopback, the test registers the actual SW explicitly because the production app auto-registers only under HTTPS. Production flag-prefetch timing on HTTPS/iPhone still needs separate validation.

### Actual final browser diagnostics

Fresh Chromium 158, 393 × 852 CSS px @ DPR 1, SwiftShader, fixture data, local server. Cache test uses actual SW and turns off all network for offline cases. Time origin below is w-fields0 (not app launch/FCP). CPU/software GPU contention is variable; do not treat these as iPhone performance figures.

| Scenario | Base (ms) | HL (ms) | Notes |
| --- | ---: | ---: | --- |
| Cold (final cache suite) | 6701 | 7009 | Both hashes exact; no SW controller |
| Warm (installed SW) | 5492 | 9464 | Both hashes exact; SW controller |
| Offline (repeat SW navigation) | 4715 | 8574 | Both hashes exact; offline |
| Install-only offline (fresh context, no preceding app visit) | 4281 | 5118 | Both hashes exact; offline |
| Separate memory/zoom test cold | 5883 | 6032 | Correct GPU memory allocation/release |

The initial direct GPU candidate once measured 5265/5437 ms against the preceding trial 7060/7854 ms; later controlled runs vary and still exceed the target. Previous visual loader had another trial at 5255/25523 ms; no claim that every cold/warm run is faster. A task-driven boot pump experiment did not demonstrate a consistent gain and was not integrated. A precombined lossless RGB experiment would add ~1.49 MB compressed network traffic, so it was not integrated.

`CHROME_PATH=/path/to/chromium MODE=cache python tests/fields_memory401_browser.py`: **PASS**, all four launch scenarios, identical texture hashes, actual ice mask, zero GL/page/nonflag HTTP errors. `MODE=memory`: **PASS**, actual zoom and idle eviction. `MODE=legacy`: comparison-only, prior checked fields.js needed in .baseline-out. The sparse snapshot excludes most flags (not a complete offline flag library test). Existing deterministic tests (intro 8/8, sky 10/10, comets 63/63) pass. Full 34 browser tests, physical iPhone/Mac and a timed 3.5-second performance release gate remain outstanding. No Main updates or production deployment.
 
See `tests/visual401d-proposals.md` for the separate Chrome DevTools MCP/Three.js MCP/Blender visual review and next-step A/B proposals. No visual redesign was applied to the production renderer.
- Final intentional-failure checks: MODE=fallback **PASS** (base request aborted, new HL6 reserve renderer drew nontransparent pixels, zero GL/JS/HTTP errors); MODE=noheight **PASS** (HL transfer aborted, full base remains ready and center hittable, no JS/HTTP errors).
- Actual WEBGL_lose_context loss/restore: **PASS**; base and full HL aggregate hashes matched before/after, ice reloaded, zero JS errors. Reproduction: `CHROME_PATH=/path/to/chromium python tests/fields_restore401_browser.py`. SwiftShader restoration took variable time; not a physical iOS background/foreground test.
