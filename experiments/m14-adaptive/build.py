#!/usr/bin/env python3
"""Independent experiments. Verify and copy exact M12k to disposable path.
No activation, no downgrade threshold changes, no automatic recovery or deploy."""
import argparse,hashlib,json,subprocess,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m14'));sys.path.insert(0,str(HERE.parent/'m14b'))
from common import prepare,MANIFEST
from patch import once,derive

LOOP_ORIG='  const dt = Math.min(50, t - (lastT || t)); lastT = t;'
LOOP_NEW='  const m14PrevLoopT=lastT;\n'+LOOP_ORIG
CALL='stepProbe(t,moving&&!onlyAuto);'

def sample_clean(s):
    # Candidate strictly limited to avoiding a non-adjacent or ineligible
    # previous *render*. Genuine delayed consecutive callbacks still count.
    s=once(s,LOOP_ORIG,LOOP_NEW)
    s=once(s,CALL,'stepProbe(t,moving&&!onlyAuto&&!document.hidden,m14PrevLoopT);')
    s=once(s,'function stepProbe(t, moving) {','function stepProbe(t, moving, priorLoopT) {')
    return once(s,'  const dt = stepProbe.last ? t - stepProbe.last : 0; stepProbe.last = t;\n  if (!moving || !dt || dt > 100 || F.pumped || F.jobs.length) return;', '''  const previous=stepProbe.last, previousEligible=stepProbe.eligible;
  const dt = previous ? t - previous : 0; stepProbe.last = t;
  stepProbe.eligible=!!(moving&&!F.pumped&&!F.jobs.length);
  if(!stepProbe.eligible||!previousEligible||previous!==priorLoopT||!dt||dt>100)return;''')

def route_reuse(s):
    # Reuse the identical current Canvas path. No new Path2D, storage,
    # tessellation, paint parameters or strokes. Only the repeated commands
    # that recreate the exact same path within one call are removed.
    a=s.index('function strokePts(ctx, pts) {');b=s.index('// v298/v309:',a)
    orig=s[a:b];new=once(orig,'function strokePts(ctx, pts) {','function routePts(ctx, pts) {');new=once(new,'  ctx.stroke();\n}','}\nfunction strokePts(ctx,pts){routePts(ctx,pts);ctx.stroke();}')
    s=s[:a]+new+s[b:]
    a=s.index('function silkPts(ctx, fr, color, alpha, w) {');b=s.index('// v115: маршруты',a);old=s[a:b]
    new=once(old,'  ctx.globalAlpha = alpha; ctx.lineWidth = S.under + d;','  routePts(ctx,fr);\n  ctx.globalAlpha = alpha; ctx.lineWidth = S.under + d;')
    new=once(new,'  const P = TH.routeStyle[st], S = TH.silk;','  const P = TH.routeStyle[st], S = TH.silk;\n  routePts(ctx,fr);')
    assert new.count('strokePts(ctx, fr);')==10,new.count('strokePts(ctx, fr);')
    new=new.replace('strokePts(ctx, fr);','ctx.stroke();')
    return s[:a]+new+s[b:]

def river_cull(s):
    # Broad-phase rejection of clearly disjoint pin exclusion circles. Near
    # the boundary keep exactly original hypot comparison (same groups/clips).
    return once(s,"let g = groups.find(G0 => !G0.some(o => Math.hypot(o[0] - c[0], o[1] - c[1]) < o[2] + c[2]));", """let g = groups.find(G0 => !G0.some(o => {
        const dx=o[0]-c[0], dy=o[1]-c[1], r=o[2]+c[2];
        // Conservative bound; all normal visible circles are small CSS values.
        if(Number.isFinite(r)&& (Math.abs(dx)>r+1e-7 || Math.abs(dy)>r+1e-7))return false;
        return Math.hypot(dx,dy)<r;
      }));""")

# A bounded QA-only observer. App logic remains exact. Do not use for timing acceptance.
def trace(s):
    s=once(s,LOOP_ORIG,LOOP_NEW)
    s=once(s,CALL,'''const qaStep=window.__m14AdaptiveTrace;
      if(qaStep)qaStep.before(t,m14PrevLoopT,moving&&!onlyAuto,window._fields,stepProbe,globe,{intro:!!introRunning,sheet:!!sheet.animating||!!sheet.dragging,flight:!!anim,curvature:!!CURV.c,gesture:!!globe.interacting,auto:!!onlyAuto});
      stepProbe(t,moving&&!onlyAuto);
      if(qaStep)qaStep.after(window._fields,stepProbe);''')
    return s

VARIANTS={'control':None,'sample-clean':sample_clean,'route-reuse':route_reuse,'river-cull':river_cull,'trace':trace,'fast-trace':trace}
def build(src,dest,variant,with_flags=False):
    info=prepare(src,dest);p=dest/('js/globe.js' if variant=='river-cull' else 'js/app.js');old=p.read_text();f=VARIANTS[variant]
    if variant=='fast-trace':
        # Apply original M14b fast, without retaining its code in the active app.
        info['commonAndFastDerivative']=derive(dest,HERE.parents[1],'fast');old=p.read_text()
    elif with_flags:info['commonFlags']=derive(dest,HERE.parents[1],'control')
    if f:p.write_text(f(old))
    for rel in ('js/app.js','js/fields.js','js/globe.js'):subprocess.run(['node','--input-type=module','--check'],input=(dest/rel).read_bytes(),check=True)
    diffs=[rel for rel,v in MANIFEST.items() if hashlib.sha256((dest/rel).read_bytes()).hexdigest()!=v]
    expect=[] if variant=='control' else ['js/app.js','js/fields.js'] if variant=='fast-trace' else ['js/globe.js'] if variant=='river-cull' else ['js/app.js']
    assert set(diffs)==set(expect),diffs
    info.update(status='isolated-experiment-not-accepted',variant=variant,runtimeDiffs=diffs,sha256={r:hashlib.sha256((dest/r).read_bytes()).hexdigest() for r in diffs})
    return info
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',required=True,type=Path);p.add_argument('--destination',required=True,type=Path);p.add_argument('--variant',choices=VARIANTS,required=True);a=p.parse_args();print(json.dumps(build(a.source,a.destination,a.variant),indent=2))
