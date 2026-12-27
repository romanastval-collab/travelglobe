# M14 — cloud preflight (27 December 2026)

**QA-only checkpoint**, parent `d8189c654b4e3a8bf1070d885fa6b2eec15a863d`, frozen runtime baseline M12k, unchanged M14b candidate `38f053cb7ae979fa69ebac02bbe7c9037f3717cb`. No M14c runtime candidate, no activation, no main or feature-branch update. Strict hardware gates unchanged. This checkpoint is not a release.

## Reproducible software checks

Use `bash experiments/m14-preflight/RUN-Cloud-Checks.sh /absolute/path/to/M12k/Mac-QA/preview` from an isolated checkout of this checkpoint. Requires Python 3, Node, Git; no install, network, browser or device needed. Source is the SHA-pinned archived M12k fixture; runner does not write to it. Exact source and assets checked, not recreated. Output is diagnostic evidence, not a hardware result.

Cloud run results:

| Check | Result | Scope |
|---|---|---|
| Frozen asset manifest | 248/248 SHA-256 | Original kit only |
| Packed atlas layout | 25 files, 84 segments, 12,471,114 bytes | RIFF/WebP boundaries, dimensions (2048×2048), no decode/render claim |
| Relief, ice, mountain assets and geographic cells | Present, correct dimensions / 40 JSON cells | Not physical render equivalence |
| SW model | 10/10 | Critical install, repeat/offline and versioned cache, byte preservation, failing critical install, lazy flags, cache cleanup |
| Actual M12k `stillIntro` model | 12/12 | Renderer receipts, wait/deadline, late relief, controlled startup, failure paths; simulated clock, not elapsed device time |
| Comet model | 63 paths, 100,000 scheduler samples | Continuous path speed, occlusion / clearance and distribution |
| Sky model | 10/10 command hashes | Mocked canvas, camera scenarios |
| Existing M14b patch model | 9 checks | Camera return and timeline scenarios; source integrity |
| Existing diagnostic runner | 4/4 | Data collection and analysis helpers |
| Visual-only flag builder | Synthetic Git success + divergent-source rejection | Pinned blob hash verification, no worktree writes |
| iPhone observer v2 | Built both isolated fixtures, JS syntax passed | Dummy .invalid origins; no actual phone, no HTTPS server or root installation |

Old archived `still401_handoff.mjs` fixture does not model current M12k readiness contracts (its old expected 2900 ms proof asserts against null). Do not alter the old test or the runtime to force it to pass. The new exact-source model has explicit receipt/failure states. This does not resolve actual device timing.

## Separate full-flag visual coverage

The archived **timing** fixture is intentionally reduced: 36 of the 502 paths listed by SW flag metadata are present (M14b derivatives add two), including every startup-critical file. Missing optional flags are a **test coverage gap**, not evidence of production defects. Never enlarge the historical timing fixture or mix it with a timed A/B; extra cache activity changes the test. For a separate *visual-only* pass using a full Git checkout containing the pinned candidate tree:

```bash
python3 experiments/m14-preflight/visual_flags.py --source /path/to/Mac-QA/preview --repo /path/to/isolated/full/checkout --destination /new/visual-only-fixture --report /new/visual-manifest.json
```

This copies the verified baseline then fills missing flags exclusively from their pinned Git blob objects, rejects any disagreement with existing flags, records hashes, and never modifies the checkout. Synthetic Git test passed; actual complete tree not available to the cloud executor, so run on the real checkout before using the fuller fixture. Use this for flag and country-picker coverage independently of timing.

## iPhone instrumentation (separate test-only fixtures)

```bash
python3 experiments/m14-preflight/phone_evidence.py --source /path/to/Mac-QA/preview --destination /new/phone-fixtures --control-origin https://trusted-control.example.invalid --fast-origin https://trusted-fast.example.invalid
```

The hosts above are placeholders; replace both with distinct, already authorized private HTTPS origins trusted by the physical iPhone. No server, cert/trust installation, device setting or network exposure is performed. This wraps M14b's existing phone builder, freezes original engine, shader, SW and assets, and expands the test observer's export only. Raw startup and motion rAF, optional FCP, FCP-to-end frame stats, actual buffer, step, viewport, focus, splash absence, hit test, epoch/gen and recovery receipt timestamps; missing browser APIs remain null. Observer adds diagnostics overhead and does not replace the strict Mac acceptance runner. Existing phone probe export flow remains intact. Device WebDriver previously returned HTTP 500; no physical iPhone result claimed. If authorized device automation becomes available, use both variants in Safari and standalone PWA as applicable, separate clean stores; record real resolution, cold/warm/offline starts (three per variant where feasible), long gaps, repeat WebGL restore (if available), control pixels and scene screenshots. Missing device API, offline readiness or actual evidence means open, not pass.

## Hardware decision gate (unchanged)

1. Run existing `experiments/m14b-diagnostic/RUN-Mac.command` on Mac M4, controlled 60 Hz/visible/step=1/1179×2556. Two paired orders, 12 starts, raw timing traces, matched-age RSS at 4/8 seconds. Original short-gate regressions: warm FCP 76→92 ms; cold splash p99 17.7→50.1 ms; warm RSS +47.2 MiB. A separate trace correlates 50.8 ms with texture upload/merge and GPU wait, **not causality**. No reduced texture/resolution, no forced GC or GPU synchronization, no threshold changes.
2. Only if both orders support a reproducible, specific cause consider a single M14c runtime correction; no new speculative handoff implementation. If not, stop the acceleration experiment and keep M12k. Any M14c must clear original short gate before full strict A/B; hardware results and approval required before activation.
3. Retain all original scene checks (including both back paths from a country and user-triggered deselection) plus physical iPhone and separate full-flag visual coverage. Inspect actual preserved screenshots for full globe relief (Alps/Himalayas/Andes; ice and coast detail), day/night, route dashes/pins, rotation/zoom, every comet path/occlusion and star layer during motion, splash-to-globe continuity/first actual frame, cold/warm/offline and context restoration. Add any new visual enhancement only in a separate candidate after accepted reference captures and matched physical performance/quality comparison. Model tests alone never justify a visual effect or a performance claim.

No Chrome executable or physical Mac/iPhone usable in the cloud executor; no new FPS/p99/RSS/WebGL or pixel result. M14 remains open, M12k active and M13/M14b not-accepted. M15 not started.
