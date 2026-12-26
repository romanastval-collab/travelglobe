# M9 — shader setup and startup isolation (v403)

**Not promoted; Main untouched.** M8 is preserved at `21eb529ca27b1461f7d4064982378b0b94b79e59` (checkpoint branch `checkpoint/world-visual-m8-21eb529`), its preview at `850788122e3a4fecb1e957644ca015f97bd35c96`. The current Main base is `72208acb07a99c9d3b98cade517474570b3992aa` (v403). The previous independent recovery archive SHA-256 is `3f44061d406649a59dc28d73f8278c6fbaea2113736cdd82e21869b21bad2297`.

## Candidate

`m9shader=1` is an opt-in isolated preview. Queue the original main and base-merge GLSL links before querying link status; share the identical vertex source across these two programs; detach/delete source objects after successful link (linked executables remain), roll back failed batch to the original compile path. Lazy programs use the same cleanup pattern. No GLSL edits, no LOD/frame cap, no texture quality/size or visual design change, no persistence/data change. No automatic release. M6/M7/M8 flags remain optional. All old renderer and update semantics remain intact.

## Installed cache experiment

Headless Chromium 158, 393×852, DPR1, SwiftShader, new browser process and context per A/B/B/A run, existing synthetic trips fixture. Installed-first, hard same-tab navigation, fresh offline (existing SW). No readPixels before timed first/repeat. After timings, verify base/relief GPU textures vs the original reference SHA and actual globe framebuffer at 3 fixed poses. Preserve raw runs, not just averages.

All four offline launches match the reference base and packed full-relief hashes and all three screenshot-independent raw GPU framebuffer hashes. Both candidate offline forced context restorations match original base and height. No page/HTTP/GL errors. Offline critical resource transfers zero.

Startup shaders: four source shader objects + four compile-status checks → three + zero, with three deletes and four detaches. Control keeps two attached source objects in each of two linked programs; candidate keeps zero. The measured phase is shorter in most, not all comparisons. Do not equate object counts with GPU memory bytes or infer total startup improvement causally from these small, variable samples.

| Scenario (2 runs each, ms median) | Base A/B | Relief A/B | Intro end A/B |
|---|---:|---:|---:|
| Installed-first | 5631 / 5049.5 | 6578.5 / 5236 | 7378.5 / 6728 |
| Same-tab | 12135 / 10541.5 | 12299 / 10598.5 | 13044.5 / 11467.5 |
| Fresh offline | 4040 / 2200.5 | 4346.5 / 2347.5 | 5227.5 / 4062.5 |

Same-tab new-document first JS reached 7795/6327ms in the two candidate runs. This remains a browser lifecycle/teardown bottleneck (M6 trace: FrameDestroyed/GpuChannel::OnDestroyCommandBuffer); software GPU timings are variable, not physical iPhone certification. No forced context loss at navigation, no refresh interception, no user data or update flow changes.

## Reproduce

```bash
python experiments/overview/build_packed_height.py
python experiments/m9/build_preview.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=pair python -u experiments/m9/probe.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=cold python -u experiments/m9/probe.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=fault python -u experiments/m9/probe.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=legacy python -u experiments/m9/probe.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=idle python -u experiments/m9/probe.py /new/isolated/m9
python experiments/m9/packed_base_audit.py /new/isolated/m9
CHROME_PATH=/path/to/chromium MODE=rgb-audit python -u experiments/m9/probe.py /new/isolated/m9
python experiments/m9/gate.py .baseline-out/m9/pair-1.json .baseline-out/m9/cold-1.json
```

All previously agreed quality, performance and no-Main gates stand. Targets: base/full relief each at most 3 sec (all three launch paths and cold), no added peak estimated GPU texture memory, native fixed-quality physical-device interaction p95 <=18.5 ms at 60 Hz with adequate samples, no >50 ms interaction stall, no >1% >25 ms, no p95 regression >1 ms. Physical iPhone/Mac, high zoom, actual touch, offline/fallback/restore and release QA required. A failed gate does not erase the experiment; it remains a reversible opt-in.

## Next visual proposals (not implemented)

