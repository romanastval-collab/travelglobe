# M14 — final software safety and uniform gate (27 December 2026)

Parent: 572b46cb57ffc506eab8daffa29bde3aa343c43d. M12k remains active. All variants derive from 248 SHA-pinned M12k inputs, with only the declared JS changed in each new disposable fixture. No source resolution, DPR policy, startup, data, QA threshold, production or release changes. No change to Main or feature/world-visual-engine. No candidate activation.

## Lighting
Replace two per-fragment Frost ternary selections from night-frost-guard with preselected coefficients through the existing uFr location. Encode the original boolean as a discrete lamp coefficient in w (1.0 Frost; 1.085 normal; compare to 1.04), and RGB attenuation as xyz. The 17 Frost-positive and one Frost-negative source comparisons retain their original semantics. One normal/Frost palette selection is made per surface draw. Same uniform locations and upload count, but each upload of that location contains four instead of one float; its cache comparison also checks extra components when enabled. No claim that this is a measured GPU optimization. Compiler packing/hardware timing may differ.

- Actual Mesa EGL/GLES shader renders: 24/24 768-square synthetic-country cases byte-exact to prior guard, including selection, Frost, plan, lamp off, near and deep zoom. No new clipped channels vs M12k. Day and alpha 24/24 exact vs M12k; original Frost and deep zoom exact. Base and relief original sizes (synthetic selection only in test bytes).
- 8/8 1179-square DPR3 centered sphere-only render pairs exact (Frost and regular, both palettes, two camera poses). Not a full 1179x2556 browser framebuffer.
- Actual extracted JS setters and original uniform cache tested with mocked GL, two cache modes, two context generations, eight state transitions per sequence. Identical counts and correct values, 8/8 sequences. Context recreation model, **not** physical WebGL restoration.
- No new draw, pass, sample, full-screen effect, texture or source asset. GPU time/RSS/FPS need real A/B.

## Comets + stars
Independent sky-safe derivative combines existing comet-silk-cache + sky-hierarchy optics with already developed motion-safe + sky-occlusion safety transforms; compare against sky-optical (same optics without safety). Native Canvas with mocked DOM/RAF, 4 viewport/DPR configurations, all 3 paths, 9 invalid states (profile, intro, plans overlay, zoom, interaction, map, hidden document, reduced motion, light theme). 108/108 exact pre-transition frame+draw call pairs; 108/108 suppress the next stale frame, hide trail and remove its pending RAF. No new Canvas draw in invalid state. 32/32 map/curvature/small-radius/deep-zoom occlusion tests restore exact star-field hash and all glint properties for A/D. This is not a comprehensive real UI transition test, not a browser/CSS screenshot. Extra guard property/class reads only during the live comet; require hardware timing before promotion.

Atmosphere: retained halo-pearl candidate without changes (72/72 alpha arrays exact in prior checkpoint). Optical presentation remains the previous review, so no artificial increase of artistic scores. Goals 10/10 independent; prior provisional scores 9.6 / 9.5 / 9.6 / 9.6 are not hardware acceptance. The three graphics MCPs requested previously were not exposed in this environment; Chromium executable missing despite launcher, used native Canvas and Mesa. No Mac or iPhone measurements. Not another startup iteration.

Run with a new output directory (Node with @napi-rs/canvas, Python numpy/Pillow, Mesa EGL/GLES; no installs by script):
```sh
bash experiments/m14-celestial-uniform/RUN-Software.sh /absolute/path/to/M12k/Mac-QA/preview /new/m14-uniform-output
```
EVIDENCE.json: compact tested results and raw JSON checksums. Existing strict device QA remains unchanged. First ensure stable 60 Hz and DPR3/step=1 on Mac; then separately A/B lighting and sky safety with M12k, inspect actual animation/UI and all four scenes on Mac and physical iPhone, startup (1–2s target), FPS/pacing, memory, offline WebGL and stable resolution. No acceptance or activation before confirmation. M14 still open; M15 not started.
