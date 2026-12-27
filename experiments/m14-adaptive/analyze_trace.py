#!/usr/bin/env python3
"""Reconstruct actual original decision windows; classify evidence, not cause."""
import argparse,bisect,collections,json,math,statistics
from pathlib import Path

def analyze(doc):
    nav={};unavailable=[]
    for c in doc.get('adaptiveTrace',[]):
        if 'error'in c:unavailable.append(c);continue
        o=c['origin'];d=nav.setdefault(o,{'initialStored':c['initialStored'],'raf':[],'rows':[],'dropped':0,'rafDropped':0,'brackets':[]})
        d['raf']+=c['raf'];d['rows']+=c['rows'];d['dropped']+=c['dropped'];d['rafDropped']+=c['rafDropped'];d['brackets'].append({k:c[k] for k in ('label','t','storedNow','focus','visibility')})
    out=[]
    for origin,d in nav.items():
        raf=sorted(set(d['raf']));rows=sorted(d['rows'],key=lambda x:x['t']);last=None;window=[];decisions=[];consistency=[];discarded=collections.Counter();
        if len(set(r['t'] for r in rows))!=len(rows):consistency.append('duplicate render timestamps')
        for r in rows:
            dt=r['t']-r['previousRender'] if r['previousRender'] else 0
            # Original source excludes non-moving, missing/long dt, upload/queue,
            # done, not ready or terminal step. Match actual counter to this.
            expected=not r['doneBefore'] and r['ready'] and r['step'] in (1,.83,.67) and r['moving'] and 0<dt<=100 and not r['pumped'] and r['jobs']==0
            counted=r['nAfter']==r['nBefore']+1 or (r['nBefore']==59 and r['nAfter']==0 and expected)
            if expected!=counted:consistency.append({'t':r['t'],'expectedCounted':expected,'actualCounted':counted})
            if not counted:
                if dt>100 and r['moving']:discarded['movingGapOver100ms']+=1
                if r['pumped'] or r['jobs']:discarded['textureWork']+=1
                last=r;continue
            ticks=bisect.bisect_right(raf,r['t'])-bisect.bisect_right(raf,r['previousRender'])
            adjacent=r['previousRender']==r['previousLoop']
            previousKnown=bool(last and last['t']==r['previousRender'])
            priorClean=bool(previousKnown and last['moving'] and last['ready'] and not last['pumped'] and last['jobs']==0)
            window.append({'t':r['t'],'intervalMs':dt,'loopAdjacent':adjacent,'previousKnown':previousKnown,'previousClean':priorClean,'observerCallbacks':ticks,'hidden':r['hidden'],'phase':r['phase'],'renderMs':r['renderMs']})
            if r['nBefore']==59 and r['nAfter']==0:
                exact=len(window)==60 and r['avg'] is not None and abs(statistics.mean(v['intervalMs'] for v in window)-r['avg'])<1e-6
                c=collections.Counter()
                for v in window:
                    if not v['loopAdjacent']:c['notAdjacentLoop']+=1
                    if not v['previousKnown']:c['previousUnknown']+=1
                    elif not v['previousClean']:c['previousIneligible']+=1
                    if v['observerCallbacks']>1:c['multipleObserverCallbacksBetweenRenders']+=1
                    elif v['observerCallbacks']==1 and v['intervalMs']>20:c['singleObserverCallbackDelayed']+=1
                    elif v['observerCallbacks']==0:c['observerMissing']+=1
                    if v['hidden']:c['hidden']+=1
                decisions.append({'t':r['t'],'stepBefore':r['step'],'stepAfter':r['stepAfter'],'recordedAvgMs':r['avg'],'reconstructedWindow':exact,'counts':dict(c),'storedAfter':r.get('storedAfter'),'samples':window});window=[]
            last=r
        out.append({'origin':origin,'initialStored':d['initialStored'],'brackets':d['brackets'],'renderSamples':len(rows),'observerCallbacks':len(raf),'dropped':d['dropped'],'rafDropped':d['rafDropped'],'decisions':decisions,'partialCountedWindow':len(window),'consistencyErrors':consistency,'discarded':dict(discarded),'decisionCount':len(decisions),'completeDecisionEvidence':bool(decisions) and not consistency and not d['dropped'] and not d['rafDropped'] and all(x['reconstructedWindow'] for x in decisions)})
    return {'status':'diagnostic-only-no-causal-verdict','unavailable':unavailable,'navigations':out,'limitation':'A delayed observer callback is not proof of GPU or external refresh restriction; multiple callbacks between renders may be legitimate sparse drawing or a real rendering defect. Instrumentation and screenshots perturb scheduling. No step forced, no criterion waived. Missing records/decisions or a partial window do not establish native quality.'}
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('scenes',type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();assert not a.out.exists();a.out.write_text(json.dumps(analyze(json.loads(a.scenes.read_text())),indent=2))
