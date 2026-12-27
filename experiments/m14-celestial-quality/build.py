#!/usr/bin/env python3
"""Independent visual refinements; pinned M12k inputs, disposable output only."""
import argparse, sys, json, hashlib, subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14-celestial'))
from build import prepare, MANIFEST, once, comet_tail, sky_depth, halo_shell, night_balanced
def comet(s):
    s=comet_tail(s)
    s=once(s,'   if(d)dWidths??=', '   const headOpacity=d?[.66,.79,.75][n]:[.57,.72,.68][n];\n   if(d)dWidths??=')
    s=once(s,'(d?.60:.68)','.68')
    # Only the existing D glow and tiny nucleus become more distinct. One
    # per-play lookup, not a new draw, geometry, gradient or per-frame branch.
    s=once(s,'alpha*[.57,.72,.68][n]','alpha*headOpacity')
    return s
def sky(s):
    s=sky_depth(s)
    return once(s,'d?.14+.40*p*p:.16+.41*p*p','d?.14+.46*p*p:.16+.41*p*p')
def halo(s):
    return once(halo_shell(s),'.46*(.70*Math.exp(-7.3*t)+.30*Math.exp(-2.2*t))','.42*(.70*Math.exp(-7.3*t)+.30*Math.exp(-2.2*t))')
def night(s):
    s=night_balanced(s)
    return once(once(s,'vec3(.53,.45,.30)*night','vec3(.52,.44,.30)*night'),'mix(uLtP.z*.09,1.065,night)','mix(uLtP.z*.09,1.085,night)')
VARIANTS={'control':{},'comet-premium':{'js/sky401.js':comet},'sky-premium':{'js/sky401.js':sky},'halo-premium':{'js/globe.js':halo},'night-premium':{'js/fields.js':night},'integrated-review-only':{'js/sky401.js':lambda s:sky(comet(s)),'js/globe.js':halo,'js/fields.js':night}}
def build(source,dest,variant):
    prepare(source,dest);changes=VARIANTS[variant]
    for name,fn in changes.items():
        p=dest/name;p.write_text(fn(p.read_text()))
        subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
    diff=[k for k in MANIFEST if hashlib.sha256((dest/k).read_bytes()).hexdigest()!=MANIFEST[k]]
    assert set(diff)==set(changes),diff
    assert set(str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file())==set(MANIFEST)
    return {'status':'review-only-not-accepted','variant':variant,'verified':len(MANIFEST),'changed':diff,'sha256':{k:hashlib.sha256((dest/k).read_bytes()).hexdigest() for k in diff}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--destination',type=Path,required=True);p.add_argument('--variant',choices=VARIANTS,required=True);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
