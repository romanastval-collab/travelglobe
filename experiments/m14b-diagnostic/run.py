#!/usr/bin/env python3
"""Read-only hardware diagnostic for M14b, not an acceptance runner.

Original runtime is only derived into the pinned runner's temporary directory.
The original full A/B, gates, assets, adaptive resolution and production stay
unchanged. Runs two crossover pairs, no scenes or restores, no activation.
"""
import argparse
import asyncio
import hashlib
import json
import math
import platform
from pathlib import Path
import re
import statistics
import subprocess
import sys
import time
import zipfile

HERE = Path(__file__).resolve().parent
RUNNER = HERE.parent / "m14b" / "runner.py"
PIN = "ef43ebb1633914921d9587e563b4163216112ae1674501ec77d8b5123b65c423"
LABELS = ("cold", "warm", "offline")
ORDER = ("control", "fast", "fast", "control")
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Runner anchor drift: {old[:90]}")
    return text.replace(old, new, 1)


def diagnostic_prefix(source):
    """Reuse the pinned runner's initialization and functions, never run main."""
    if hashlib.sha256(source).hexdigest() != PIN:
        raise ValueError("M14b runner SHA256 mismatch; refuse modified input")
    text = source.decode("utf-8").split("\nasync def main():", 1)[0]
    # Save the original statistic from the original timestamps without removing
    # the evidence. No instrumentation added to app.js / fields.js.
    text = once(text, "s.pop('raf')", "s['raf']")
    text = once(text, "return {handoffVisible:window.__m14Visible,marks,raf:",
                "return {snapshotTimeMs:performance.now(),visibility:document.visibilityState,hasFocus:document.hasFocus(),worldGstep:sessionStorage.getItem('world-gstep'),handoffVisible:window.__m14Visible,marks,raf:")
    text = once(text, "s['browserRSS']=await rss_snapshot(browser);",
                "s['rssBeforeMs']=await evaluate(pg,'()=>performance.now()',5);s['browserRSS']=await rss_snapshot(browser);s['rssAfterMs']=await evaluate(pg,'()=>performance.now()',5);")
    return text


def gap_stats(ts):
    d = sorted(b-a for a, b in zip(ts, ts[1:]))
    if not d:
        return None
    n = len(d)
    return {"n": n, "fps": 1000*n/sum(d), "p95": d[math.ceil(n*.95)-1],
            "p99": d[math.ceil(n*.99)-1], "max": d[-1]}


def intervals(sample, stop=None):
    """Retain gaps and nearby marks; overlap is not causal attribution."""
    ts = sample.get("raf") or []
    marks = [m for m in sample.get("marks", []) if isinstance(m.get("t"), (float, int))]
    start = {m["name"].replace("start-", "", 1): m for m in marks if
             re.match(r"w-m3-job-start-\d+-", m["name"])}
    jobs = []
    for m in marks:
        if re.match(r"w-m3-job-end-\d+-", m["name"]):
            key = m["name"].replace("end-", "", 1)
            if key in start:
                a = start[key]["t"]
                if a <= m["t"]:
                    jobs.append({"name": key, "start": a, "end": m["t"]})
    end = sample.get("actualEndMs", 0) if stop is None else stop
    return [{"start": a, "end": b, "gap": b-a,
             "overlappingJobs": [j for j in jobs if j["start"] < b and j["end"] > a],
             "marksNear": [m for m in marks if a-10 <= m["t"] <= b+10]}
            for a, b in zip(ts, ts[1:]) if b <= end and b-a >= 25]


def rss_value(sample):
    x = sample or {}
    return x.get("rssKiBSum") if x.get("available") and not x.get("partial") else None


def delta(a, b):
    return round(b-a, 2) if isinstance(a, (int, float)) and isinstance(b, (int, float)) else None


def aligned_value(sample, target):
    matches = [m for m in sample.get("alignedMemory", []) if m.get("targetMs") == target
               and m.get("comparable") is True]
    return rss_value(matches[0].get("rss")) if len(matches) == 1 else None


