# M15 Paced Clean — corrective checkpoint, 27.12.2026

**Not accepted / not activated. M12k stays active.** Independent derivative of frozen M12k incorporating the exact Fast Clean patch and the prior ownership correction from 570b8de. Main and feature branch are not changed.

## Evidence and scope
The user supplied the Fast Clean rejection: 1.7054–1.7160s for all 3 full-native starts, 60 FPS, exact texture samples and 3/3 WebGL recovery per arm, but splash p99 +33.1/+15.7/+15.7ms, 4s RSS +32.3/+32.7/+44.2 MiB, 8s RSS +12.3/+18.4/+38.4 MiB, offline FCP 60→92ms and heap 23.1→57.0 MiB. Raw Fast Clean ZIP not available here. The independently retained M14b physical Mac data in M15-Mac-Lite (SHA256 in HISTORICAL.json) contains 12 start profiles. Max hidden upload pump per profile was 27.4–35.7ms; max original job per profile 8.3–12.7ms. 15 long rAF intervals overlap those batches. Long gaps preceded native promotion in historical fast runs. This is a source-backed batching defect, not a causal attribution of every failed Fast Clean sample. RSS/heap delta source remains unproven; old matched-age RSS often concentrated in renderer, but RSS includes shared pages; heap collection and differences in interval sample counts matter. The original gates are not relaxed.

## Changes
- In existing hidden globe boot loop, replace batched animation-frame pump with existing scheduler's one original strip per user-visible task, first epoch only, under m14fast and the existing hidden-only guards. Use the same scheduler mechanism on cold, warm and offline Chromium. No idle waits, extra frame, reduced stripes or synthetic GL completion. Existing ordinary path and fallback are retained, and candidate QA refuses silent pacing fallback. Guarded by runtime feature availability; no change to WebGL restore epoch.
- Null consumed base/packed-height job array entries only after the same successful upload and close; pending entries remain available for recovery. Free the now-unused pagehide/timer owner from the early loader and transient WAAPI restore references after handoff. No forced GC; no removal of compressed exact recovery sources. Savings of renderer heap/RSS are hypotheses, not measured.
- Keep camera fix, native proof, Fast Clean's timing/easing/geometry and existing adaptation. No change to shader sources, decoded texture data, color, rendering resolution, scene styles, B Final design or user data. There is no claim that pacing reaches the same first-full-submit time: strictly require hardware check.

Three runtime files only; full patch hash pinned in short_mac.py. Baseline manifest: 248 exact file hashes, symmetric historical QA flag repair. Patch can be regenerated with build_patch.py. All previous strict short gates unchanged; additional proof of paced boot in each profile. Full acceptance is still blocked until full scene/native suite and iPhone/PWA plus integration review.

## Tests
7 short-runner tests (21 separate synthetic negatives), 12 VM scheduler/strip tests, 7 early-owner lifecycle tests, previous camera/handoff model including simulated slow, viewport, context loss and skip, three syntax checks, reversible patch. Simulations not Mac benchmarks. Chromium wrapper existed but executable was missing in this environment; no browser or device tests passed. No Mac hardware connection in this session.

## Next on physical Mac
One short pair only, exact pinned M12k vs Paced Clean; use already downloaded kit. Run from isolated checkout:
```sh
bash experiments/m15-paced-clean/RUN-Paced-Clean-Mac.command
```
Launcher requires actual Darwin arm64 and existing Chrome/kit venv, writes concise PAIR.json, REPORT.ru.md and compact ZIP in Documents/ChatGPT/Travel Lights. Do not launch full A/B automatically, activate, publish or touch Main. Stop on invalid control, failed threshold or undeclared fallback. Return original measured numbers and small ZIP, including per-process aligned memory and raw rAF marks. Do not suppress failed results.
