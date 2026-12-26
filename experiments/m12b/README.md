# M12b — M12 continued: first cold render and early singleton

**Status: tested experimental candidate; promotion BLOCKED.** Prior M12 source checkpoint `fc1593cf42e5282143c8cfc06b1bdfd63668f7e3` and runtime preview `df6e5ebb16a2dbcfd1814a3e364929448680c65a`, nested verified M12 archive SHA-256 `9a1cb15ee4581839688444d2a26e960a43d32894a234861c57dcee6ced830bc1`. Main v404 observed at turn start `31fae0fb96388cea9e6bd0296e5b7c3ff1643a16`; no Main writes. All opt-in on the separate v403 graphics runtime. No new source art, texture maps, shader formulas, LOD, LUT, comet/sky geometry, target resolution, user data or forced animation delay. Build `python experiments/m12b/build_preview.py /empty/new/path`. The actual Main v404+ UI must be semantically preserved later; do not merge the old preview tree wholesale.

Final runtime preview SHA `622ff38208a48164cf86621c32a88493a3492c81` in `preview/world-visual-m12b-main403`; earlier M12 unchanged.

## Three cold-only changes (flags off by default)

1. `m12coldnative=1` uses the original WebP/ImageBitmap GPU merge when no SW controls the page. M11 streamed CPU route remains available; controlled launches already select the original route through M11 adaptive. The new cold route avoids interleaving eight worker→GPU ACKs after the modules initialize and keeps original bytes/quality. This is an existing decode path, not new assets. Original worker and fallback preserved.
2. `m12prewarm=1`: existing early classic script starts dynamic import of the exact `js/fields.js` ES-module URL after checking flag and uncontrolled document; waits for THE real connected fields and globe canvases (observer max 2s), invokes the same singleton only if not already constructed; no second WebGL context, no duplicate asset transfer, browser module map deduplicates. On unsupported WebGL still uses ordinary fallback; import failure returns to normal application start. Mode 2 is a separate all-document lab only.
3. `m12frame=1`: during the hidden still intro only, existing render loop pumps pending startup textures, renders first eligible complete globe with current LUT generations and then signals handoff from that actual frame, not two additional rAFs. Existing packed height upload can be moved immediately before that same draw if it is the sole queued job; no extra render pass. The 400ms relief blend is completed while the entire scene is hidden, before the first visible frame. Existing timeout/skip/fallback and composited reveal/controls timing remain. If data misses deadline, record miss (do not add a new wait or claim success). The original M11 still-intro may extend existing control fade when late. Final flag 1 only on uncontrolled cold documents, flag 2 for all-document lab. Warm/offline route unchanged by flag 1. Confirm build used identical cold logic; final guard narrowed flag 1 on controlled documents; the warm-all diagnostic from confirm maps to mode 2.

No automatic cache hydration introduced; M12 exact cached experiment remains separately flagged and not promoted. Context/worker lifetimes use existing renderer.

## Cold results (software Chromium 158, isolated fresh contexts, synthetic mobile viewport 393×852 DPR1)
Five-way screening: M12 control cold 6584/6715/9056 ms base/relief/actual end; frame-only 7243/7363/8583; original native bitmap route 5660/5815/7255; prewarm-only 5466/5508/7364; combined 3379/3484/4419. First full frame at 3939ms within original 4151ms target; existing controls' end 4419 (late). GPU texture peak 44,741,000 bytes each.

Independent alternating A/B/B/A/A/B confirmation (three cold runs each, same viewport and instrumentation):

| Metric ms | M12 control med | M12b combined med | Change |
|---|---:|---:|---:|
| Base GPU-ready | 4317 | 3074 | -28.8% |
| Relief GPU-ready | 4477 | 3211 | -28.3% |
| Actual intro end | 7357 | 4795 | -34.8% |
| Splash frame interval p95 (software diagnostic only) | 1216.6 | 983.2 | -19.2% |
| Estimated GPU texture payload peak, B | 44,741,000 | 44,741,000 | 0% |

Candidate cold raw base/relief/full-render/nominal end: 3074/3211/3802/4664; 3037/3101/3633/4784; 4987/5030/6093/3890. All three signal a **fully rendered** first visible globe (current base mask, full relief). Two of three achieve this before nominal deadline, third misses because late app execution and software GPU stall; actual end 4698, 4795, 6564. The absolute targets of 1.5 s base / 2 s relief remain unproven. Worst sampled splash p95 worsens in the third candidate (2766.6ms vs control worst 1216.7ms). Must not claim no FPS/memory regression on native from these data. Estimated GPU texture bytes exclude actual GPU driver allocations, worker bitmap/CPU/process memory. No extra asset transfer or visual degradation detected.

