#!/usr/bin/env python3
"""Independent visual finishing experiments from SHA-pinned M12k."""
from pathlib import Path
import sys,argparse,hashlib,subprocess,json,importlib.util
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14-celestial'))
from build import prepare,MANIFEST,once,comet_cache,halo_cache,sky_occlusion
# Load prior authoring transforms without ambiguous module name.
spec=importlib.util.spec_from_file_location('quality_prev',HERE.parent/'m14-celestial-quality/build.py')
prev=importlib.util.module_from_spec(spec);spec.loader.exec_module(prev)
def silk(s):
    # The same five stops and continuous tapered ribbon. A longer-lived
    # shoulder within the existing length; same peak width and clip extent.
    s=prev.comet(s)
    s=once(s,'[[0,.84],[.16,.55],[.42,.25],[.72,.052],[1,0]]','[[0,.84],[.16,.59],[.42,.30],[.72,.073],[1,0]]')
    return once(s,'.61*Math.pow(1-j/16,1.48)','.61*Math.pow(1-j/16,1.18)')
def silk_cached(s):
    s=comet_cache(s)
    s=once(s,'(d?.60:.68)','.68')
    s=once(s,'   if(d)dWidths??=','   const headOpacity=d?[.66,.79,.75][n]:[.57,.72,.68][n];\n   if(d)dWidths??=')
    s=once(s,'alpha*[.57,.72,.68][n]','alpha*headOpacity')
    s=once(s,'[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]','[[0,.84],[.16,.59],[.42,.30],[.72,.073],[1,0]]')
    return once(s,'.61*Math.pow(1-j/16,1.48)','.61*Math.pow(1-j/16,1.18)')
def sky(s):
    s=prev.sky(s)
    # Redistribution (not simply increasing all stars); faint space recedes.
    # No extra count, radii, seed, draw, gradient or animation. Medium-tier
    # coefficients selected once per sky pass, not per star.
    s=once(s,'d?.14+.46*p*p:.16+.41*p*p','d?.105+.57*p*p:.16+.41*p*p')
    s=once(s,'   const detailed=g.textured;','   const detailed=g.textured,midBase=d?.20:.25,midScale=d?.46:.35;')
    s=once(s,'detailed?Math.min(.67,o):.25+.35*o','detailed?Math.min(.67,o):midBase+midScale*o')
    # Preserve the guide anchor and all existing CSS effects. Quieten the
    # seven secondary glints selectively, notably the two near top text.
    s=once(s,' const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];',' const offsets=[.036,.04,.018,.035,.021,.029,.022,.03];\n const dGlints=[.60,1,.52,.65,.56,.54,.42,.46],baseGlints=[.65,1,.65,.65,.65,.65,.65,.65];')
    s=once(s,'   lights.forEach((el,i)=>{','   const glintStrength=d?dGlints:baseGlints;\n   lights.forEach((el,i)=>{')
    return once(s,'(i===1?1:.65)*smooth((gap-2)/14)','glintStrength[i]*smooth((gap-2)/14)')
def pearl(s):
    # Same fitted shell and alpha profile. Slightly more pearlescent, less
    # saturated on the illuminated limb. Same seven stops and exponentials.
    s=prev.halo(s)
    return once(s,'.21*Math.exp(-12*t)','.29*Math.exp(-12*t)')
def night(s):
    # Keep prior accepted-for-review optical constants; test them under
    # synthetic country-selection states, lamp toggle and zoom instead of
    # indiscriminately lifting the whole night side yet again.
    return prev.night(s)
def night_guard(s):
    # The stress matrix exposed actual additional clipped channels on Frost.
    # Preserve the approved Frost shader math exactly; keep the prior
    # premium coefficients for other palettes. Uniform selections are new
    # work, so hardware non-regression is still an explicit gate.
    s=night(s)
    s=once(s,'col*=1.-vec3(.52,.44,.30)*night;','col*=1.-(uFr>.5?vec3(.57,.48,.31):vec3(.52,.44,.30))*night;')
    return once(s,'mix(uLtP.z*.09,1.085,night)','mix(uLtP.z*.09,uFr>.5?1.:1.085,night)')

V={'control':{},'comet-premium':{'js/sky401.js':prev.comet},'sky-premium':{'js/sky401.js':prev.sky},'halo-premium':{'js/globe.js':prev.halo},'comet-silk':{'js/sky401.js':silk},'comet-silk-cache':{'js/sky401.js':silk_cached},'sky-hierarchy':{'js/sky401.js':sky},'sky-hierarchy-occlusion':{'js/sky401.js':lambda s:sky_occlusion(sky(s))},'halo-pearl':{'js/globe.js':pearl},'night-premium':{'js/fields.js':night},'night-frost-guard':{'js/fields.js':night_guard},'review-only':{'js/sky401.js':lambda s:sky(silk_cached(s)),'js/globe.js':pearl,'js/fields.js':night_guard}}
def build(source,dest,variant):
    prepare(source,dest);changes=V[variant]
    for name,fn in changes.items():
        p=dest/name;p.write_text(fn(p.read_text()))
        subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
    diff=[k for k in MANIFEST if hashlib.sha256((dest/k).read_bytes()).hexdigest()!=MANIFEST[k]]
    assert set(diff)==set(changes),diff
    assert {str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file()}==set(MANIFEST)
    return {'status':'review-only-not-accepted','variant':variant,'verified':len(MANIFEST),'changed':diff,'sha256':{k:hashlib.sha256((dest/k).read_bytes()).hexdigest() for k in diff}}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--destination',type=Path,required=True);p.add_argument('--variant',choices=V,required=True);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
