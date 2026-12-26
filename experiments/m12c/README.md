# M12c — exact early GPU pre-upload lab and WebGL context recovery
**Status: BLOCKED / REJECTED, not a runtime release. Main and M12b preview remain unchanged.**
Baseline: M12b source c9b22af4495c955480fb722d6e773caf7161cda9; runtime 622ff38208a48164cf86621c32a88493a3492c81 (graphics baseline Main v403). Main was independently at v404 / 31fae0fb96388cea9e6bd0296e5b7c3ff1643a16 on entry. Do not merge the old graphics preview over the current design branch.

## Hypothesis and guard
M12b could decode source stripes much earlier than app initialization, but GPU upload was waiting for the first actual country LUT. M12c attempts GPU uploads against a neutral LUT in bounded tasks on the original context before app initialization, with the existing shader/scratch. When the real LUT arrives, the existing dirty-region catch-up corrects all affected alpha before `ready` is emitted. Packed relief GPU allocation waits for these passes and release of the same scratch. Only explicit cold flags, not controlled, not reduced motion, no explicit intro mode. Nothing enabled by default; no image asset or shader resolution changes. The source patch is preserved **solely for reproducing the rejected experiment**. Do not activate it in a release.

## Repeated real browser screen
Linux Chromium / SwiftShader, 393×852 DPR1, isolated demo data, direct loopback network, fresh document and browser per test. Alternating order. Two samples per path; not hardware certification. Times are measured from navigation start, not from the start of the splash animation.

| Metric | M12b median | M12c median | delta |
|---|---:|---:|---:|
| Base final actual LUT | 5383 ms | 7249.5 ms | +34.7% |
| Full packed relief GPU | 5604 ms | 7944 ms | +41.8% |
| End of splash | 7492 ms | 11188 ms | +49.3% |
| Splash frame interval p95 median | 983.3 ms | 3441.5 ms | +250.0% |
| Motion frame interval p95 median | 449.95 ms | 591.65 ms | +31.5% |
| Estimated peak texture bytes | 44,741,000 | 44,741,000 | 0% |

Both candidate runs exercised 3 early stripes. All 4 runs exactly matched the full base and full height byte hashes and all 3 rendered poses. All had full relief at actual handoff and zero checked GL / page errors; neither candidate met nominal splash timing; none met 1–2 seconds from navigation. The first candidate was severely slower despite early work; app mark also much later, indicating apparent contention in the software renderer. These timings vary materially between fresh loads; do not compare them to independently measured M12b medians as if same controlled batch. Frame tests use real app rendering during fixed 1.2-second rotation; not evidence of native FPS. Negative result is sufficient to block promotion; no claim of reliable native performance.

## WebGL context recovery during M12b
Real WEBGL_lose_context induced after full startup. Both dedicated tests observed the actual lost and restored events, `initEpoch=2`, `restoredN=1`, `gl.isContextLost()=false`, both base halves current, full packed relief and ice, empty jobs, frame counter advancing. First re-init to GPU readiness ~1.7 s; second ~2.5 s. Full post-restore readback timed out on the software driver; a second bounded test with small 4×4 pixel samples also timed out after successful readiness. **Restore lifecycle verified; actual post-restore pixel equivalence and full driver stability NOT verified.** No production fix claimed and no unproven recovery change promoted. A minimal independent 16×16 WebGL canvas restored and returned exactly the original RGBA and GL error 0; the failure is therefore not explained by a universally broken context-restoration extension. Third app run also reached the full milestones with 26 rendered frames, GL error 0 and no context loss, then a bounded sampled texture readback timed out even after temporarily pausing further globe rendering in the test. Suspect app/large-texture GPU readback or driver interaction; cause unresolved. Do not claim native restore correctness.

## Next candidate M12d
- Avoid competing pre-app GL work. Prototype a static *lossless* packed RGB base from existing authored textures: preserve all bytes, benchmark compression against original byte size (measure before choosing), compare WebGL full hashes and rendered poses across Chrome/Safari. If asset larger or cold network slower, reject. Avoid new runtime samples or lower resolution.
- Profile module evaluation vs GPU milestones on native Apple GPU; partition genuinely noncritical startup code only after usage mapping, so visible first screen and user data remain identical. No arbitrary timer extension.
- Repeat warm/offline, restore during initial boot and after zoom, sample normal and deep zoom, comets and sky, 60/120 Hz frame pacing, real iOS suspend/resume, and verify physical memory/thermal usage. Require exact appearance, 1–2 seconds, full first visible frame within existing splash, no frame/memory regressions, and prior release QA. Do not promote without passing.
