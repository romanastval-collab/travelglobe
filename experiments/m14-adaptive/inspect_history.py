#!/usr/bin/env python3
"""Read archived state; never infer missing rAF timestamps or causality."""
import argparse,collections,hashlib,json,zipfile
from pathlib import Path

def simplify(s):
    return {k:s.get(k) for k in ('step','buffer','frame','pose','moving','animating','ready','tab','selected')}
def audit(archive):
    runs={};counts=collections.Counter();post=0;pre=0
    with zipfile.ZipFile(archive) as z:
        for n in z.namelist():
            if not n.endswith('/scenes.json'):continue
            doc=json.loads(z.read(n));assert len(doc['checks'])==14
            key=n.split('/')[0]+'/'+('control' if '/M14b-control-' in n else 'fast');assert key not in runs
            caps=[];changes=[];old=1;seen=set();after=False
            for c in doc['captures']:
                name=Path(c['file']).stem;assert name not in seen;seen.add(name)
                data=z.read(n.rsplit('/',1)[0]+'/'+c['file']);assert hashlib.sha256(data).hexdigest()==c['sha256']
                s=simplify(c['state']);s['scene']=name
                if name=='12-landscape':after=True
                s['afterReload']=after;s['intentionalFault']='primary-texture-unavailable' in name
                if s['step']!=old:changes.append({'firstObservedScene':name,'priorCapturedStep':old,'capturedStep':s['step'],'frame':s['frame']});old=s['step']
                if not s['intentionalFault']:
                    counts['normal']+=1
                    if s['step']!=1:
                        counts['degraded']+=1
                        if after:post+=1
                        else:pre+=1
                caps.append(s)
            e=next(c['evidence'] for c in doc['checks'] if c['name']=='country-flight-and-return')
            intermediate={k:simplify(e[k]) for k in ('country','return','directReturn','earlyButtonReturn')}
            assert intermediate['directReturn']['step']==.5 and intermediate['earlyButtonReturn']['step']==.5
            assert all(c['step']==.5 for c in caps if c['afterReload'])
            runs[key]={'captureCount':len(caps),'normalBelowNative':sum(c['step']!=1 and not c['intentionalFault'] for c in caps),'firstObservedChanges':changes,'countryTransitionBeforeFirstReload':intermediate,'captures':caps,'sceneChecksPass':sum(c['status']=='pass' for c in doc['checks'])}
    assert len(runs)==4 and counts['normal']==112 and counts['degraded']==28 and post==16 and pre==12
    return {'status':'historical-evidence-no-new-hardware','normal':counts['normal'],'degraded':counts['degraded'],'degradedBeforeReload':pre,'degradedAfterReload':post,'runs':runs,'sourceMechanism':'GSTEP 1→0.83→0.67→0.5; 60 eligible render intervals mean >20 ms; setStep saves world-gstep in sessionStorage; no upward path. DirectReturn and earlyButtonReturn already .5 before reload in all four. New navigation during same tab reads stored step. This is code + chronological state, not observed storage reads.','unknown':'Archive omitted per-callback, per-render and per-decision timings; no proof for initial slowdown, GPU vs JS vs browser 30Hz vs contaminated sampling. Previous 30Hz trace not assumed to apply to every scene.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('archive',type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();r=audit(a.archive);assert not a.out.exists();a.out.write_text(json.dumps(r,indent=2));print(json.dumps({k:v for k,v in r.items() if k!='runs'},indent=2))
