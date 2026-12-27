#!/usr/bin/env python3
"""Independent experiment; no change to active M12k."""
from pathlib import Path
import sys,argparse,importlib.util,hashlib,subprocess,json,re
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('finish_prev',HERE.parent/'m14-celestial-finish/build_finish.py')
prev=importlib.util.module_from_spec(spec);spec.loader.exec_module(prev)
once=prev.once
visualspec=importlib.util.spec_from_file_location('visual_prev',HERE.parent/'m14-visual/build_visual.py')
visual=importlib.util.module_from_spec(visualspec);visualspec.loader.exec_module(visual)
def sky_optical(s):
    return prev.sky(prev.silk_cached(s))
def sky_safe(s):
    # Existing independently-tested safety transforms only, no new draw.
    return prev.sky_occlusion(visual.motion_safe(sky_optical(s)))
def packed(s):
    s=prev.night_guard(s)
    s=once(s,'uniform float uFr;','uniform vec4 uFr;')
    s=once(s,'col*=1.-(uFr>.5?vec3(.57,.48,.31):vec3(.52,.44,.30))*night;','col*=1.-uFr.xyz*night;')
    s=once(s,'mix(uLtP.z*.09,uFr>.5?1.:1.085,night)','mix(uLtP.z*.09,uFr.w,night)')
    # w encodes the two discrete states, with a threshold separated from both
    # values even under mediump. No dependent conditional selection is added.
    assert s.count('uFr>.5')==17 and s.count('uFr<.5')==1,(s.count('uFr>.5'),s.count('uFr<.5'))
    s=s.replace('uFr>.5','uFr.w<1.04').replace('uFr<.5','uFr.w>1.04')
    s=once(s,'const U = [','const m14FrostNight=Object.freeze([.57,.48,.31,1.]),m14RegularNight=Object.freeze([.52,.44,.30,1.085]);\nconst U = [')
    return once(s,'(this.m12fUniforms?this.m12fSetUniform(u.uFr,1, g._frost ? 1 : 0):gl.uniform1f(u.uFr, g._frost ? 1 : 0));','{const fr=g._frost?m14FrostNight:m14RegularNight;(this.m12fUniforms?this.m12fSetUniform(u.uFr,4,fr[0],fr[1],fr[2],fr[3]):gl.uniform4f(u.uFr,fr[0],fr[1],fr[2],fr[3]));}')
V={'control':{},'night-frost-guard':{'js/fields.js':prev.night_guard},'night-packed-uniform':{'js/fields.js':packed},'sky-optical':{'js/sky401.js':sky_optical},'sky-safe':{'js/sky401.js':sky_safe}}
def build(source,dest,variant):
    prev.prepare(source,dest);changes=V[variant]
    for name,fn in changes.items():
        p=dest/name;p.write_text(fn(p.read_text()))
        subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
    diff=[k for k in prev.MANIFEST if hashlib.sha256((dest/k).read_bytes()).hexdigest()!=prev.MANIFEST[k]]
    assert set(diff)==set(changes),diff
    assert {str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file()}==set(prev.MANIFEST)
    return {'status':'review-only-not-accepted','variant':variant,'verified':len(prev.MANIFEST),'changed':diff,'sha256':{k:hashlib.sha256((dest/k).read_bytes()).hexdigest() for k in diff}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--destination',type=Path,required=True);p.add_argument('--variant',choices=V,required=True);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
