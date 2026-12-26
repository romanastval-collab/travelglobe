# M12i — exact hidden LUT, prompt boot queue, bounded handoff
**Experimental / DO NOT PROMOTE.** Parent M12h `837a36edec58e2043b8839920b5ef4d626427bd0`. Main at entry `31fae0fb96388cea9e6bd0296e5b7c3ff1643a16`. Published test runtime M12b `622ff38208a48164cf86621c32a88493a3492c81` unchanged. Only add `experiments/m12i` in the feature branch. Do not merge or change Main.

## Changes
- `m12ikick=1&m11pump=1`: on the actual existing hidden still-scene frame gate, use the real globe styles, selected country, plans and ISO mapper and the existing LUT function; schedule existing M11 single-job tasks immediately instead of waiting for the first application rAF. If metadata is late, retry only after the actual base GPU allocation finishes. Gate and GL-init epoch must match. On context loss disarm; rearm only with the new epoch. On skip/timeout/reveal disarm by identity. No guessed, preliminary or empty replacement LUT, no additional draw or GPU texture. Restrict to hidden canvas, actual gate, visible document, healthy context, no map, gesture or ignition.
- `m12ifast=1`: when an existing hidden pump finishes the complete surface with the precise current generation and no pending jobs, the already-planned draw may proceed immediately rather than yielding to another frame. Only when total work since the beginning of that frame's render branch was 0–8ms (half a 60Hz frame), and only if the existing gate agrees. Slow uploads yield unchanged. No extra renders or splash length/quality modifications. **This fast path has unit coverage but did not activate in the actual 4 startup observations**; one explicit budget yield. No evidence of its hardware performance yet.
- All 246 common remaining preview files are byte-identical to M12h; only `app.js`, `fields.js`, `sw.js` differ and one preview marker added. No modified image/geometry, sky, comet, CSS, shader or texture dimensions. Native VRAM/peak memory still unmeasured; retain M12h original compressed source as before.

## Evidence
- Unit: 2 arm/epoch scenarios, 14 rejection scenarios, 14 bounded handoff scenarios pass. Production method exercised with real style arguments; negative/over-budget and old texture generation rejected. Source and build syntax checks pass.
- Four ordinary splash navigations in two independent browser processes, A/B then B/A, all M12h flags identical, only M12i flags differ. SwiftShader software GPU, 160×320 DPR1 local demo. Full texture/relief at actual handoff 4/4, no page errors, step unchanged at 1. The existing nominal splash clock was not lengthened by the experiment.
  - Control 7582/7620ms and 2101/2183ms (base/relief from navigation); candidate 4172/4341ms and 4997/5397ms. Medians control 4841.5/4901.5ms, candidate 4584.5/4869ms. First fully rendered frame medians 5386.5 → 6118.5ms (worse); nominal splash deadline control 1/2, candidate 0/2. No repeatable improvement or 1–2s target. Severe software ordering variability.
  - Gate-to-first-base-upload interval: control 267/11ms, candidate 23/20ms, median 139 → 21.5ms. Both candidates armed the real LUT, one started from already queued strips. This is a reduced local scheduling wait in these four observations, not proof of overall speed. Motion had 1–9 frame intervals only; cannot establish native p95, p99 or non-regression.
- Real production Fields GPU mini-rig with nonempty synthetic LUT (US visited, FR wish, JP transit): control and candidate and injected loss during first shader compilation all pass. Samples from three 4×4 regions of each original-size GPU texture exactly equal; GL error 0. Candidate restored twice offline: from restored event to both textures 942ms and 1533ms; both sample sets exactly equal to initial; no new critical network requests. Initial readyP survives actual shader-compile loss. This is not a full-app cold startup timing or full texture readback.
- Actual full application with ordinary splash: 2/2 forced WebGL loss/restoration cycles return a real rendered globe with full base, packed relief/ice, current generation and no pending jobs or JS errors. Restore-event to full frame 2850ms and 1335ms; trigger to lost-event 8560ms and 31662ms (software driver dispatch delay). Four critical HTTP requests only at initial start. No claim of end-to-end stable recovery or native timing. This full-app test is online; offline restoration is independently tested in mini-rig without SW or network.
- Fail-closed gate: no M12i default promotion. Preserve M12h/earlier experiments and existing published preview; native iPhone/Mac cold/warm/offline startup / WebGL loss and frame distributions remain pending.

## Next graphical/performance investigations (without lowering quality)
1. Separate native `getContext` from app module load/evaluation and actual store/styles readiness; software first process had 1.3–1.6s before initial field transfers, and one had ~4s before app module marker after decode. Compare deferring *only* GL creation vs existing prewarm while worker decoding/critical transfers continue. Do not guess LUT, render neutral RGB twice, or alter splash clock.
2. Full globe: trace first real draw after complete GPU textures, including actual drawing-buffer allocation and submission. Test exact hidden buffer pre-sizing only if final geometry is already known and no extra allocation or draw. Keep current DPR/resolution and all LODs.
3. Splash: retain identical animation timeline and appearance; remove only redundant hidden work, verify first full rendered globe before nominal end. Do not hide delays by extending the splash.
4. Comets: profile CPU route calculation and draw count; consider exact off-viewport rejection including glow bounds, preserving on-screen geometry, tails, duration, and motion. Reject if any visible pixel changes without explicit review.
5. Sky: preserve star count, positions, colors and twinkle; explore static/animated layer reuse only if exact captures and GPU/memory budget pass. M12g coordinates remain unchanged.
6. Recovery: separate driver event dispatch from restoration; validate native repeated foreground/background and simulated context loss, memory pressure, offline source cache and fallback; require no stranded jobs. Native frame p95/p99, long frames, visual comparison and memory test for all graphic scenarios before promotion.

## Reproduce
```sh
python experiments/m12i/build_preview.py /absolute/new/preview
node experiments/m12i/unit.mjs /absolute/new/preview
python experiments/m12i/startup.py /absolute/new/preview
ORDER=candidate,control OUT=experiments/m12i/startup-reverse-results.json python experiments/m12i/startup.py /absolute/new/preview
python experiments/m12i/rig.py /absolute/new/preview
python experiments/m12i/app_lifecycle.py /absolute/new/preview
python experiments/m12i/gate.py
```
Use CHROME_PATH for the Chromium executable. No user data or live service worker edits.
