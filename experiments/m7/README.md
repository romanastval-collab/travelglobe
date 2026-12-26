# Travel Lights M7 — recovery-safe graphics integration

## Recovery boundaries

- Original visual base: `91b0c729d6951ffe24e05b57a8251186eff9443e` (401d).
- M6 source, all approved earlier fixes and opt-in studies: `8a4c4cab9d61096dfff8ffa1dafa39d436668227`.
- Permanent recovery ref (do not advance/delete): `checkpoint/world-visual-m6-8a4c4ca`.
- Main incorporated, never edited: `72208acb07a99c9d3b98cade517474570b3992aa` (v403).
- Source merge preserves both commits as parents. The separate runnable preview ref materializes the tested M6/M7 runtime and exact generated packed relief. Do not merge a generated preview into production, or serve it on the production origin. For release work, merge the source and build afresh after review.
- Verified 325/325 locally materialized tracked files against M6's Git tree. The other 611 tracked objects remain in GitHub; the preview tree is based on the complete remote source, not a local partial copy. No untracked QA fixture changes are uploaded.

## Main reconciliation

Five Main commits since 401d modify only css/app.css, css/home382.css, js/app.js, and sw.js. Both CSS files match the v403 Git blob hashes exactly. In app.js, the v403 empty-screen text is brought across (`Travel Lights`). The version conflict is deliberately resolved with the existing paired source version `401-visual-m1` for compatibility with the earlier build scripts; the exported app.js and sw.js both identify as `403-visual-m7-preview`. All previous graphics code, fixes and experiment scripts remain in the source history. This does not claim that M3–M7 experimental variants were approved for Main.

## Startup and graphics candidates

- Default path is integrated M6 A, unchanged visuals. `?m6visual=C` opts into M6 atmosphere, comets and dark late handoff.
- `?m7early=1`: start packed height input in the early worker after the base decode promises settle. Transfer the one-use compressed ArrayBuffer without an additional copy; exact source asset. GPU upload stays behind both base halves. The existing original pair is the fallback on a failed packed fetch/decoder. This may retain one additional decoded bitmap for part of startup, so it remains opt-in pending peak memory and real-device validation.
- `?m7snow=1`: only shift the existing slope/frost detail blend from zoom 7–28 to 3.5–19. No elevation, mask, extra texture, or added shader taps. Experimental, not approved by default.
- All browser readbacks use exact mip-0 RGBA digests. Both base and height match all M6 reference checks.

## Actual integrated preview checks, Chromium/SwiftShader

| Scenario | Base (s) | Full relief (s) | Intro end (s) |
| --- | ---: | ---: | ---: |
| M6 control cold 1 | 4.899 | 6.474 | 6.911 |
| M7 early cold 1 | 3.084 | 3.253 | 4.425 |
| M7 early cold 2 | 1.013 | 1.158 | 3.829 |
| M6 control cold 2 | 1.747 | 1.920 | 4.016 |
| M7 packed deliberately absent | 2.532 | 4.736 | 3.947 |
| M7 install-only offline C | 3.594 | 4.011 | 5.175 |

6/6 exact base/height GPU hashes, no page/HTTP/WebGL errors (the missing packed request is deliberately aborted), no idle scratch/atlas/satellite renderer. In a separate empty test context, v403 title `Travel Lights` and 49.911 px computed heading size verified. Not all runs meet the 3s objective. Real device, repeated launch and complete release QA remain pending. WebGL software renderer times vary. All values from navigation. Result data: probe-results.json.

## Reproduce from source

Run in a clean source checkout:
```bash
python experiments/overview/build_packed_height.py
python experiments/m7/build_preview.py /new/isolated/m7-preview
CHROME_PATH=/path/to/chromium python -u experiments/m7/probe.py /new/isolated/m7-preview
```

The generated preview is separately preserved in Git as a fully runnable static tree with the packed image included. Keep the two branches distinct: source is the reproducible development history; preview is the built output. Never reset either to Main; before integrating new Main commit(s), create another immutable checkpoint and review the three-way diff. No production deployment here.
