# Travel Lights — M15 device handoff (preparation only)
27 December 2026. Parent checkpoint `53523f9296140b0c833fefcd0d7bd21990965cba`.
M12k remains active. No M13/M14 candidate activated. Main and feature/world-visual-engine are not changed by this checkpoint. The five independent, sealed patches and original strict M14b gates are in ../m15-preparation. **Do not combine or apply to Main on the strength of software tests.**

## What is closed without a Mac
- Mac one-pair orchestrator: actual Apple Silicon Mac, existing M12k kit and Chrome, 60 Hz blank-page test and full 1179×2556 DPR3 control render, stable step=1 and focused foreground; stop on invalid control before a full run, and stop before the candidate if full control is invalid. No automatic changes to system, energy, refresh rate, Chrome, resolution adaptation or thresholds.
- Pin identical original timed runner. Only the untimed actual scene state captures get the guide star CSS observation: eight glints, core of index 1 and both spikes, ancestry visibility and existing animation. Neither style nor JS application state is changed.
- Five independent private iPhone pairs with verified 248 original files, same two QA-only flag repairs, only individual sealed patch, harness and QA manifest changes. Distinct canonical origins and session tokens; mismatched origin, foreign storage and malformed report are rejected before writes. No trust store change, server, deployment or device connection from builder.
- Native phone report export: raw rAF/draw, viewport, buffer, step, visibility, all three starts and offline restores, manual 21-scene register, explicit texture readback and guide observation. Readback and visual capture are outside timed tests; no new timed GPU probes. Intake summarizes evidence and missing checks, never assigns acceptance.
- HANDOFF-TESTS.json records software tests and historical report replays, not new hardware. All synthetic fixtures are temporary; no synthetic device reports saved.

## Remaining order (do not skip)
1. Use the actual Mac M4, in an isolated temporary checkout of this checkpoint. Existing kit in Downloads (path can be supplied as M12K_KIT). Previous M14b startup causal diagnosis remains first: `experiments/m14b-diagnostic/RUN-Mac.command`. Compare matched time FCP/p99/RSS from two orders, GPU texture upload wait, memory time alignment and full-resolution frame. Do not retry blindly or introduce M14c until the evidence identifies a cause. No new fast variant here. M13f and M14b remain not-accepted.
2. Mac A/B per candidate, starting with camera-only. Run **one** at a time:
   ```bash
   bash experiments/m15-device-handoff/RUN-One-Mac.command camera-only
   ```
   Then independently sky-safe, halo-pearl, night-packed-uniform, route-clarity only if control is valid and earlier result reviewed. Each uses short control plus a fresh full control (3× cold, warm, offline, 9 offline restores, 14 scenes) and only next candidate if healthy. Raw reports, screenshots, logs and PAIR.json stay in a new directory in Documents/ChatGPT/Travel Lights. A failed gate does not move on. Full original strict metrics stay unchanged and remain visible, including the fast-only gate (not applicable as a successful diagnostic for optical candidates). 59.5–62 is an additional conservative screen for rounded native 60 FPS, not a tolerance on any existing no-regression gate. Never infer GPU footprint from RSS.
3. Physical iPhone 15 Pro: Safari WebDriver returned HTTP 500 in prior run. Need authorized device connection and **two distinct already-trusted private HTTPS origins**, not production. Do not bypass security, install a root or change settings here. Build both fixtures only:
   ```bash
   python3 -B experiments/m15-device-handoff/phone_pair.py --source "$M12K_KIT/preview" --output /new/temp/pair --variant camera-only --control-origin https://control.test --candidate-origin https://candidate.test
   ```
   Names above are examples, not ready servers; use actual dedicated origins with certificate trust verified by the device operator. No server starts, no external traffic or production data. On each fixture on the real device: record cold/uncontrolled, warm service-worker controlled, offline; run 5 s rotation + 5 s zoom on same viewport; three offline WebGL restores; record texture samples and guide CSS separately; record all listed scenario observations and capture comparison screen images; export JSON. Use separate sessions for Safari and installed PWA. No screen brightness/power or settings changes without authorization. Measure actual memory and GPU independently if available; missing native counters remain open. No mock hardware claims.
   ```bash
   python3 -B experiments/m15-device-handoff/phone_intake.py --fixtures /new/temp/pair/PHONE-FIXTURES.json --control /path/to/control.json --candidate /path/to/candidate.json --out /new/temp/phone-review.json
   ```
   The intake checks evidence presence, integrity, exact texture samples and geometry. It does NOT prove physical hardware identity, aesthetic quality, app correctness, or strict comparative cadence/memory. Record full physical review, startup and all original no-regression gates separately. Do not treat 21 manual notes as 21 passes.
4. Goal unchanged: actual interactive full-terrain globe visible within 1–2 seconds on every profile; same full native dimensions, frame pacing, memory, offline recovery and visual quality. This is **not yet passed**. Each optical derivative retains the normal splash; no combined change or hidden timing redefinition. Require independent hardware A/B, user visual approval including the original bright guide star, exact terrain, comets, night sky, atmosphere, lighting, routes, pins, return camera and all remaining scenes. Check PWA.
5. Only after passing: fresh read-only Main HEAD, create isolated integration worktree/branch, validate semantic anchors and protect every unrelated approved change. See ../m15-preparation/integration_guard.py and README. Re-review exact diff (no blanket checkout of old runtime, no blind merge), actual combined Mac/iPhone QA at final candidate commit and fresh published baseline. If Main advanced, recheck anchors and regression suite. Preserve rollback checkpoint. No merge or activation without explicit approval.

## Reproduce software tests
```bash
bash experiments/m15-device-handoff/RUN-Software.sh /path/to/M12k/preview /path/to/Travel-Lights-M14b-QA-20261227-results.zip /new/path/to/handoff-tests.json
```
No device, no network, no Main. Prior sealed patch/guard software suite remains independent. If new hardware fails, the only permitted next development is targeted causal correction with unchanged gates, not another speculative series of cloud variants.