def compare_pair(control, fast):
    if [s.get("label") for s in control] != list(LABELS) or [s.get("label") for s in fast] != list(LABELS):
        raise ValueError("Incomplete diagnostic pair")
    result = {}
    for a, b in zip(control, fast):
        def early(s):
            return gap_stats([t for t in s["raf"] if t <= 1000])
        x, y = early(a), early(b)
        row = {"fcpDeltaMs": delta(a.get("fcp"), b.get("fcp")),
               "fullSubmitDeltaMs": delta(a.get("fullSubmitMs"), b.get("fullSubmitMs")),
               "splashP95DeltaMs": delta(a["splashStats"].get("p95"), b["splashStats"].get("p95")),
               "splashP99DeltaMs": delta(a["splashStats"].get("p99"), b["splashStats"].get("p99")),
               "splashSamples": [a["splashStats"].get("n"), b["splashStats"].get("n")],
               "earlyWindow": {"control": x, "fast": y},
               "handoffRSSDeltaKiB": delta(rss_value(a.get("browserRSS")), rss_value(b.get("browserRSS"))),
               "rssMeasurementWindowsMs": [[s.get("rssBeforeMs"), s.get("rssAfterMs")] for s in (a, b)],
               "alignedRSSDeltaKiB": {str(t): delta(aligned_value(a,t), aligned_value(b,t)) for t in (4000,8000)},
               "visibleMs": [(s.get("handoffVisible") or {}).get("secondFrameOpportunityMs") for s in (a,b)],
               "longGaps": {"control": intervals(a), "fast": intervals(b)},
               "fallback": any(m["name"]=="w-m14b-fallback" for m in b.get("marks",[]))}
        result[a["label"]] = row
    return result


async def aligned_memory(pg, browser, env, target):
    # Only after startup evidence was captured. Never wait inside the startup
    # timing calculation or force GC / GL synchronization.
    now = await pg.evaluate("()=>performance.now()")
    if target > now:
        await asyncio.sleep((target-now)/1000)
    before = await pg.evaluate("""()=>({t:performance.now(),heap:performance.memory?.usedJSHeapSize??null,
      visibility:document.visibilityState,focus:document.hasFocus(),step:window._fields?.step,
      buffer:[window._fields?.c?.width,window._fields?.c?.height]})""")
    rss = await env["rss_snapshot"](browser)
    after = await pg.evaluate("()=>performance.now()")
    # Flag alignment failures, never use a late / incomplete sample silently.
    valid = (target-20 <= before["t"] <= target+100 and 0 <= after-before["t"] <= 250
             and before["visibility"]=="visible" and before["focus"] and before["step"]==1
             and before["buffer"]==[1179,2556] and rss_value(rss) is not None)
    return {"targetMs":target, "before":before, "afterMs":after, "rss":rss, "comparable":valid}


async def blank_check(browser):
    context = await browser.new_context()
    try:
        page = await context.new_page()
        await page.bring_to_front()
        sample = await asyncio.wait_for(page.evaluate("""()=>new Promise(resolve=>{
          const ts=[]; function f(t){ts.push(t);
          if(ts.length<121)requestAnimationFrame(f);
          else resolve({ts,visibility:document.visibilityState,focus:document.hasFocus()});}
          requestAnimationFrame(f);})"""), 12)
        sample["stats"] = gap_stats(sample["ts"])
        sample["valid"] = sample["focus"] and sample["visibility"]=="visible" and 58 <= sample["stats"]["fps"] <= 62
        return sample
    finally:
        await context.close()


