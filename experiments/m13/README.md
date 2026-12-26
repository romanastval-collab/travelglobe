# M13 — six independent visual refinements

**Candidate, not accepted or deployed.** Experimental code only. Derived from selected M12k, **not** from opt-in M12l (M12l cache buffer was not accepted). Main 31fae0fb remains untouched; previous checkpoints remain immutable. To reproduce, run `python experiments/m13/build_preview.py /new/preview`, use the exact M12k query in visual_probe.py plus `m13visual=1`, or enable any one independent flag. Default behavior is preserved. No additional application assets, dependency, module fetch, shader, resolution change or render pass.

| Flag | Candidate | Preserved |
|---|---|---|
| m13globe | Seven-stop atmospheric density profile; cache final CSS colors per approved skin | Texture, terrain, geometry, radius, gradient count and limb geometry |
| m13comets | Narrow ribbon with fuller middle, softer endpoint; revised five-stop opacity envelope | Same 17 samples, trajectory, length, duration, head/tail widths, raster passes |
| m13sky | More differentiated star brightness without increasing radius/count or changing seed/positions | Canvas layers, movement, reduced-motion and map guards |
| m13splash | Existing scrim/wordmark/stars opacity easing only | Original animation delay, duration, controls, 3500ms nominal handoff and real-surface gate |
| m13routes | Mid-route opacity .45→.52; dark backing for existing cached city labels .70→.82 | Pin shapes/position/size, route colors/style/widths, geometry/hit targets |
| m13modes | Consistent map gradient including split seam pieces, cooler graphite rim when globe candidate active | Approved two skins and map projection/clip, no light mode enabled |

## Real local checks (Chromium software, 393×852 DPR1, fixture only)

- Exact M12k preview 252 files; M13 253; 246 original files byte-identical, six code/version paths differ, one text marker; **fields.js and all original asset bytes are identical**. JS syntax passed. Native incremental derivative verified all 248 distributed M12k file hashes; source not modified.
- One actual B/A visual pair: texture and height sample bytes identical; **WebGL overview full framebuffer SHA-256 identical** (6aea651e0b69f758a67c5126422f4a2312cd4f79fb823999b3e6c3834114dceb). Canvas operation counts identical for overview, blue skin, map; nine fixture routes. Direct mode probes, not UI-navigation certification.
- Three comet paths × four deterministic phases (t=.18/.45/.82/.98), 12 samples per variant: counts equal, zero drawn alpha pixels inside globe, GL error 0, near-end fade retained. Full render overlays differ intentionally. One fixed overview WebGL hash is not whole-app equivalence. There are actual screenshots for both skins, map, overview and one selected comet phase; CSS timing properties for splash, no synchronized splash image.
- All application JS errors and local HTTP errors zero for this successful B/A pair. Cloud software startup marks B full 5998 ms, A 2479 ms, both before their actual handoff; uncontrolled order/caches/renderer, **not a native non-regression result** and neither met 2 s from navigation here. Earlier A-only zoom capture timed out. No paired zoom certification, no native FPS/VRAM, offline, WebGL-loss or physical iPhone certification. Do not promote.
- Three.js DevTools MCP scene_tree returned actual local reference scene (two skin mesh+atmosphere pairs); Chrome MCP evaluated 4 reference draws, 11904 triangles (reference only) and actual M13 app ready/relief/full=true, GL error 0. No Three.js runtime shipped. Blender MCP handshake returned 14 tools, get_scene_info could not connect because AF_UNIX virtual display is blocked. Offline Blender 4.3.2 bpy mesh study validated same 34 vertices, 49 edges, 16 quads and monotone taper; **not** a successful live Blender MCP session. No Blender assets shipped.

## Native comparison

Use existing M12k Mac-QA/preview and the original .venv: `python experiments/m13/run-m13.py --source /path/to/preview --check-only`; then run without check-only using actual Chrome. A single B/A pair is diagnostic, not release acceptance. Runner checks all 248 original hashes, derives temp preview, never modifies originals, contains no downloads, collects screenshots and measured rotation/zoom diagnostic, with full-zoom optional. Native M12k vs M13 several alternating runs still required (cold/warm/offline, restore, actual frame cadence p95/p99, memory, all styles, all geographic views and iPhone), and Roman's visual approval. Existing M12k remains selected.
