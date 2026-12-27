# M15 fast-clean — one short native Mac A/B
27.12.2026. Based on checkpoint 358efeef00e2f6df17bb2c22f88a48d00e2b7554. No active application modification. M12k remains active. Existing M14b and optical candidates remain not accepted. Main and feature branch unchanged by this work.

## Exact candidate
The included fast-clean.patch is byte-identical to the corrective catalogue's sealed patch (SHA256 a5a155e8fadb6627e22774e2900b8cea66ab923a142739a4453dfef7332aea94). It changes only app.js and fields.js in the disposable M12k derivative. Check all 248 original hashes and both patched hashes, exact tree scope and the two pinned flag blobs restored identically for A and B. No Node, extra installations, downloading the large kit, recompression, reduced resolution or changed shaders/texture data. The B Final splash CSS, optical candidates and other scenarios stay independent. Fast uses the existing M14b proof, with the corrective cleanup, under the original m14fast query; do not run the ordinary M14b candidate by mistake.

## On the actual Mac (local Codex, disposable checkout)
```sh
bash experiments/m15-fast-clean/RUN-Fast-Clean-Mac.command
```
Launcher requires Darwin arm64 and existing Chrome, verifies kit SHA before running. It uses the downloaded M12k QA kit's venv and its original local assets. If kit is in another location set M12K_KIT to the **Mac-QA** directory. No system settings, power mode, adaptive settings or existing browser profiles changed. No changes to personal app data. New folder in Documents/ChatGPT/Travel Lights; one small ZIP with raw JSON and logs plus REPORT.ru.md and PAIR.json. Return ZIP even if rejected; it has no images or full asset copies. Use actual device, not Linux or software browser.

Sequence, one fresh Chrome per arm:
1. M12k blank page visible/focused 60Hz, one cold, one warm and one offline start, 60 FPS rotation/zoom at native 1179×2556 DPR3 step=1, original full texture and fixed-pose pixel readbacks, three rapid offline WebGL restores, settled memory. Control must be valid before starting fast-clean.
2. fast-clean exact same sequence. No fallback; all three visible full native handoffs ≤2s.
3. Preserve original strict comparison math, except one profile instead of three and exact fast-clean identity. No changes to numerical thresholds, motion or startup observers. Existing original after-handoff RSS/heap, preserved raw intervals, plus matched-age RSS at 4/8 seconds after navigation (supplementary strict gate, no missing/late values). Preserve raw long-gap overlaps and FCP/full submit. These extra snapshots happen **after** the original startup capture; their intervention is symmetric. RSS is not GPU allocation and may double-count shared pages; heap is GC-sensitive. One sample per profile is only a screen, not a performance certificate.
4. Stop, even if short screen passes. No automatic full A/B. If not-accepted, examine raw evidence and correct actual source defects before any further run. No candidate activation, release or merge. Full 14 scenes per arm, nine starts/restorations, iPhone/PWA, visual approval, physical GPU footprint and integration remain open.

Strict restoration check now rejects the first wrong buffer instead of proceeding. No changes to runtime recovery logic or threshold. The original comparator is reused in memory and the size/identity changes are explicit; original scene checks remain open/false in the short comparison, never waived for release.

## Software verification (not Mac)
```sh
python3 -B experiments/m15-fast-clean/test_short.py --source /path/to/M12k/preview
```
Seven tests including 19 independent synthetic negative gate cases, 30-FPS control rejection, source drift, wrong OS guard, and derivation of both trees from actual 248 files. No hardware timings manufactured. Native short pair not executed because the available execution environment was Linux x86_64. No new runtime changes beyond the already sealed corrective patch. No software results claim that FPS, visible 1–2s, memory or native WebGL recovery passed.
