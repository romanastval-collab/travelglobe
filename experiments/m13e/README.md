# Travel Lights M13e · static handoff (M12k only)
27.12.2026. **Experimental; never promote automatically. Main is not touched.**
Base: M13d checkpoint e6213ebb39eaf163b5912e381f58280eea434895. Active app remains M12k.

## Why
Verified physical M4 report: M13b got first full-relief submission at 170–547 ms across 9 starts, but the original splash left only at 3.57–3.63 s. Strict startup medians/cadence failed, 18/18 recovery cycles succeeded. The raw first full-submission details had a 786×1704 buffer at 393×852 CSS/DPR3: existing `orbitActive` caps the introductory field at DPR2; after `w-end` the canvas becomes 1179×2556. Therefore not enough to shorten CSS or claim first GL submission is visible.
Source attachment SHA256: 9e295423ce1a78ab8d8f5ca66f6a3bd5bf1c1557d6e8cd0c693b89184cd9ad97.

## Isolated candidate
- Copy and verify all 248 M12k manifest files, apply opt-in `m13e=1` to still intro only. Only CSS, app.js, early flag selection, and isolated SW/app version differ from pinned M12k. Do not layer M13b/c.
- Static final pose uses M12k's existing full DPR path from first actual draw (no new shader, material, resolution reduction or texture). Ordinary orbit, reduced motion, map, theme reload and debug paths remain legacy.
- Pause the existing scrim, wordmark, stars and controls animations before initial paint. Admit accelerated fade only following proof of actual complete-field submission at exact existing final buffer size, current generation, full height/ice blend, step 1, visible canvas; two consecutive verified frame opportunities and at least 350 ms from FCP. Admission must be before 900 ms of navigation. Existing easing/opacity endpoints unchanged; durations/delays compressed. Final planned handoff 1060 ms after release; target is ≤2000 ms through removal and two post-removal animation opportunities, not merely texture decode.
- On late, missing, incorrect receipt, context loss or resize, return to original clock/watchdog (no fast success marker); user skip works. Normal late/slow hardware is not claimed to meet 2 s. The only change on fallback potentially remaining is earlier final-resolution static rendering; no steady-state rendering algorithm change.
- Keep original M13d strict timing, FPS/p95/p99, cache, memory, pixel/pose, repeated restore gates; add exact pre-reveal DPR3 receipt and real DOM/interaction checks after removal. Existing raw submission medians are conservatively compared even though original first submission can use DPR2. Do not silently relax any gate. An animation-frame opportunity is not proof of actual physical screen presentation. Full GPU allocations and physical iPhone/PWA, whole-scene visual approval, and integration are still open.

## One-click native QA
The previously downloaded M12k QA kit must be present in Downloads with `preview` and `.venv`. Chrome installed. Run `RUN-M13e-Mac.command` or ask local Codex to execute that launcher from its own Mac session; the user need not use Terminal. It runs one complete independent M12k↔M13e A/B: 3 pairs, 9 cold/warm/offline starts each, 5-second rotation/zoom, 3 poses, 18 WebGL restores, JS heap/RSS counters. Use real Mac arm64/Apple M4 Metal, headed Chrome, full DPR3. Output one `M13e-Mac-*.zip` in Downloads with matrix/report/summary/log; never upload automatically.
If script reports a missing/changed reference file, stop rather than reconstruct missing assets or alter the pinned original. After pass/fail report, no candidate automatically activated. M13e last planned M13 experiment; agree explicitly on any further remediation rather than endlessly adding iterations.

## Cloud checks (not native evidence)
- 248/248 integrity and only 4 derived files; Python/Node syntax.
- 4/4 synthetic gate tests, 5/5 actual Chromium CSS/JS fixture scenarios using deliberately synthetic GL readiness (early interface handoff ~1495 ms; late/wrong buffer fallback, context-loss fallback, user skip). This is validation of timing/guard logic, not GPU speed.
- Actual small SwiftShader Linux smoke: both reference and candidate booted, no page errors, candidate used admission-deadline fallback; neither qualified. The latest actual device run is still M13d. Native M13e pending.
