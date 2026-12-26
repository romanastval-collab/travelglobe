# M13c — narrow startup/recovery candidate; do not promote

Selected experimental base remains M12k. Parent feature checkpoint 73c014b12e36315a498a32a4eb976b93ebbe7488. No root app, Main, preview, or download branch writes. All new code under experiments/m13c.

## Candidate
- Preload the existing fields module earlier and mark the original packed base preload high-priority. Only uncontrolled cold native-bitmap path raises early packed relief request to auto (not above high-priority base). No new resource, unchanged source files.
- Cold native early path snapshots the two verified WebP ranges through immutable Blob parts, rather than producing extra sliced transferable ArrayBuffers; ordinary stream/CPU path unchanged. Restore/direct base decode uses the same bounded Blob route, worker already supports immutable Blob. Existing ArrayBuffer path is retained for unsupported/invalid ranges. All original compressed bytes, dimensions, metadata, mipmapping, and fragment shader code stay unchanged.
- Only lifecycle async completion/queued uploads check isContextLost in addition to epochs. A loss inside a strip cannot publish completion. Failed recovery worker terminates; new worker is only retried for next context generation. No extra isContextLost on ordinary steady frames with no upload work.
- Use the existing per-context, per-location uniform equality cache for five remaining unchanged non-camera values; changed values and new generation always send. No policy change to DPR, geometry, animation, quality adaptation or splash.
- Optional independent guard-only candidate keeps only recovery changes (no Blob changes, no preload changes, no additional uniform cache). Not accepted either. Exact original M13b visuals in both experimental variants.

## Evidence (Linux Chromium 158, SwiftShader, software only)
All timing is from navigation on same-size 393x852 DPR1, fresh browser per cold observation. Separate local origins. Both sides enable all six M13 visual flags and are derived from the exact pinned M12k distribution. In inherited raw row IDs, m12k denotes the control but actual reference is M13b. The runner now records explicit build names. No screenshots/readback during timed startup.

| 3 cold pairs | same-visual M13b median ms | candidate median ms | full pair deltas (ms) |
|---|---:|---:|---|
| full M13c base / height / full | 3575.5 / 3636.6 / 3701.3 | 3318.4 / 3424.4 / 3438.3 | +320.2, -263.0, +129.4 |
| guard-only base / height / full | 3952.7 / 3991.4 / 4087.7 | 4467.2 / 4494.7 / 4542.2 | +454.5, +1623.3, -1431.6 |

Full candidate median improved 7.1% but 2/3 paired runs slower; guard-only median worse; both miss 2 s absolute target. Prior identical M12k A/A had comparable variability. Do not equate this software CPU scheduler behavior with native performance. A separate runtime pair cold 3380 vs 8715 ms, an adverse outlier; app/decode marks varied greatly. No promotion.

Runtime pair (not SW cache test): actual three pose framebuffer hashes and base/height samples match byte-for-byte; GL=0; JS/HTTP errors=0. Rendered FPS rotation 7.89 vs 7.30 (p95 666.6 vs 716.6ms, p99 683.3 vs 1033.2ms); zoom 1.54 vs 1.23 (p95/p99 1150 vs 1500ms), very low sample counts 29/26 and 6/3. Both retain step=1 and matching dimensions. No FPS non-regression proof.
Two sequential loss/restore cycles per row pass exact sample equality, new epoch and complete relief, no critical page/server requests with offline enabled, GL=0. Trigger to full submission reference 12763 / 4547.5ms, candidate 18848.9 / 6728.4ms. This is progress versus M13b incomplete software verification, NOT latency acceptance or native evidence.
Cold JS heap 19.3/14.3 MB, isolated Chrome RSS 539/561 MiB; after second restore 616/616 MiB approx. Both jobs 0, blocks 0/0, retained sources 2, base/detail compressed bins count reference 5 vs candidate 4 (motion paths/scheduling differ). No actual GPU memory or leak certification. Warm/controlled SW/offline startup not run this turn. Existing selected M12k native results remain historical, not M13c measurements.
Static proof: 251 of 254 M13b local preview files byte-identical; only index.html, fields-early-m3.js, fields.js change, one marker added. Shader prelude identical, original base and packed relief hashes identical. 13 isolated JS behavior checks passed; 248 original files pinned/verified by the self-contained Mac runner. No visual variants edited here.

Additional real mid-upload fault injection: guard-only preview, 160x320 DPR1, actual first 2048x1024 base texture upload intercepted; context lost immediately inside transfer, then restoration requested. Epoch 1 → 2, base/height/ice ready, jobs=0, step=1, GL=0, JS errors=0, no old-generation ready/merge mark between injection and restored event. Diagnostic passed. This small-window test is not a FPS/startup benchmark, does not certify repeated native recovery. See mid-upload-loss.json.

## Native Mac acceptance
Double-click RUN-M13c-Mac.command inside the unpacked small archive, using existing M12k kit and its Python venv; no install or redownload. Default compares selected M12k with full M13c. Optional command flags:
- --same-visual (M13b-derived versus candidate to isolate performance);
- --candidate m13c-guard (only recovery guard, not a promotion recommendation);
- --check-only (integrity only).
The default three alternating pairs include cold/warm/offline, real rendered FPS and p95/p99, exact fixed pose hashes and texture samples, repeated injected context loss, heap/counters/RSS. To claim native acceptance, require absolute cold/base <=1.5 s, relief and full <=2 s before normal splash completes; comparative median and FPS p95/p99 pass; restoration and data integrity pass. Physical iPhone/PWA, native GPU/system memory and whole-scene visual acceptance remain open. No automatic promotion.
