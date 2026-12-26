# M10 — exact worker assembly, earlier relief, visual D
Status: experimental, opted in individually; **promotion blocked**. Main v403 remains unmodified. M9 source `1f6aa416f3cd5bd9c360986175a12f46f282866d`, M9 preview `1a941a4b76b9366b58e0691c9cf6e41fec070d2a`; checkpoint branch `checkpoint/world-visual-m9-1f6aa41`. M10 inherits all source experiments, not a reconstruction. M9 and previous checkpoints remain immutable. Main at start: `72208acb07a99c9d3b98cade517474570b3992aa`.

## Build and flags
`python experiments/m10/build_preview.py /new/empty/path`. Each patch is guarded against changed source anchors. The output is separate from the source branch; browser cache namespace 403-visual-m10-preview. Use the existing M7/M8/M6 experimental options as the test control: `?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0`. Add independently:
- `m10cpu=1`: original lossless source channel assembly in dedicated Worker via OffscreenCanvas, eight 512-row transferable buffers; original LUT/gen applied on main thread; one GPU upload per strip, removes four GPU merge draws and defers two scratch textures. No new asset or texture-size/quality change; fallback original.
- `m10relief=1`: enqueue packed height worker request immediately after base inputs, rather than awaiting both decodes. FIFO GPU base/height ordering is unchanged.
- `m10pump=1`: task-bounded splash uploads, not recommended by experiment: no actual tasks in screen test.
- `m10visual=1`: D visual variant independent from loader flags; cooler tighter atmosphere at identical gradient stop count; same star locations/count/sizes with refined palette/opacity and parallax; same three comet trajectories/16 segments, narrower tapered tail, cached widths and reused left/right normals; same canvas path/gradient operations; dark splash one existing veil, late duration 300–520ms vs 360–620ms, approved 3.5s on-time clock remains. Light splash unchanged. No particle/object increase, no render-scale or FPS limit reduction.

## Measurements
Milliseconds since navigation; median of two A and two B independent runs per scenario. Chrome SwiftShader 393×852, synthetic fixture, not device certification. A is M9 control, B cpu+early; D visuals not in the timing series.
| Scenario | Base A/B | Relief A/B | Intro A/B |
|---|---:|---:|---:|
| Cold | 4209 / 4008 | 4692 / 4092 | 5556 / 5568 |
| Installed, first | 4664 / 4513 | 5140 / 4628 | 5872 / 5986 |
| Hard repeat, same tab | 10498 / 10784 | 10671 / 10874 | 11648 / 11476 |
| New offline launch | 1695 / 2248 | 1764 / 2282 | 4046 / 4016 |

Best combined cold single run base 2463, height 2497; second 5553/5688 — high variability, not stable. Early-only cold control average 2881/4096, candidate 3513/4321: no independent benefit confirmed. Same-tab hard navigation retains slow previous document teardown; does not model retained native PWA resume. All candidates retained exact base and height readback and three fixed overview renderer hashes for the loader test. Offline context restoration and a scratch visit/wish change then exact alpha restore succeeded. Texture payload estimated peak 42.67 MiB (not CPU/native total). CPU worker scratch, ICC correctness on Safari, iPhone/Mac thermal/interaction measurements remain unverified.

## Fallback
When a base worker error rejects an already enqueued packed height request, one bounded retry of packed height before the existing legacy route; no infinite retry. Intentional worker failure before/after: base 4180/2742 ms, height 6509/3602, intro 6045/4014, texture payload estimated peak 50.00/42.67 MiB. Single diagnostic, not causal/statistical speed proof. Exact texture hashes; legacy safety still present. Normal worker base results: 8 uploads, no boot merge strips.

## Regression gate
32 deterministic handoff fixtures: early, late, timeout, skip, watchdog, delayed rAF/app; C/D dark/light. Real visual probe and MCP results recorded separately, including limitations. gate.py explicitly blocks promotion on slower repeated/offline readiness, >3 s candidate outliers, software-only samples, and unresolved physical-device checks. All flags remain off by default. Next: progressive stripe-transfer from worker with bounded queue and careful transient CPU memory measurement, optimize teardown/hard reload separately, verify native PWA resume; repeat physical iPhone and Mac A/B (cold/repeat/offline + frame p95/long tasks). No Main changes, no production data, no publication.

## Actual dark visual results
All three comets, four phases each, zero painted pixels inside disc, late fade and pointer/map shutdown/restore pass; each sample at phase .45: Math.hypot 214→197, Math.pow 34→0; fill 2/stroke 1/lineTo 49/gradients each 1 unchanged. Pacific C/D/C exact; overview initial C differs from D and repeat C due progressive state (D and repeat C equal); no evidence of exact full-scene pixels across first capture. Dark page and HTTP errors empty. Four fixed-quality software frame samples (11/7/2/4 frames) insufficient for native timing or no-regression assertion. Deep zoom timed out; no claim. Current source deliberately LIGHT_OFF=true; no live light theme enabled or relabeled, light handoff unit fixtures only. Chrome DevTools MCP smoke: ready/relief, eight uploads, D active, 2 sky canvases, GL0 and application started. Three.js and Blender MCP earlier handshakes remain available, not claimed as runtime tools for this custom WebGL/Canvas change.