- Splash → globe: use M6 composite hand-off and exact existing surface; avoid a second simultaneous GPU renderer, eliminate mismatched brightness and rotation at the transition. Verify that true main texture and relief are ready within the approved splash duration, never conceal sluggishness by lengthening it.
- Globe: after testing the static base RGB pack, retain the original mask LUT and all geography/snow/relief detail. Only integrate if cold and cached decode/upload improve at exact readback.
- Comets: existing trajectory math and weighted variants; tune head/tail alignment and taper by redistributing existing gradient energy, no extra particles, no extra glow passes. Use M6 geometry and scene tests plus device frame gate.
- Star sky: reuse current procedural points, opacity/size distribution and layered canvas; no extra stars or layers. Refine brightness/contrast in each theme by replacing parameters rather than increasing draw count. M8 exact culling remains optional.
- Atmosphere: use existing halo gradient and geometry, compare silhouettes in dark/light and full zoom. No new full-screen filter or post-processing.
- Chrome DevTools for actual renderer/load trace; Three.js MCP only for independent design geometry experiments (the app is custom WebGL/Canvas; do not migrate to Three.js); Blender offline for relief and lighting reference, not a new runtime asset or engine unless verified. The three local MCP processes completed handshake; interactive Blender socket still unverified in headless environment.

## Cold and fallback outcomes

Four independent browser starts with service worker blocked, same A/B/B/A order; cold median base 4341 / 4678.5ms, full relief 5009.5 / 4821.5ms, intro end 6246 / 6655ms. The primary-texture and intro medians regress by 337.5/409ms, exceeding M9's 100ms diagnostic no-regression tolerance. Raw base, height and three fixed-pose pixels remain exact across all four starts. **Keep the candidate off by default.** Do not claim a whole-app speedup.

Forced first-link failure: candidate allocations freed (3 shader deletes, 2 program deletes), baseline recompiled successfully, exact base/height and fixed-pose output. Separate original relief route (`packedhl=0`) also yields exact reference texture hashes; original relief and lazily created blur program both work with zero attached shader source objects, GL error 0. This previous fallback is slower (full relief 9408ms in that diagnostic); retain as fallback, not the normal hot path.

Static merged base pack: two lossless WebP candidates generated without any dynamic alpha. Original 894158 bytes, candidate 2386678 bytes (2.669×, +1492520 bytes). This is an offline R&D candidate only, not integrated in preview/source assets. The compressed download penalty makes it unsuitable as the default cold path without further redesign, regardless of RGB result.
Both RGB halves matched SHA-256 of the existing actual browser GPU base RGB exactly (no user alpha included). No browser decode/upload benchmark of the new pack yet; not promoted.

## Repeat navigation diagnostics

Stopping auto-spin/gestures and waiting 1.2s did not make the old document truly idle (dirty remained true, no upload jobs); the next document's init was 16765ms, base/full relief 19734/19817ms. **Not a fix.**

Separate test-only `MODE=quiescent` suppresses future old-document animation-frame callbacks, counts actual WebGL draws and waits 800ms. Draw count 8→8, jobs 0→0. New-document init still 5860ms, base/full relief 9497/9625ms, exact texture and fixed-pose hashes; no GL/HTTP/page errors. This is one controlled diagnostic, not a causal timing comparison. The delay persists even after no new draws. No pagehide context loss, no refresh interception, no navigation delay or lifecycle change in product code. Next experiment should compare retained same-document PWA resume vs actual browser teardown (the explicit version-update path must still reload normally).

```bash
CHROME_PATH=/path/to/chromium MODE=quiescent python -u experiments/m9/probe.py /new/isolated/m9
```

## MCP check

Recovered the isolated local MCP setup after environment reset. Three.js 0.5.0 (69 tools), Chrome DevTools 1.17.0 (38 tools), Blender MCP (14 tools) handshake passed. Chrome DevTools MCP opened the *actual* local M9 preview and read ready=true, relief=true, WebGL canvas=true, batched shaders=true, GL error=0, 2 sky canvases, worldStarted=true. First two MCP client invocations needed page-ID/schema correction; final read-only smoke succeeded. No migration to Three.js or interactive Blender connection claim, no paid service. The actual performance measurements used Playwright/CDP; MCP smoke is not a timing test.
