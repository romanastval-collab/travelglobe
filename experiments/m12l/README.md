# M12l — final startup acceptance, controlled-cache buffer probe

**Experimental, pending native acceptance. DO NOT PROMOTE.** Parent `ffe1653b01db65516d7d773c0ef3ddbf525211c4` (M12k). Main and the published M12b preview are out of scope. The previous checkpoint and downloadable M12k kit stay immutable. This step adds only files in `experiments/m12l` to the graphics development branch, not the application runtime in the repository root.

## Candidate and why

M12k deliberately skipped exact initial sizing if `navigator.serviceWorker.controller` was present, while ordinary cold browser launches allocated the exact existing buffer before `getContext`. The Mac QA showed very small offline differences; the optimized allocation was **not active** in those controlled launches. It is not justified to attribute the offline difference to the pre-sizing code. Cached launches also preserve the normal 400ms relief blend; reducing that blend or extending the splash would not be a valid optimization.

M12l adds one narrowly scoped opt-in `m12lcachebuffer=1` to the existing M12k Service Worker guard. `m12kbuffer=1` is still required; `m12kTarget`, exact size, original authoritative draw sizing, all stable-viewport / ordinary browser / standalone / hidden / map / theme reload / debug / epoch / reduced-motion guards are unchanged. No shader, texture or relief bytes, CSS, DPR, step, animation or default behavior are altered. A distinct derived cache-version literal avoids conflating runtime builds. Installed standalone/PWA is still deliberately excluded until real safe-area dimensions and platform behavior are measured. No automatic release on any result.

## Incremental Mac acceptance kit

`run-m12l.py` is self-contained except for the already installed Python 3.9+ and Playwright, already downloaded **exact** M12k `Mac-QA/preview/` and installed Google Chrome. It embeds a SHA-256 manifest for 248 preview files, verifies each from the original QA kit, copies only those files to a private temporary directory, applies the reversible guard patch and two version literals, validates the exact three-file difference, and serves the derived preview only on 127.0.0.1. No real data is loaded. Source and existing browser profiles remain untouched; Chrome launches with a fresh isolated profile. Archive output contains only QA report and summary (synthetic fixture, diagnostic metadata). Files are removed from the temporary directory after the run. No main / preview deployment. The local browser renderer is separately recorded; software/headless never qualifies as native Mac evidence.

From the previously downloaded `Mac-QA` directory:

```sh
.venv/bin/python run-m12l.py --poses --legacy
```

Defaults: three alternating `M12k buffer+wake` versus `M12l buffer+wake+cache buffer` pairs in separate browser processes, local cold visit, actual SW controlled warm and offline visits, two five-second rotation/zoom phases, texture samples and optional three field-framebuffer hashes outside the timed interval, three offline context-loss/recovery cycles per variant per pair (18 total, second is rapid; first/third settle one second). `--legacy` additionally reruns the historical no-buffer/no-wake control separately, at most two cycles, and **never** treats that obsolete control as the candidate. A failure is saved with the actual loss/event/restore request sequence and bounded 500ms state observations; no forced draw, app heartbeat, shader or readiness alteration. If a cycle fails, subsequent invalid cycles are not counted as passes. Records trigger→full submit and restore event→full submit, exact sampled contents and critical requests, real handoff mark versus nominal splash clock, JS heap and bounded app counters. Best-effort Chrome RSS uses only the isolated browser's CDP-reported pids; no process command lines/pids are written. Resident pages may be multiply counted and this is not GPU/system memory. No forced GC, GPU finish or readPixels inside timed phases. Real iPhone/PWA, GPU/system memory and whole composited-scene visual equality remain separate requirements.

`--check-only` verifies original and temporary derived integrity without starting a browser. `--software --small --pairs 1 --skip-motion --restore-cycles 0` is diagnostic only; cannot pass release gates. The summary keeps candidate and historical reference distinct; time limits, actual completion of every expected cycle, no critical network, texture/frame hashes, p95/p99 and non-regression comparisons fail closed. Results on localhost are not public CDN/network latency evidence; a full GL submit is not physical display presentation. The 50ms handoff allowance is a QA scheduling tolerance, not a change to the original 3500ms splash duration.

## Local verification and limitations

- 26 deterministic guard cases, including exact dimensions, controlled opt-in, unchanged cold/default/reference behavior, no double write, all prior exclusions (standalone, hidden, map, reduced motion, altered viewport, theme reload, debug, context epoch and canvas identity); patch reverses byte-for-byte to original `fields.js`. `guards.mjs` uses the actual code extracted from original/derived runtime, not a separately reimplemented condition.
- 27 pure harness cases: failure classification, rapid sequence, simulated valid cycles, explicit timeout and cleanup, missing cycle and offline regression fail closed, synthetic full gates still cannot claim physical iPhone or GPU memory. RSS parser unit used mock CDP with only the test process and real `ps`.
- SHA-256 verification of 248 original QA-preview files, tampered-file rejection, only three derived code/version paths differ. Rebuilt developer preview has 252 files (includes four local files omitted from distributed QA); the same three paths differ and no paths added/removed. JS/Python syntax checks; no changes to application default code. Existing M12k result is not relabeled M12l.
- **New runtime browser execution blocked in the current environment:** Chromium wrapper points to a missing executable (`/usr/lib/chromium/chromium`); Playwright launch failed before any page opened. The runner explicitly produces an incomplete report with all gates false. No synthetic tests are presented as actual GPU evidence. Native Mac rerun is required; if controlled pre-sizing does not deliver a reproducible gain without quality/FPS/cache/memory regression, do not advance that candidate. Retain M12k checkpoint as measured reference. No extra M12 letters planned; finish the M12l gate or document a specific blocking condition before M13.

## Developer reproduction

```sh
python experiments/m12l/build_preview.py /new/preview
node experiments/m12l/guards.mjs /path/to/m12k/js/fields.js /new/preview/js/fields.js
python experiments/m12l/test_harness.py
python experiments/m12l/run-m12l.py --source /path/to/original/m12k/preview --check-only
```