async def run_child(env):
    args, report, save = env["args"], env["report"], env["save"]
    startup, evaluate = env["startup"], env["evaluate"]
    report["environment"].update({"diagnosticOnly":True, "restore_cycles":0, "sourceRunnerSHA256":PIN})
    row = {"build":args.variant,"name":args.variant,"startup":[],"motion":[],
           "restore":[],"errors":[],"criticalRequests":[],"status":"running"}
    report["rows"].append(row)
    save()
    async with env["async_playwright"]() as pw:
        browser = await pw.chromium.launch(executable_path=args.chrome,headless=False,args=[
            "--no-proxy-server","--disable-background-networking",
            "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost"])
        try:
            row["browserVersion"] = browser.version
            row["blankPreflight"] = await blank_check(browser); save()
            if not row["blankPreflight"]["valid"]:
                raise RuntimeError("Blank-page 60 Hz/focus preflight failed")
            c=await browser.new_context(viewport={"width":393,"height":852},device_scale_factor=3,
                is_mobile=True,has_touch=True,reduced_motion="no-preference",service_workers="allow")
            await c.add_init_script(env["INIT"])
            pg=await c.new_page()
            await pg.bring_to_front()
            pg.on("pageerror",lambda e:row["errors"].append(str(e)))
            pg.on("response",lambda r:row["errors"].append("HTTP "+str(r.status)+" "+env["urlparse"](r.url).path)
                  if r.url.startswith(env["BASE"]) and r.status>=400 else None)
            pg.on("request",lambda r:row["criticalRequests"].append(env["urlparse"](r.url).path)
                  if env["urlparse"](r.url).path in env["CRITICAL"] else None)
            url=env["BASE"]+env["Q"]
            async def measure(label):
                s=await startup(pg,url,label,row,browser)
                if (s.get("buffer")!=[1179,2556] or s.get("size")!=[393,852,3] or s.get("step")!=1
                    or not s.get("full") or not s.get("hasFocus") or s.get("visibility")!="visible"
                    or "angle metal renderer: apple m4" not in (s.get("renderer") or "").lower()):
                    raise RuntimeError("Native full-resolution/focus preflight failed at "+label)
                if label!="cold" and (not s.get("controlled") or s.get("serverCritical")):
                    raise RuntimeError("Warm/offline cache was not comparable: "+label)
                s["alignedMemory"]=[]
                for t in (4000,8000):
                    s["alignedMemory"].append(await aligned_memory(pg,browser,env,t)); save()
                return s
            await measure("cold")
            await evaluate(pg,"async()=>{const r=await navigator.serviceWorker.register('/sw.js');return r.scope}",25)
            await pg.wait_for_function("()=>!!navigator.serviceWorker.controller",timeout=90000,polling=400)
            row["pixels"]=await evaluate(pg,env["PIXELS"])
            row["poses"]=await evaluate(pg,env["POSES"],65)
            await asyncio.sleep(.5)
            for m in await evaluate(pg,env["MOTION"].replace("1800","5000"),65):
                ts=m.pop("ts")
                m["frameStats"]=env["stats"](ts)
                m["drawIntervalStats"]=env["stats"](m.pop("drawTS"))
                m["renderedFPS"]=round(1000*m["rendered"]/(ts[-1]-ts[0]),2)
                row["motion"].append(m)
            save()
            if not all(58<=m["renderedFPS"]<=62 and m["finalStep"]==1 and m["steps"] and all(v==1 for v in m["steps"]) for m in row["motion"]):
                raise RuntimeError("Motion 60 FPS / full step preflight failed")
            await measure("warm")
            await c.set_offline(True)
            try:
                await measure("offline")
            finally:
                await c.set_offline(False)
            if row["errors"]:
                raise RuntimeError("Page errors; report invalid")
            row["status"]="complete"; report["status"]="complete"
        except Exception as e:
            row["status"]="failed"; row["failure"]=repr(e); report["status"]="incomplete"
        finally:
            save()
            await browser.close()
    return row["status"]=="complete"


def child(argv):
    # No write to the checkout; pin and reuse the exact runner code in memory.
    sys.dont_write_bytecode=True
    sys.path.insert(0,str(RUNNER.parent))
    sys.argv=[str(RUNNER),*argv]
    env={"__name__":"m14b_diagnostic","__file__":str(RUNNER)}
    exec(compile(diagnostic_prefix(RUNNER.read_bytes()),str(RUNNER),"exec"),env)
    try:
        return 0 if asyncio.run(run_child(env)) else 2
    finally:
        env["save"]()
        env["srv"].shutdown(); env["srv"].server_close(); env["work"].cleanup()


