#!/usr/bin/env python3
"""Build a test-only M14b iPhone fixture with improved passive evidence.
Same original runtime, shader, SW, flags and quality. No release verdict.
"""
import argparse,hashlib,json,re,subprocess,sys
from pathlib import Path
from urllib.parse import urlsplit
HERE=Path(__file__).resolve().parent
OLD=HERE.parent/'m14b'/'phone_build.py'
def once(s,a,b):
    if s.count(a)!=1:raise ValueError('Phone probe anchor drift: '+a[:80])
    return s.replace(a,b,1)
def improve(s):
    s=once(s,"const initialOnline=navigator.onLine,initialControlled=!!navigator.serviceWorker.controller,frames=[];",
        "const initialOnline=navigator.onLine,initialControlled=!!navigator.serviceWorker.controller,frames=[];report.evidenceSchema=2;")
    s=once(s,"return {time:performance.now(),marks,renderer:",
        "return {time:performance.now(),fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,viewportGeometry:g?[g.w,g.h,g.dpr]:null,visibility:document.visibilityState,hasFocus:document.hasFocus(),worldGstep:sessionStorage.getItem('world-gstep'),marks,renderer:")
    s=once(s,"report.starts.push({label:!initialOnline?'offline':initialControlled?'warm-controlled':'cold/uncontrolled',initialOnline,initialControlled,visible:window.__m14Visible||null,splashRAF:stat(frames),snapshot:snapshot(),visibilityHistory:[...visibilityHistory]});",
        """const shot=snapshot(), end=shot.marks.find(m=>m.name==='w-end')?.t??null;
 const splashWindow=shot.fcp==null||end==null?null:frames.filter(t=>t>=shot.fcp&&t<=end);
 report.starts.push({label:!initialOnline?'offline':initialControlled?'warm-controlled':'cold/uncontrolled',initialOnline,initialControlled,visible:window.__m14Visible||null,splashRAF:stat(frames),rawRAF:frames.slice(),fcpToEndStats:splashWindow?stat(splashWindow):null,snapshot:shot,visibilityHistory:[...visibilityHistory]});""")
    s=once(s,"window.__m14Visible={t1,t2,ready:ready(),buffer:f?[f.c.width,f.c.height]:null,hit:g&&document.elementFromPoint(g.cx,g.cy)?.id}",
        """window.__m14Visible={t1,t2,ready:ready(),buffer:f?[f.c.width,f.c.height]:null,viewportGeometry:g?[g.w,g.h,g.dpr]:null,hit:g&&document.elementFromPoint(g.cx,g.cy)?.id,epoch:f?.initEpoch,gen:f?.gen,step:f?.step,visibility:document.visibilityState,hasFocus:document.hasFocus(),splashAbsent:!document.querySelector('#splash'),introCleared:!document.body.classList.contains('intro'),fieldVisible:!!f&&getComputedStyle(f.c).visibility==='visible'&&Number(getComputedStyle(f.c).opacity)>0,globeVisible:!!g&&getComputedStyle(g.canvas).visibility==='visible'&&Number(getComputedStyle(g.canvas).opacity)>0,globeInteractive:!!g&&getComputedStyle(g.canvas).pointerEvents!=='none'}""")
    s=once(s,"let start=performance.now();try{ext.loseContext();","let start=performance.now();r.triggerMs=start;try{ext.loseContext();")
    s=once(s,"r.after=snapshot();r.ms=performance.now()-start;",
        "r.after=snapshot();r.ms=performance.now()-start;r.fullSubmitMs=r.after.marks.find(m=>m.name==='w-m12k-full-submitted'&&m.detail?.epoch===r.after.epoch&&m.t>=start)?.t??null;")
    s=once(s,"res.push({name,raf:stat(ts),draw:stat(actual),steps:[...new Set(steps)],buffer:",
        "res.push({name,raf:stat(ts),draw:stat(actual),rawRAF:ts,rawDrawRAF:actual,steps:[...new Set(steps)],buffer:")
    return s
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def build(source,destination,origin,variant):
    dest=destination.resolve()
    # Existing builder verifies source SHA, origin, derives only isolated app JS.
    subprocess.run([sys.executable,'-B',str(OLD),'--source',str(source.resolve()),'--destination',str(dest),'--origin',origin,'--variant',variant],check=True)
    # Existing probe is ahead of the CSP meta intentionally. Preserve insertion
    # position and all app files; revise only the test observer's export.
    p=dest/'index.html';old=p.read_text()
    m=re.search(r'<head>\s*<script>(/\* M14 test-only inline harness\..*?)</script>',old,re.S)
    if not m:raise ValueError('Probe not detected in isolated index')
    js=improve(m.group(1))
    js_check=subprocess.run(['node','--check','-'],input=js.encode(),capture_output=True)
    if js_check.returncode:raise ValueError(js_check.stderr.decode())
    p.write_text(old[:m.start(1)]+js+old[m.end(1):])
    # Record hashes outside the timed app. No server, no trusted roots installed.
    return {'variant':variant,'origin':origin,'observerSchema':2,'indexSHA256':sha(p),'swSHA256':sha(dest/'sw.js'),
            'files':{str(x.relative_to(dest)):sha(x) for x in sorted(dest.rglob('*')) if x.is_file()}}
def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',required=True,type=Path);p.add_argument('--destination',required=True,type=Path)
    p.add_argument('--control-origin',required=True);p.add_argument('--fast-origin',required=True)
    a=p.parse_args()
    roots=[urlsplit(s) for s in (a.control_origin,a.fast_origin)]
    if any(u.scheme!='https' or not u.hostname or u.username or u.password or u.query or u.fragment or u.path not in ('','/') for u in roots):
        p.error('Two already-trusted private HTTPS origins required')
    if (roots[0].hostname,roots[0].port or 443)==(roots[1].hostname,roots[1].port or 443):
        p.error('Variants must have different origins, not just paths/case')
    d=a.destination.resolve();d.mkdir(parents=True,exist_ok=False)
    builds=[build(a.source,d/v,origin,v) for v,origin in [('control',a.control_origin),('fast',a.fast_origin)]]
    x,y=[b['files'] for b in builds]
    expected={'index.html','js/app.js','js/fields.js'}|{name for name in x if name.endswith('.webmanifest')}
    if set(x)!=set(y) or any(x[k]!=y[k] for k in x if k not in expected):raise ValueError('Unexpected variant differences')
    (d/'evidence-fixtures.json').write_text(json.dumps({'status':'isolated-device-fixtures-not-tested','builds':builds},indent=2))
    print('Ready for physical iPhone QA only after trusted private origin and authorized device access. No server started.')
if __name__=='__main__':main()
