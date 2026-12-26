# Travel Lights M13f · final bounded M13 handoff correction
27.12.2026. **Experimental; never promote automatically. Main is not touched.**
Parent checkpoint: M13e d97eb54b9f2c03b1d1ce40cf84bc04127269f49f.
Active reference remains M12k. Roman approved exactly one final targeted M13 correction.

## Evidence and scope
M13e native A/B, MacBook Air M4, Darwin arm64, Chrome ANGLE Metal, 393×852 CSS/DPR3 (1179×2556):
- 7/9 visible and interactive full-resolution starts in 1.53–1.64 s; 2/9 offline fell back at `viewport-changed` ~68–73 ms and became interactive at 3.65–3.66 s.
- No actual before/after viewport geometry was recorded in M13e. An unconditional resize handler can explain the abort, but it does not prove that the two events were no-ops.
- 18/18 offline restores passed; texture and fixed-pose samples matched. Five strict gates failed: start medians, drawn-frame cadence, FPS, RSS/heap diagnostics, all 9 full-resolution interactive starts ≤2 s. RSS sums shared pages, not GPU memory. The exact causes of timing/RSS differences remain unproven.
- Source report ZIP SHA256: 2b62bac72d74edaf0de5bc247c8d4a0cefee7f226aee3e695c12732fc593f171.

## Final correction
Copy and verify all 248 pinned M12k files. Derive only 4 files (app.js, still396.js, still388.css, isolated sw.js cache identity); opt-in M13f only, no M13b/c/e activation. Same texture assets, geometry, shaders, full DPR3 and step 1. M13e's verified-receipt fade and deadline are retained.
- Snapshot window/visual-viewport/root/renderer geometry and actual fields buffer before admission; compare exact values on resize/visual-viewport scroll, next frame, reveal and handoff. Log event source, before/after and decision. Ignore only unchanged geometry and unchanged buffer or the uniquely allowed initial transition to the exact full buffer. Any actual geometry change, downgrade or unexpected buffer abandons acceleration. No per-frame layout reads.
- Cache the already-validated full submission mark for the same context epoch/generation/exact buffer rather than repeatedly enumerating performance entries; live receipt conditions still checked on every poll. Require the exact same proof at handoff. Detach observation on fallback/finish; restore intro interaction protection after late abort.
- Correct the Mac launcher to call run-m13f.py (the M13e launcher mistakenly named M13d).
- Preserve all strict M13e/M13d gates, including original startup-median comparisons despite reference first submits at DPR2, full visibility ≤2 s through two animation opportunities, actual draw cadence, FPS, memory diagnostics, equal pose samples and 18 offline restores. Runtime renderer, texture/sky/comet effects, camera and steady-state algorithms are unchanged. No claim that small startup-overhead savings resolve the native FPS or RSS difference.

## One final native A/B
Re-use the already downloaded M12k QA kit in Downloads with `preview` and `.venv`, and installed Chrome. Ask local Codex to execute `experiments/m13f/RUN-M13f-Mac.command` on the Mac; no manual terminal, texture download or package installation required if that kit is intact. Run on the same Mac, keep headed Chrome foreground. 3 pairs: 9 cold/warm/offline starts per build, rotation/zoom, fixed poses, 18 WebGL restores, RSS/JS heap. One result ZIP in Downloads includes report.json, summary.json, matrix.json, run.log and REPORT.md. No automatic upload or activation.
If strict matrix passes, present results for Roman's decision before M14; if not, retain M12k and close M13 research with the blockers explicitly documented. No M13g or additional experiments without explicit new scope. M14 (whole-scene visual approval, iPhone/PWA, integration) and M15 (release approval) remain separate. If the kit is missing or integrity checks fail, stop; do not reconstruct assets or modify Main.

## Cloud checks (not native evidence)
- 248/248 integrity; exactly 4 derived files; Python/Node syntax and launcher shell syntax.
- 5/5 gate unit tests; 13/13 Chromium CSS/JS fixture scenarios using synthetic full GL receipt. Unchanged-event / initial-buffer tests finished ~1.51–1.70 s; actual resize (including after controls preparation), unexpected buffer, generation change, late/wrong proof and loss returned to baseline; skip worked.
- Actual small SwiftShader Linux smoke, 1 pair cold only, DPR1 160×320: 2/2 complete without page errors. Full-submission 4.220 s (M12k), 4.887 s (M13f); candidate used admission-deadline fallback, no native acceptance. These isolated software timings do not establish native M4 speed or absence of performance regression. Native M13f pending.
