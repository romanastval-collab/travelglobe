# Travel Lights — M15 splash visual closure (no activation)
27 December 2026. Parent b4e7e3c15a67e70b9233df542aba150cd1d0d390.
The user asked for the final splash visual improvement, not a new theme or
new fast-start experiment. M12k remains active, Main untouched, all previous
M14/M15 acceptance gates open. The old 3.5 s timeline is retained deliberately
to isolate visual quality. It is not a solution to the 1–2 s startup target.

## Independent options
- A control: exact M12k 248-file source.
- B Silk (recommended for physical QA): more measured early light, smoother
  pre-existing radial scrim and earlier wordmark fade within its original
  700 ms interval. No added layers, animation, geometry, filters, draw pass,
  JS, asset fetch, or shader. Only fixed cubic-bezier and four existing
  gradient-stop parameters in css/rim395.css. Same start/end, same seven layer
  schedule, same opaque black first frame and fully revealed globe.
- C Horizon: deeper central scrim, more dramatic contrast and faster middle
  reveal, same timing and constraints. Same single-file independently sealed
  derivative. Do not combine B and C.
- Separate optional iOS startup image alignment: 12 existing launch-*.png
  references point to old upper wordmark + old stars whereas the historical
  Mac initial dark splash has centered 88vw wordmark. Re-render the USER'S
  exact SVG outline to the same 12 original dimensions, dark #040508, #f2f4f8.
  No new filename or request. 299,931 -> 181,433 bytes across all twelve
  (-39.51%). 1179×2556 thresholded logo bounding boxes match the real M12k
  screenshot within 2 pixels (see TESTS.json). Not an actual PWA capture.
  Need confirm which launch images iOS actually uses, size/safe areas and
  normal vs light/reduced-motion; iOS might cache old startup images.
  Do not install new roots, reset personal PWA or clear personal data.
  Exact archive of the new images is in the user's Library, independently
  from B/C. Generated locally with Inkscape 1.4 and lossless PNG encoding.

## Actual evidence and limitations
The comparison uses actual archived Mac M12k early splash and full native
1179×2556 step=1 overview screenshots from run-2. Intermediate frames
composite those real images using a numerical approximation of the existing
curves, scrims, geometry and eight intro glints. The UI backdrop is estimated
only in the UI strips. They are NOT new browser/device frames or true frame
timings. The stable first/final source screenshots are identical across
variants. The GIF/MP4 is a review-only animation with original 3.5 s schedule
and end holds. No design score is hardware proof. Chromium wrapper exists
but no executable browser engine; no new native performance results.

## Reproduce
```bash
python3 -B experiments/m15-splash-polish/splash_candidates.py --source /path/to/M12k/preview --output /new/temp/splash-candidates
python3 -B experiments/m15-splash-polish/test_polish.py --source /path/to/M12k/preview --candidates /new/temp/splash-candidates --archive /path/to/M14b-QA-results.zip --out /new/temp/test.json
python3 -B experiments/m15-splash-polish/render_review.py --source /path/to/M12k/preview --candidates /new/temp/splash-candidates --archive /path/to/M14b-QA-results.zip --out /new/temp/review
```
Offline generation and models need Inkscape/Pillow/NumPy. Mac native runner
needs the existing M12k QA environment, not Inkscape or PIL/NumPy. 73 offline
checks passed: exact 248 inputs, reversible patches, unchanged CSS structure,
timing/delay, monotonic curves and endpoints, 12 PNG sizes/bytes/geometry,
model/source consistency and original timed AST. It does not certify paint
cost, GPU memory, frame pacing or 10/10 aesthetics.

## Physical confirmation and safe integration
With the Mac M4, in temporary checkpoint checkout, existing QA kit and
Chrome. Independent B then C only as needed. Prior device handoff performs
short fresh full-resolution 60 Hz preflight, then a new valid full control,
then one independent candidate. No candidate if invalid control. Original
absolute/relative startup, frame, RSS, texture, offline restoration gates
remain unchanged, fast-only gate explicit and not passed by this CSS study.
```bash
"$M12K_KIT/.venv/bin/python" -B experiments/m15-splash-polish/run_mac_pair.py --kit "$M12K_KIT" --output /new/temp/physical-silk --variant silk
```
Observe six separate visual phases after timing tests, not in timed path.
Physical iPhone/Safari/PWA compare B or C and the separate startup-image
candidate at matched viewport/theme and device modes. Build in isolated QA
copies using previous trusted private HTTPS/session guards; do not copy
binary assets or CSS to production. Check normal, cold, warm, offline, skip,
slow resources, reduced motion and light theme. Inspect guide star and
globe: exact unchanged CSS/JS and full relief, no jump/dim ghost title,
native 60 FPS on Mac, p95/p99 and RSS/Metal footprint. Keep the existing
hardware 1–2 s gate. Reapply the chosen curves semantically on approved
fast handoff only after causal speed diagnostics and review, not blindly
scale or combine. Main currently has different still388.css/index.html
blobs from M12k; rim395, guide CSS and representative iOS PNG match at
read-only 17139bb. Do not overwrite fresh Main. Add chosen variant to
integration guard scope only after independent acceptance; no direct
integration or activation. User must approve visual result and final publish.