All six actual cold WebGL texture hashes *and three actual fixed camera framebuffer hashes* identical across routes (including prior M12 reference): base `a372a8f78c0890d05f7e91485caa5e32984e4b1adfa1c409986a53d2a9559088`; height `6baf6a0d83eba42c071772899d6cae92c00c9229b16dc25dc02442f4d1aaa30d`; poses match all three tuples. This validates image/geometry equivalence for the tested positions, not all views or native GPU performance.

## Controlled navigation screening (mode 2; NOT selected for ordinary launch)
Control vs expanded prewarm+frame (base/relief/end):
- Installed: 5029/5402/6468 vs 4412/4464/6800.
- Fresh offline: 3629/3827/5137 vs 3838/4140/5873.
- Hard same-tab offline: 3849/4117/5472 vs 5525/5764/6396.
No stable benefit, all texture hashes exact and estimated GPU peak unchanged. Final mode 1 restricts prewarm, cold bitmap switch and frame gate to uncontrolled cold startup; mode 2 retains experiment. Controlled navigation and M12 local-cache mode unchanged unless explicit experiment switches requested. User's installed PWA process cold launch still requires further native work.

## Compact code lab (separate generated preview, not default)
`compact_lab.mjs` takes final readable preview, a new path, and a Terser 5.44.1 package root. Whitespace/comments only (compress=false, mangle=false, legal comments kept); 13 static app modules, same JS paths and original assets. Original module graph unchanged. Exact app version literal verification in isolated SW adapted to compact formatting. Raw bytes 1,774,234→919,089 (-48.2%), gzip 573,418→314,748 (-45.1%). This is only a generated lab—not replacement of editable project JS or Main UI files. Actual Chrome diagnostic: cold base/relief/end 8847/9127/11970 ms, controlled 9760/9961/11440, offline 3602/3862/6681. All texture and pose hashes exact, but much slower cold/controlled in the diagnostic. REJECT the compact lab for deployment; retain tool and report only. These software runs vary substantially; do not mistake byte savings for proven startup speed.

## Network audit — avoid false savings
The instrumented A/B used Playwright request routing to block all external requests; that disables normal HTTP cache. It showed two transfer-size entries for the packed height. A separate direct local-browser audit (no routing, resolver blocks external hosts) counted **one actual server request for base and one for packed height** on the original ordering; the second height resource entry had zero transfer. Moving the low-priority height preload before the consumer script (dedup_lab.py) also yielded one actual request and one height entry, but no saved payload. Single diagnostic timings extremely variable and overlapped an interrupted heavy software context test. Do not claim duplicate network saving. The final preview preserves original HTML/preload ordering; retain http-before/after evidence separately.

## Focused graphics / fault checks
One real cold initialization (one Fields constructor), first complete frame, no residual hidden surface or frame gate, original base/height readback; render at zoom 2×, 5×, 10× and return to 1× all report WebGL error zero, ready and no gate. After zoom the context-restore test stalled in software Chromium and was interrupted. Dedicated independent restore test confirmed loss and requested restore, but did not complete in the practical window; interrupted, result NOT VERIFIED, cannot attribute failure or certify recovery. Skip and unsupported-WebGL tests prepared but did not run to completion; no success claim. This is a further mandatory release gate. No additional motion or thermal guarantees from software rendering.

## Reproduction
- `VARS=control,full ROUNDS=3 POSE=1 python experiments/m12b/probe.py /preview`: alternating cold A/B, same actual WebGL textures, 3 fixed pose hashes per run; `SCENARIOS=installed,offline,reload VARS=control,full-all` for all-document lab.
- Native Mac: `GPU=native CHROME_PATH=/Applications/Google\\ Chrome.app/Contents/MacOS/Google\\ Chrome ...` (verify actual renderer is hardware). Native device/physical iPhone full frame budget, real memory/thermal, all graphical scenarios and release QA still necessary.
- `python experiments/m12b/gate.py experiments/m12b/confirm-results.json`: explicitly blocked. No Main updates, no release.

Raw: screen-results.json, confirm-results.json, warm-results.json, compact-results.json, compact-size-results.json, http-before.json, http-after.json, zoom-regression-results.json, restore-results.json (not verified), gate-results.json. Confirm cold semantics exact in final code: only extra final controlled-document flag guard; compact lab separate.
