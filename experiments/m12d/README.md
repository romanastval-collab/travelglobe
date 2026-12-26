# M12d — exact upload staging, WebGL late-decode guards, startup coverage
**Status: no runtime promotion. Cold upload candidate rejected; context-recovery guard passes deterministic software tests but full device gate remains open.** Main and M12b runtime unchanged. Source parent d2a9f0d3b90532f6361e9dea7666783361e5dc20, Main on entry 31fae0fb96388cea9e6bd0296e5b7c3ff1643a16, working graphics runtime preview 622ff38208a48164cf86621c32a88493a3492c81. Do not merge the Main403 preview over current Main.

## 1. Static lossless pack
The existing authored source is 894158 bytes, two halves with lossless RB WebP and lossy gray WebP. Reassembled RGB (same shader rule: lake G=255, otherwise min(gray,254)), encoded both halves as lossless WebP using Pillow and verified decoded arrays. Combined 2356966 bytes (+163.6%, 2.64× original). This is a local feasibility check, not cross-browser exact certification. Network growth violates cold-start gate, so neither asset is committed or fetched by the runtime.

## 2. Native bitmap staging option
`m12dstripe=1` only with explicit M12b cold native + early decode + M12 packed relief, uncontrolled first document. Original compressed bytes, RGB shader logic, LUT, base 4096x2048, relief 2048x1024 and mipmaps retained. 512-row RGBA staging for both sources (8 MiB vs 10 MiB of old 1024-row RGBA+LUMINANCE boot scratch). More stripes but no LUMINANCE conversion on upload. Scratch dropped before height GPU allocation; legacy fallback increases scratch to original dimensions if shapes differ. On restore and normal zoom/rebake the baseline allocation is used. Both routes produce the same runtime image.

Two A and two B independent cold Chromium SwiftShader runs, 393x852 DPR1 loopback synthetic travel data, alternating order. Instrumented results are not physical device timings. Times from navigation.

| Metric | M12b | M12d stripe | delta |
|---|---:|---:|---:|
| Base ready | 4372 ms | 5523 ms | +26.3% |
| Relief ready | 4439 ms | 5649 ms | +27.3% |
| Splash end | 6296 ms | 7086 ms | +12.5% |
| Splash interval p95 (median) | 1233.25 ms | 1691.65 ms | +37.2% |
| Rotation interval p95 (median) | 225.05 ms | 825.05 ms | +266.6% |
| Peak estimated texture payload | 44741000 B | 44741000 B | 0% |

All four full WebGL base and relief byte hashes and all three rendered pose hashes matched, zero checked GL/page errors, packed full relief at actual handoff; both RGBA candidates exercised the new boot flag, neither nominal deadline nor 1–2 s satisfied. Staging-only scratch is lower but peak full texture payload does not decrease. Large software-renderer variance; movement numbers are not physical-device FPS. **Rejected, flag off, no runtime rollout.**

## 3. WebGL context-loss race fix candidate, independent flag
`m12drestore=1` guards actual L1/L2 and peak asynchronous completions against lost/restoring contexts, invalid initialization epoch and replaced block references. Stale bitmaps are closed, only the matching stale map entry is erased, the next live view may decode cached compressed source again. The queue of unsent GPU strips and L1/L2/boot timers is released on loss, rather than retained until restoration. No change to steady-state shader, texture resolution or active user data. Flag is experimental, not deployed.

Deterministic actual prototype test `restore_races.mjs`: 20 cases across normal, lost, restoring, restored, and replaced state with flag on/off. All passed; in eight invalid baseline scenarios actual callback attempts to place old tiles/peak jobs, guarded variants close all decoded bitmaps and avoid GPU placement; valid same-epoch cases unchanged. This proves the isolated race and guard, not the cause of all earlier GPU readback failures.

Real app GPU diagnostic with `m12drestore=1`, 160x320 DPR1 and reduced motion to limit software load: original texture sample read succeeded; real loss and restore events observed; new epoch + current base, relief and ice, empty jobs, visible renderer (_FG true), 75 frames, GL error 0 and context not lost. A **fresh 4x4 FBO** in the restored app context also blocked on readPixels (after creation and completion checks), even paused app rendering. This localizes the observed timeout to synchronous GPU readback in that app/driver context, not just large textures. Earlier M12c minimal standalone 16x16 context test passed. Root cause and native post-restore pixel integrity remain unresolved. Separate full-page compositor screenshot attempt timed out before loss; another normal-viewport lifecycle test timed out before confirming loss. Do not claim the complete WebGL gate passed on hardware.

## 4. Concrete next cold path: separate noncritical module code
An actual CDP precise coverage measurement through loaded base+relief and splash handoff on isolated M12b measured 452859 of 719305 UTF-16 code units (63.0%) in named uninvoked functions of app.js; cards.js 54543 of 65313 units (83.5%), geo10.js 43.2%. This is a lower bound on uninvoked named-function ranges, not equal to removable bytes, parse cost, or performance gain; coverage itself adds overhead. Module evaluation mark w-app in all four comparable cold runs was already >2.7 s, before real base upload. Prior compact build was rejected; do not repeat blind minification. Instead map dependencies of openAdd, path/country/records UI, import/restore, and sharing cards and split truly noncritical paths with original design/output and immediate user-action handling. Validate screens, cold/warm/offline and physical Safari/Chrome, correct full first frame, actual GL recovery and frame pacing; no arbitrary extension of the existing splash. No active-scene shader or quality reductions.
