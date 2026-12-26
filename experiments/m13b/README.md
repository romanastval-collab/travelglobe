# M13b — performance gate; exact M13 visual values, no promotion

**Selected base remains M12k. DO NOT PROMOTE M13/M13b.** M13 experiment parent 54ebd5f. Main, published preview and historical checkpoints untouched. Only files under `experiments/m13b` are added; the root app is not changed.

## Candidate

- One parsed query object in globe and sky; reuse existing ARTQ in app. No duplicate M13 startup parsers, no eager unused halo cache. M13 candidate no longer computes the old M10 stops on the first halo render.
- For actual M13 comet play, precompute the exact five gradient stop color strings and two head glow strings once per comet, instead of building them per frame. No change to colors, positions, paths, geometry, pass counts, DPR, step, textures, shaders, data, splash durations or full-frame gate.
- No changes to fields.js or asset bytes; M13 splash CSS/script exact. Exact M13b build: 253 original M13 files, 249 identical, four code/version paths differ, one text marker added. M12k distributed preview: pinned 248 SHA-256 files verified; deliberate tampered fields.js rejected. Syntax checked.
- Actual M13 vs M13b Chromium software Canvas/WebGL: both halo palettes byte-identical by SHA-256, full field framebuffer identical, 3 comet paths × 4 phases byte-identical each, no JS/GL errors. Not whole-scene/native certification.

## Local controlled measurements (software only)

All fixture data on loopback; fresh isolated Chrome browser per cold row, same 393×852 / DPR1, same M12k wake + buffer flags, alternating order; no screenshots or readback during startup timing. Reference original M12k bytes on its own origin; M13b on second origin. No actual user data.

| Cold series, median | M12k | M13b |
|---|---:|---:|
| All six: base | 3092.7 ms | 3757.9 ms |
| All six: relief | 3239.7 ms | 3806.0 ms |
| All six: full submit | 3301.4 ms | 3833.6 ms |
| Original splash, other five: full submit | 3781.8 ms | 4233.4 ms |

All six candidate three pair deltas +189.1, +532.2, +808.0 ms. Original splash pair deltas +302.1, +1733.3, −1407.1 ms. Neither variant meets target or strict no-regression; restoring baseline splash alone is not a solution. Software stage marks point to highly variable decode, application readiness and upload queue delay, not proof of a new bottleneck. Prior Mac M12k hardware result remains historical; do not compare that with software or relabel it M13.

## Full diagnostic first pair (second planned pair interrupted, both restore verifications timed out)

| Metric | M12k | M13b |
|---|---:|---:|
| Cold full submit | 3733 ms | 3836 ms |
| Controlled repeat | 19303 ms | 21029 ms |
| Controlled offline | 8248 ms | 14262 ms |
| Rotation rendered FPS | 10.86 | 8.85 |
| Zoom rendered FPS | 2.67 | 2.22 |
| Rotation p95 / p99 | 499.9 / 733.3 ms | 533.3 / 533.3 ms |
| Zoom p95 / p99 | 883.3 / 883.3 ms | 883.3 / 883.3 ms |

These are extremely slow SwiftShader timings (not Mac Metal); 20/17 rotation intervals and 3/3 zoom intervals are insufficient for native gates. No claim of FPS non-regression. Step 1 and exact buffer retained, texture/height readback samples equal with GL error 0. Both warm/offline controlled and no critical network requests. At both WebGL losses, lost & restore events observed and app epoch advanced, full-submit diagnostic true, jobs 0 and base/height/ice ready without critical requests; verification timed out and no exact post-loss pixel or submit-timing acceptance. Both cycles **failed**; not 2/2 successes. The previous runner could not distinguish final validation timeout phase; new runner records phase and submit receipt before readback, and gives software verification readbacks a longer (non-timed) timeout. No repair or artificial draw in the restore observer.

App cache/queue counters equal across cold/repeat/offline: jobs 0, blocks [0,0], bins 1, retainedSources 2, buffer 393×852, step 1. JS heap snapshots 18.2 MB / 19.3 MB. Owned isolated browser RSS (sum of resident pages, shared-memory double-counting possible), cold 563552 / 575080 KiB, repeat 686380 / 725588 KiB, offline 729996 / 698608 KiB. Mixed; no native GPU or system memory certification, no leak claim. Raw traces compressed; partial full report explicitly marked interrupted.

## Native Mac repro

`RUN-M13b-Mac.command` in original M12k kit directory context uses that kit's existing .venv and preview. No browser/dependency downloads. It validates all 248 hashes, builds temporary separate loopback preview origins, leaves original untouched, tests 3 alternating pairs cold/repeat/offline, real fixed field hashes, motion p95/p99/rendered FPS, three WebGL cycles per variant, app counters and isolated browser RSS. Output report + ZIP. Default all six. To isolate one or more features use `--visual-flags globe,sky`, etc.; `--no-splash` runs five other features with baseline splash; `--candidate m12k --cold-only --skip-motion --restore-cycles 0` is an identical A/A control. `--check-only` purely verifies source and derived integrity (tested). Software runtime-only is diagnostic. Mac runner itself not executed on Apple hardware here.

Fail closed: only a complete native run can support 1.5 s base / 2 s relief & full submit, before the original splash, no cold/cache/FPS regressions, exact samples/field hashes, restore within target, no extra critical requests. Physical iPhone/PWA and native GPU/system memory remain separate. M13b is preserved for triage only; M14 not started.

## Identical M12k A/A control

Two separately served copies verified with zero changed files, same flags and fresh browser in each of 3 pairs: reference full-submit median 3201.3 ms, B role 3637.8 ms. B-minus-A per pair -1160.9, -285.9, 830.1 ms. This demonstrates substantial environment/order variation even for identical code; the M13b software failure still stands, and the control does not prove a native regression or a fix.
