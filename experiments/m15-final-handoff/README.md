# M15 — final pre-hardware handoff
27 December 2026. Parent e2aae5dffc159e3bc99e4d104cf88dad14e2b7ab.
Roman approved **B Final / Silk** as the chosen splash design. This is not
approval of a fast runtime, of hardware scores, or of release. M12k remains
active. No new visual variants or production edits. The only new files here
are software QA, the read-only guard, test results and this handoff.
 
## Closure checklist
- Five sealed independent scene patches: camera-only, sky-safe (comets,
  sky and bright guide), halo-pearl, night-packed-uniform, route-clarity.
- Sixth independent patch: silk-final: five existing easing adjustments
  from B; same runtime delays/durations, no new textures, layers or draw.
  1.80 s film is a model, not native QA. Original active splash remains 3.5 s.
- Optional separate PWA alignment: exact 12 existing PNGs, original
  dimensions, verified bytes (299931 -> 181433). Not a runtime fast path.
- All six have independent strict Mac and physical iPhone test preparation.
  PWA PNG group needs real installed iPhone PWA visual A/B, independently.
- Actual Mac/iPhone results remain open. No accepted fast candidate. No
  new M14c until matched causal diagnosis. No further speculative cloud
  design work. Only evidence-driven correction if actual hardware fails.
 
## Execution order once hardware is available
1. On Mac M4 validate blank-page and M12k native cadence (~60 Hz), focus,
   step=1, 1179x2556 DPR3; stop on bad controls. Run original short matched
   latency/texture upload/RSS causal diagnosis in both orders
   (../m14b-diagnostic/README.md). No tuning system settings or relaxing
   gates. If the cause remains unknown, stop the fast path. M13f/M14b
   remain not-accepted. Never force a partial terrain or reduced buffer
   reveal. 1–2 s from navigation to interactive full-terrain globe remains
   an independent hard acceptance goal.
2. Mac: one independent candidate at a time, using the fail-closed
   commands documented in ../m15-device-handoff/README.md. B Final:
   ../m15-splash-final/README.md; original strict hardware runner.
   Complete all profiles, frame pacing, memory, WebGL loss/restore,
   texture readback and scenes. A non-fast optical candidate does not
   satisfy the separate fast-start requirement simply by passing its
   optical comparison.
3. Real iPhone 15 Pro: prior Safari automation HTTP 500 remains unresolved.
   Use separately authorized device access and two already-trusted private
   HTTPS origins. No server or trust changes performed by builders.
   For earlier five pairs, use ../m15-device-handoff/phone_pair.py.
   For the two final independent pairs use this folder:
   ```bash
   python3 -B experiments/m15-final-handoff/phone_final.py --source "$M12K_KIT/preview" --output /new/temp/bfinal --variant silk-final --control-origin https://control.test --candidate-origin https://candidate.test
   python3 -B experiments/m15-final-handoff/phone_final.py --source "$M12K_KIT/preview" --output /new/temp/pwa --variant pwa-alignment --pwa-pack /path/to/Travel-Lights-Splash-PWA-Candidate.zip --control-origin https://pwa-control.test --candidate-origin https://pwa-candidate.test
   ```
   Example origins are placeholders; ensure real dedicated origins and
   trust before use. PWA ZIP is the sealed Library deliverable
   https://chatgpt.com/library?file_id=libfile_fde3_f-466efb467dcc8191a99d9d294ce62351_1b8992273fbc81918a52dd8e796063f4&account_id=personal .
   Reuse existing phone_intake.py (same evidence schema, all 21 scene IDs).
   Record same actual viewport / device / mode, fresh cold, warm and
   offline profiles, real texture samples, raw RAF and draw, all three
   offline restores, guide observations and memory. Physical verification
   and comparative strict gates are separate from JSON completeness.
   For PWA, compare actual iOS system launch image -> web splash -> globe,
   same safe-area and brand alignment, same dimensions, no flash/flicker,
   no clipped wordmark; record screen video for both, cold/warm/offline,
   light/theme and reduced-motion. Separate fresh test-only installation
   and origins; don't clear or change personal production data. Don't
   count browser-only screenshots as native PWA verification.
4. Only when candidate-specific hardware evidence is accepted: fresh
   read-only Main HEAD, preserve rollback checkpoint, semantic port on
   isolated integration branch. Use integration_final.py as a replacement
   structural preflight for the former guard (same original checks, plus
   logical silk-final and all-or-nothing pwa-alignment). Reject old M12k
   whole-file overwrites. PWA upstream binary drift blocks port; B Final
   must match sealed result on pinned base, and a different upstream CSS
   requires separately reviewed semantic port. Supply independently
   reviewed binary-diff SHA; a structural pass never means release.
   No fast scope permitted until causal evidence and explicit review.
   Independently confirm latest Main before and after review. Run combined
   Mac/iPhone/PWA QA, unchanged strict gates and all approved UI regression
   checks against current published baseline, then request Roman's explicit
   authorization for integration/publication. Do not publish automatically.

## Repeat software tests
```bash
python3 -B experiments/m15-final-handoff/test_final_handoff.py --source /path/to/M12k/preview --pwa-pack /path/to/Travel-Lights-Splash-PWA-Candidate.zip --out /new/temp/test.json
```
All tests use temporary fixtures and synthetic Git, not hardware.
