# Travel Lights — B-final / Silk, 1.80 s visual preview
27 December 2026. **No activation.** Parent df63b141d34afdbc390f9c69b75387f1f4c1579c. M12k remains active, Main untouched. This is final aesthetic refinement requested by Roman, not another speculative M14c runtime development.

## What changes
Independent, reversible patch from exact 248-file M12k to B-final.
It retains B's gradient, black background, brand at 88vw, existing wordmark
contour, 8 glints, actual globe, terrain, routes, UI, and original guide
star. Only five existing cubic-bezier curves of css/rim395.css change,
relative to the sealed B: base, radial veil, glints, wordmark, UI. Each
monotone curve has unchanged nominal delay/duration and lower modeled
maximum alpha-change rate (3.16–9.57% vs B), no new gradient/selector/
animation/JS/texture/shader/request/layer. This is an optical
smoothness proxy, NOT measured render time or FPS. The original source
startup duration of 3.5 s is deliberately unchanged in this independent
CSS candidate (like B). Preserve the earlier separate PWA alignment option.

## 1.80 s design model vs real hardware
Use the original M14b guarded compression equation **only in a review
model**. Hypothetical navigation clock: FCP 100 ms, *valid* full native
proof 750 ms (no viewport or context change, all textures and relief ready,
step=1). Under the existing formula end=max(origin+1600,now+1050)=1800 ms,
rate=(3500−650)/1050=2.7142857. The actual prior M14b still has strict
not-accepted results; no actual new fast runtime has been created or
activated. Do not mix the independent CSS patch with M14b until the earlier
causal diagnostics pass the original startup/cadence/memory gates.

Model timing from navigation:
- 0–~0.989 s: same brand still; assumes matching initial launch visual.
- 0.989–1.321 s: existing glints appear.
- 1.063–1.321 s: existing wordmark fade.
- 1.174–1.533 s: full-screen scrim fade, 1.240–1.653 s radial veil fade.
- 1.653–1.800 s: existing interface reveal.
- 1.800 s: fully revealed reference globe. This is visual target, not
  observed interactivity or GPU presentation. The strict physical gate
  still measures after splash removal and actual frame opportunities.

Preview movie = 108 frames, 60fps encoding, exact 1.800 seconds, 786×1704
(video resolution only; no change to 1179×2556 native app buffer).
Endpoints from archived real Mac M12k with full native final buffer step=1;
in-between frames are approximate recompositions using historical captures,
not new live browser screenshots or hardware evidence. No new asset
fetch/animation in the app beyond existing curves. No sound. Storyboard and
movie in Library. A visual 10/10 remains a human review target, not a QA pass.

## Offline verification
46 software checks passed: all 248 source hashes; exact patch and file SHA;
only five curve substitutions, no original duration/delay changes; 5
optical peak rate improvements; fixed timing equation/phase order/fallback
examples and old proof anchors; exact identical model first/final frames;
108-frame video metadata; original measured setup/restore/timing AST
symbols unchanged; actual derived QA fixture changes only rim395.css plus
two same previously verified QA flags. None are physical QA.

```bash
python3 -B experiments/m15-splash-final/final_candidate.py --source /path/to/M12k/preview --output /new/temp/candidate
python3 -B experiments/m15-splash-final/render_final.py --archive /path/to/M14b-QA-results.zip --out /new/temp/review
python3 -B experiments/m15-splash-final/test_final.py --source /path/to/M12k/preview --candidate /new/temp/candidate --review /new/temp/review --archive /path/to/M14b-QA-results.zip --out /new/temp/test.json
```

## Next physical tests
The standalone CSS derivative is available for original fail-closed Mac
A/B with all strict prior gates, no fast runtime. Existing kit/venv:
```bash
"$M12K_KIT/.venv/bin/python" -B experiments/m15-splash-final/run_mac_pair.py --kit "$M12K_KIT" --output /new/temp/silk-final-native
```
Only valid Mac M4 control at ~60 Hz, full DPR3 and step1, then strict
full control, then independent B-final. Six isolated untimed visual photos.
Keep and report original fast-specific gate false until independently
verified combined candidate. First perform M14b causal preflight; after
real performance confirmation and approved design, semantically port only
selected changes to fresh isolated integration base, include B-final in
guard scope and test final combined candidate on real Mac/iPhone. No
automatic activation, old-file overwrite, or Main write. If proof is
late/viewport changes/quality fails, keep original guarded fallback; never
force 1.8 s reveal of partial relief or reduce resolution.
