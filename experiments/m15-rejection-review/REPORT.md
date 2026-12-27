# M15 Fast Clean — rejection review, 27.12.2026
User-provided physical MacBook Air M4 short A/B against M12k, checkpoint 902dc2e. Verdict **not-accepted**. The raw ZIP was not available in this environment; numbers below transcribed from the user's report, not rerun or independently verified.

| Profile | Full visible control → candidate (s) | p99 splash delta (ms) | RSS delta at 4/8s (MiB) |
| --- | --- | --- | --- |
| Cold | 3.6676 → 1.7054 | +33.1 | +32.3 / +12.3 |
| Warm | 3.6017 → 1.7058 | +15.7 | +32.7 / +18.4 |
| Offline | 3.5859 → 1.7160 | +15.7 | +44.2 / +38.4 |

Offline FCP 60 → 92ms; JS heap 23.1 → 57.0 MiB. Both 60 FPS rotation and zoom, step=1, DPR3, 1179×2556; exact reference frames and texture samples; 3/3 recovery each. No fallback and no candidate activation. No full A/B.

## Source defect corrected independently
In the exact M12k early loader, the registered Window pagehide listener retains the loader's lexical environment even after successful claim, though dispose is a no-op after claim. Remove that registration on claim; on unclaimed disposal remove the registration and clear the unused timeout. Do not terminate the transferred worker or change source-cache retention, texture decoding, layout, quality, WebGL or timing. Common to both arms, so not an established explanation for the relative RSS/heap gap; GC and GPU allocation not measured. Not a new Fast Clean candidate.

Exact base js/fields-early-m3.js SHA256 ffc48b7295aa1355531eead1794fe177dfa0bb0e88a925cb4f972b52edb53d0d; patched 052e311c8dd8fa58f60d719d7395c74983138d2cae621bb313498cff0edad444. Only ownership listener and timeout cleanup. Patch is reversible. Node syntax and 7 lifecycle cases passed for patched source and 7 reference cases for original semantics (VM mock, not real process memory); no late-undelivered GPU result disposal is inferred. No hardware runs.

## Next: inspect the existing run, not another run
Read the existing compact ZIP produced by RUN-Fast-Clean-Mac.command. Validate PAIR.json report hashes. Compare per-type browser RSS at exactly 4/8s and before/after timestamps, heap, heapTotal, jobs and retainedSources; locate long splash rAF gaps against texture-job/upload marks, native promotion and fast admission. Earlier offline FCP precedes fast admission, so later retiming cannot directly explain it. Distinguish renderer/worker vs GPU/browser contributions cautiously: RSS includes shared pages and does not measure video memory. No numerical threshold changes. Only after a source-backed correction of the relative startup and memory regression should a further short A/B be authorized. Original M12k stays active; M13 remains closed; physical iPhone/PWA, full scene QA and safe integration remain open.
