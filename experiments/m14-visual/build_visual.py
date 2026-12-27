#!/usr/bin/env python3
"""Independent opt-in M12k visual derivatives, never an active release.
The frozen preview is verified, copied, and only the specified file patched."""
import argparse,hashlib,json,sys,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14'))
sys.path.insert(0,str(HERE.parent/'m14b'))
from common import prepare,MANIFEST
from patch import camera,once

def motion_safe(s):
    return once(s,'   function frame(now){\n     const u=', '''   function frame(now){
     // Only live animation: stop hidden/invalid comet without painting a stale frame.
     // No DOM query, layout read, timer, observer, new canvas or extra draw.
     if(fixedPhase==null&&(document.hidden||reduced.matches||!valid||g.mapMode||
        g.k>1.06||g.interacting||document.documentElement.dataset.theme==='light'||
        document.body.classList.contains('intro')||document.body.classList.contains('on-profile')||
        document.body.classList.contains('pg-on'))){stop();return;}
     const u=''')
def comet_polish(s):
    # Optional review only: optical contrast of the existing D head, same size,
    # colors, tail, fade, clip, buffers, duration and drawing operations.
    s=once(s,"(d?.60:.68)","(d?.65:.68)")
    return once(s,"alpha*[.57,.72,.68][n]","alpha*(d?[.66,.79,.75]:[.57,.72,.68])[n]")
def route_clarity(s):
    # Thin routes crossing snow/bright terrain: darker existing underlay only.
    s=once(s,"thread: { w: 1.1, under: 2.4, underC: 'rgba(5,8,19,0.5)' }", "thread: { w: 1.1, under: 2.4, underC: 'rgba(5,8,19,0.65)' }")
    return once(s,"dash: [3, 6], none: [], underC: 'rgba(5,8,19,0.55)'", "dash: [3, 6], none: [], underC: 'rgba(5,8,19,0.65)'")
VARIANTS={'control':None,'motion-safe':('js/sky401.js',motion_safe),'comet-polish':('js/sky401.js',comet_polish),'route-clarity':('js/theme.js',route_clarity),'camera-only':('js/app.js',camera)}
def build(source,dest,variant):
    info=prepare(source,dest)
    selected=VARIANTS[variant]
    if selected:
        rel,fn=selected;p=dest/rel;p.write_text(fn(p.read_text()))
        subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
    hashes={rel:hashlib.sha256((dest/rel).read_bytes()).hexdigest() for rel in MANIFEST}
    diff=[k for k in MANIFEST if MANIFEST[k]!=hashes[k]]
    assert diff==([selected[0]] if selected else []),diff
    assert set(str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file())==set(MANIFEST)
    return {'status':'isolated-review-not-accepted','variant':variant,'verified':info['verifiedOriginalFiles'],'changed':diff,'changedSHA256':{k:hashes[k] for k in diff}}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--destination',required=True,type=Path);p.add_argument('--variant',required=True,choices=VARIANTS);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