def parent():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--source",type=Path,required=True)
    p.add_argument("--output-dir",type=Path,required=True)
    p.add_argument("--chrome",default=CHROME)
    args=p.parse_args()
    if platform.system()!="Darwin" or platform.machine()!="arm64":
        p.error("Physical arm64 Mac needed; no software substitute")
    if not Path(args.chrome).is_file() or not args.source.is_dir():
        p.error("Missing Chrome / existing M12k kit")
    out=args.output_dir.resolve()
    out.mkdir(parents=True,exist_ok=False)
    report={"status":"diagnostic-incomplete","order":list(ORDER),"runs":[],"pairs":[],
            "note":"Not an acceptance runner. No full A/B, no WebGL restore / scenes in this diagnostic. Only descriptive differences; no gates relaxed. RSS is not physical GPU memory. Alignment snapshots add post-startup observations, symmetrically."}
    def save():
        (out/"DIAGNOSTIC.json").write_text(json.dumps(report,indent=2))
    save()
    try:
        for i,variant in enumerate(ORDER,1):
            dest=out/(str(i)+"-"+variant); dest.mkdir()
            command=[sys.executable,"-B",str(Path(__file__).resolve()),"--child",
                     "--source",str(args.source.resolve()),"--variant",variant,
                     "--chrome",args.chrome,"--output-dir",str(dest)]
            proc=subprocess.run(command,check=False,timeout=240)
            files=list(dest.glob("M14b-*/report.json"))
            if proc.returncode or len(files)!=1:
                raise RuntimeError("Child failed or report missing: "+dest.name)
            data=json.loads(files[0].read_text())
            if data.get("status")!="complete" or len(data.get("rows",[]))!=1:
                raise RuntimeError("Incomplete child: "+dest.name)
            report["runs"].append({"variant":variant,"report":str(files[0].relative_to(out))}); save()
            if i>1 and i%2==0:
                a,b=[json.loads((out/r["report"]).read_text())["rows"][0] for r in report["runs"][-2:]]
                control,fast=(a,b) if a["build"]=="control" else (b,a)
                report["pairs"].append({"order": [a["build"],b["build"]],
                    "pixelsEqual":control.get("pixels")==fast.get("pixels"),
                    "posesEqual":control.get("poses")==fast.get("poses"),
                    "samples":compare_pair(control["startup"],fast["startup"])}); save()
        report["status"]="diagnostic-complete-not-acceptance"
    except Exception as e:
        report["error"]=repr(e)
    finally:
        save()
        lines=["# M14b crossover diagnosis",report["status"],report["note"]]
        for pair in report["pairs"]:
            lines+=["## "+" → ".join(pair["order"]),f"Pixels match: {pair['pixelsEqual']}; poses match: {pair['posesEqual']}",
                "| Profile | FCP Δ ms | splash p99 Δ ms | RSS at handoff Δ KiB | RSS at 4s / 8s Δ KiB | Visible control / fast ms |",
                "|---|---:|---:|---:|---:|---:|"]
            for label,x in pair["samples"].items():
                lines.append(f"| {label} | {x['fcpDeltaMs']} | {x['splashP99DeltaMs']} | {x['handoffRSSDeltaKiB']} | {x['alignedRSSDeltaKiB']['4000']} / {x['alignedRSSDeltaKiB']['8000']} | {x['visibleMs']} |")
        if "error" in report: lines.append(report["error"])
        lines.append("Raw rAF, original marks and long-gap overlaps are in DIAGNOSTIC.json and the child reports. None is missing/late, not zero. No acceptance or runtime activation.")
        (out/"REPORT.md").write_text("\n".join(lines)+"\n")
        archive=out.with_suffix(".zip")
        with zipfile.ZipFile(archive,"x",zipfile.ZIP_DEFLATED) as z:
            for f in out.rglob("*"):
                if f.is_file(): z.write(f,f.relative_to(out))
        print("RESULT ZIP:",archive,flush=True)
    return 0 if report["status"]=="diagnostic-complete-not-acceptance" else 2


if __name__=="__main__":
    sys.exit(child(sys.argv[2:]) if sys.argv[1:2]==["--child"] else parent())
