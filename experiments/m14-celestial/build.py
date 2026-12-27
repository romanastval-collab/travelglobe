#!/usr/bin/env python3
"""Independent visual research from SHA-pinned M12k. Never changes active code."""
import argparse,hashlib,json,sys,subprocess
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14'));sys.path.insert(0,str(HERE.parent/'m14b'))
from common import prepare,MANIFEST
from patch import once

def comet_tail(s):
    # Existing D ribbon and outer trace: sustained soft shoulder, smooth faint tip.
    # No extra stops, geometry, width, colors, paths or painting.
    return once(s,'[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]',
                  '[[0,.84],[.16,.55],[.42,.25],[.72,.052],[1,0]]')

def comet_cache(s):
    # Precompute per-play strings/arrays, preserving dynamic C/B state and exact
    # D captured at play, as in the original. No cached CanvasGradient objects.
    s=once(s,'   if(d)dWidths??=', '''   const glow0='rgba('+color+','+(d?.60:.68)+')',glow1='rgba('+color+',0)';
   const stops=rows=>rows.map(([t,o])=>[t,'rgba('+color+','+o+')']);
   const dStops=d?stops([[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]):null;
   const cStops=d?null:stops([[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]);
   const baseStops=d?null:stops([[0,.83],[.27,.45],[.72,.1],[1,0]]);
   if(d)dWidths??=''')
    s=once(s,"glow.addColorStop(0,'rgba('+color+','+(d?.60:.68)+')');glow.addColorStop(1,'rgba('+color+',0)');","glow.addColorStop(0,glow0);glow.addColorStop(1,glow1);")
    return once(s,"for(const [t,o] of (d?[[0,.84],[.16,.49],[.42,.22],[.72,.045],[1,0]]:m6C()?[[0,.78],[.16,.52],[.42,.26],[.72,.055],[1,0]]:[[0,.83],[.27,.45],[.72,.1],[1,0]]))grad.addColorStop(t,'rgba('+color+','+o+')');",
                "for(const [t,css] of (d?dStops:m6C()?cStops:baseStops))grad.addColorStop(t,css);")

def sky_depth(s):
    # Same deterministic star positions, radii, count and parallax. Modest
    # increase in brighter D stars, with warmer/cooler spectral separation.
    return once(s,"d?.14+.37*p*p:.16+.41*p*p,d?(cool<.16?'#ffe9cc':cool<.65?'#b9d4ff':'#e9efff')",
                  "d?.14+.40*p*p:.16+.41*p*p,d?(cool<.16?'#ffe4c5':cool<.65?'#bedaff':'#eef3ff')")

def sky_occlusion(s):
    # When the camera becomes invalid (map/curvature/zero radius), the old
    # checkSky and new sky layer both bypass light updates. Hide the eight
    # existing glints at that transition; ordinary camera path stays intact.
    return once(s,'     if(!valid)return;','     if(!valid){lights.forEach(el=>{el.hidden=true;});return;}')

def halo_density(s):
    # Same seven stops, two-centre geometry, radius, theme hue, inner line.
    # Stronger narrow limb, steeper outer falloff; no extra per-pixel work.
    return once(s,'.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t),.21*Math.exp(-12*t)',
                  '.48*(.83*Math.exp(-8.1*t)+.17*Math.exp(-2.4*t))*(1-t*t),.24*Math.exp(-12*t)')

def halo_shell(s):
    # Approximation to the Blender reference's normalized shell line integral.
    # Same existing two exponentials, seven stops, core alpha, hue and extent.
    return once(s,'.46*(.76*Math.exp(-8.1*t)+.24*Math.exp(-2.4*t))*(1-t*t)',
                  '.46*(.70*Math.exp(-7.3*t)+.30*Math.exp(-2.2*t))*(1-t*t)')

def halo_cache(s):
    # Cache only bounded CPU-side CSS strings for the three approved HC hues.
    # Keep new native radial/conic gradients for each actual geometry.
    s=once(s,'let m10HaloStops=null;','let m10HaloStops=null;\nconst m14HaloStyles=new Map();')
    s=once(s,"      for(const [t,al,tint] of m10HaloStops)g.addColorStop(t,rgba(mix(HC,'#D6E4FF',tint),al));",
      """      let stops=m14HaloStyles.get(HC);
      if(!stops){
        stops=m10HaloStops.map(([t,al,tint])=>[t,rgba(mix(HC,'#D6E4FF',tint),al)]);
        // HC is constrained by HALO[PASS.skin] or its fixed fallback.
        m14HaloStyles.set(HC,stops);
      }
      for(const [t,css] of stops)g.addColorStop(t,css);""")
    return s

def night_light(s):
    # Only existing SK night attenuation: lift the red/green channels a little,
    # retaining the dark-side hue, geometry, relief, city emission and fade.
    # Same GLSL operators and uniform/texture accesses.
    return once(s,'col*=1.-vec3(.57,.48,.31)*night;','col*=1.-vec3(.53,.45,.30)*night;')

def night_balanced(s):
    # Keep the existing daylight emission endpoint unchanged. Compensate
    # reduced relative visibility only through the existing night mix endpoint.
    return once(night_light(s),'mix(uLtP.z*.09,1.,night)','mix(uLtP.z*.09,1.065,night)')

VARIANTS={'control':None,'comet-tail':('js/sky401.js',comet_tail),'comet-cache':('js/sky401.js',comet_cache),
'sky-depth':('js/sky401.js',sky_depth),'sky-occlusion':('js/sky401.js',sky_occlusion),
'halo-density':('js/globe.js',halo_density),'halo-shell':('js/globe.js',halo_shell),'halo-cache':('js/globe.js',halo_cache),
'night-light':('js/fields.js',night_light),'night-balanced':('js/fields.js',night_balanced)}

def build(source,dest,variant):
    info=prepare(source,dest)
    f=VARIANTS[variant]
    if f:
        rel,fn=f;p=dest/rel;p.write_text(fn(p.read_text()))
        subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
    diff=[k for k in MANIFEST if hashlib.sha256((dest/k).read_bytes()).hexdigest()!=MANIFEST[k]]
    assert diff==([f[0]] if f else []),diff
    assert set(str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file())==set(MANIFEST)
    return dict(status='isolated-visual-research-not-accepted',variant=variant,verified=info['verifiedOriginalFiles'],changed=diff,sha256={k:hashlib.sha256((dest/k).read_bytes()).hexdigest() for k in diff})

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--destination',required=True,type=Path);p.add_argument('--variant',required=True,choices=VARIANTS);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
