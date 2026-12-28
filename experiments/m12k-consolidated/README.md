# M12k — isolated consolidation candidate, 29 December 2026
**Not accepted, not active, no production deployment.** Main and the original feature branch are read-only. User explicitly stopped device QA, no Mac/iPhone test or new QA links. Exact M12k recovery Kit SHA-256 d7695f6706a239ec62a7a1409c01bfbad4d92914789e2a090a5d7bd139c2e402, archived commit ffe1653b01db65516d7d773c0ef3ddbf525211c4.

## Changes
Three separately applicable patch layers: camera (correct internal deselection, avoid duplicate explicit camera flights, preserve path return); optical (sky, comets, bright guide, map glint visibility/stop guard, halo gradient constants, route contrast, B Final easing and veil, small bounded caches); startup (only previously demonstrated Single Flight, no Paced/Fast scheduling, clear obsolete pagehide listener after early-worker claim/dispose).
Night-packed-uniform is intentionally absent: prior frame hashes diverged. Existing shader text, textures, data, relief, DPR logic, adaptation, GPU upload pump, restore code, SW, and stillIntro handoff stay identical. No additional draw pass/canvas/textures. B Final timing stays 3.5 s plan; no claim of 2 s. Country fill unchanged, awaiting Roman's choice. Candidate includes selected optical changes from previously non-accepted candidates; none is declared performance-accepted. New globe.js cache retains at most one colour's 7 stops, avoids 7 conversions when skin unchanged. sky401.js hoists fixed coordinates/tier arrays, avoids per-frame gradient string assembly on comets. Pagehide handler previously did nothing after claim but could retain early-worker/promise closure for document life; removal does not drop required context-restore sources. Actual RSS improvement unmeasured.

## Reproducible software checks (for developer, not the user)
Use the exact original M12k archive stored in Library. In a separate scratch directory (NOT production tree):
    python3 build.py --kit /path/to/Travel-Lights-M12k-Recovery-and-Mac-QA.zip --out /new/temp/m12k-consolidated
    cd /new/temp/m12k-consolidated
    node /path/to/this-folder/test-optical.mjs base candidate
    node test-single-flight.mjs
    node /path/to/this-folder/test-m12k-buffer.mjs candidate
    node candidate/tests/comets401.mjs
All 287 checkpoint entries verified, 252 preview files, 244 unchanged, 8 changed. Full independent reproducible build verified against hashes. 17/17 network VM checks with HTTP and original encoded bytes (Worker & SW doubles), 11/11 optical/functional groups (actual code/mocked Canvas), 60 comet samples compare command order, arcs and clear areas; 7 camera cases, preserved guide on 4 variants, halo repeated 7 to 0 colour conversions, 63 comet geometry paths; M12k buffer unit tests pass; changed JS parses and diff clean. Original outdated still401_handoff test fails on BOTH baseline and candidate (null != 2900); handoff implementation byte-identical. Do not mask, change or count that legacy test as a pass. No actual WebGL draws, RSS/FPS, iPhone memory, offline, native recovery or startup ≤2 s proven here.

## Specialist handoff
Do not promote this bundle or merge it without acceptance. Hold 60 FPS/step=1/full native DPR3, all existing gates unchanged. Use separate device environment and compare baseline/candidate only after finding and correcting a concrete issue; user is not asked to run tests. Need a proper real GPU draw/visibility baseline and memory time stamps, isolate accepted optical vs performance scopes; inspect RSS at 4/8 s, GPU upload/merge and FCP, restore/offline and target physical iPhone. Separate port to current Main only when authorized; never overwrite Main with the M12k old app. No hardware job in this package.
