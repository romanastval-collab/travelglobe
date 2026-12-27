#!/usr/bin/env python3
"""Supplementary strict scene-image quality proof; original gates unchanged."""
import argparse,json,unittest
from pathlib import Path
REQUIRED={'01-black-overview','02-comet-1','02-comet-2','02-comet-3','03-rotation','04-zoom','05-skin-b','05-skin-g','06-route-silk','06-route-thread','06-route-glow','06-route-dash','07-pin-circle','07-pin-drop','07-pin-flag','07-pin-pin','08-fill-25','08-fill-60','08-fill-100','09-tab-years','09-tab-plans','09-tab-countries','10-country','11-return-overview','12-landscape','12-portrait','12-skip','13-reduced','14-primary-texture-unavailable'}
def quality(doc):
    seen=set();rows=[]
    for c in doc.get('captures',[]):
        name=Path(c.get('file') or c.get('requested') or 'missing').stem
        if name in seen:raise ValueError('Duplicate capture: '+name)
        seen.add(name);reasons=[]
        fault=name=='14-primary-texture-unavailable'
        if not c.get('file') or not c.get('sha256'):reasons.append('missing-image')
        if not fault:
            expect=[2556,1179] if name=='12-landscape' else [1179,2556]
            if c.get('imageDimensions')!=expect:reasons.append('image-dimensions')
            for k in ('state','stateAfter'):
                s=c.get(k)
                if not s:reasons.append(k+':missing');continue
                if s.get('step')!=1:reasons.append(k+':step')
                if s.get('buffer')!=expect:reasons.append(k+':field-buffer')
                if s.get('drawingBuffer')!=expect:reasons.append(k+':GL-buffer')
                if s.get('dpr')!=3:reasons.append(k+':DPR')
                if not s.get('ready') or s.get('intro') or s.get('surfaceActive') is not True or not isinstance(s.get('reliefAge'),(int,float)) or s['reliefAge']<400:reasons.append(k+':relief-or-intro')
                if s.get('visibility')!='visible' or s.get('focus') is not True:reasons.append(k+':hidden-or-unfocused')
            a,b=c.get('state',{}),c.get('stateAfter',{})
            if a.get('epoch') is None or a.get('gen') is None or a.get('epoch')!=b.get('epoch') or a.get('gen')!=b.get('gen'):reasons.append('changed-or-missing-render-epoch')
        else:
            if not all(c.get(k,{}).get('globeHit')=='globe' and not c.get(k,{}).get('intro') for k in ('state','stateAfter')):reasons.append('fault-interaction-unproven')
        rows.append({'scene':name,'status':'not-proven' if reasons else 'interactive-fault-only' if fault else 'full-resolution-evidence','reasons':reasons})
    missing=sorted(REQUIRED-seen);unexpected=sorted(seen-REQUIRED)
    failures=[r for r in rows if r['status']=='not-proven'];checks=doc.get('checks',[])
    original=len(checks)==14 and all(c.get('status')=='pass' for c in checks) and not doc.get('errors')
    return {'status':'scene-evidence-complete-not-release-acceptance' if not missing and not unexpected and not failures and original else 'scene-evidence-not-qualified','originalSceneChecksPass':bool(original),'missing':missing,'unexpected':unexpected,'rows':rows,'note':'No retry until good frame, no forced DPR, no adaptation changes; fault image excluded from normal quality proof. Screenshot pixels may correspond to an intermediate compositor frame; before/after state brackets are evidence, not proof of actual presentation.'}
class Test(unittest.TestCase):
    def test_quality(self):
        records=[]
        for name in sorted(REQUIRED):
            dims=[2556,1179] if name=='12-landscape' else [1179,2556];state={'step':1,'ready':True,'intro':False,'surfaceActive':True,'reliefAge':700,'buffer':dims,'drawingBuffer':dims,'dpr':3,'visibility':'visible','focus':True,'epoch':1,'gen':2,'globeHit':'globe'}
            records.append({'file':f'scenes/{name}.png','sha256':'fixture','state':state.copy(),'stateAfter':state.copy(),'imageDimensions':dims})
        doc={'captures':records,'checks':[{'status':'pass'}]*14,'errors':[]}
        self.assertEqual(quality(doc)['status'],'scene-evidence-complete-not-release-acceptance')
        records[0]['state']['step']=.5;self.assertEqual(quality(doc)['status'],'scene-evidence-not-qualified');records[0]['state']['step']=1
        records[0]['stateAfter']['gen']=3;self.assertEqual(quality(doc)['status'],'scene-evidence-not-qualified');records[0]['stateAfter']['gen']=2
        del records[0]['stateAfter'];self.assertEqual(quality(doc)['status'],'scene-evidence-not-qualified')
        records.pop();self.assertTrue(quality(doc)['missing'])
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('scenes',type=Path,nargs='?');p.add_argument('--test',action='store_true');a=p.parse_args()
    if a.test:unittest.main(argv=['quality_gate.py'])
    elif a.scenes:print(json.dumps(quality(json.loads(a.scenes.read_text())),indent=2))
    else:p.error('scenes.json or --test required')
