#!/usr/bin/env python3
"""Read-only evidence completeness audit. Physical iPhone and human approval
must be independently confirmed; this is never an acceptance verdict."""
import argparse,hashlib,json,math
from pathlib import Path
from phone_pair import SCENES
def number(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def native(s):
    geo=s.get('viewportGeometry') or []
    if len(geo)!=3 or not all(number(x) and x>0 for x in geo) or geo[2]!=3:return False
    w,h,dpr=geo;scale=min(3,dpr,3000/max(w,h))
    return s.get('buffer')==[math.floor(w*scale+.5),math.floor(h*scale+.5)] and s.get('step')==1 and s.get('ready') is True
def intervals(ts):
    if not isinstance(ts,list) or len(ts)<101 or not all(number(x) for x in ts) or any(b<=a for a,b in zip(ts,ts[1:])):return None
    d=sorted(b-a for a,b in zip(ts,ts[1:]));n=len(d)
    return {'fps':1000*n/(ts[-1]-ts[0]),'p95':d[math.ceil(.95*n)-1],'p99':d[math.ceil(.99*n)-1],'max':d[-1]}
def review(doc,fixture):
    g={};g['identity']=doc.get('evidenceSchema')==3 and doc.get('fixtureSession')==fixture['session'] and doc.get('build')==fixture['variant'] and doc.get('manifest')==fixture['manifestSHA256'] and doc.get('derivedChanges')==fixture['changedDerivedFiles']
    starts=doc.get('starts',[]);profiles=['cold/uncontrolled','warm-controlled','offline']
    g['threeProfiles']=len(starts)==3 and [s.get('label') for s in starts]==profiles
    g['foregroundNativeStarts']=len(starts)==3 and all(native(s.get('snapshot') or {}) and native(s.get('visible') or {}) and (s['visible'].get('hit')=='globe') and all(s['visible'].get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','hasFocus')) and s['visible'].get('visibility')=='visible' and not any(h.get('hidden') for h in s.get('visibilityHistory',[])) for s in starts)
    g['cacheProfiles']=len(starts)==3 and starts[0].get('initialOnline') is True and starts[0].get('initialControlled') is False and starts[1].get('initialOnline') is True and starts[1].get('initialControlled') is True and starts[2].get('initialOnline') is False and starts[2].get('initialControlled') is True
    visible=[(s.get('visible') or {}).get('t2') for s in starts]
    g['allThreeVisibleWithin2s']=len(visible)==3 and all(number(t) and t<=2000 for t in visible)
    g['iphoneUAClaim']=len(starts)==3 and all('iPhone' in (s.get('snapshot') or {}).get('ua','') for s in starts)
    sets=doc.get('motions',[]);motions=sets[0] if len(sets)==1 else []
    g['motionRaw']=len(motions)==2 and {m.get('name') for m in motions}=={'rotation','zoom'} and all(m.get('steps')==[1] and intervals(m.get('rawRAF')) and intervals(m.get('rawDrawRAF')) and not any(h.get('hidden') for h in m.get('visibilityHistory',[])) for m in motions)
    restores=doc.get('restores',[]);cycles=restores[0] if len(restores)==1 else []
    g['offlineThreeRestore']=len(cycles)==3 and [c.get('cycle') for c in cycles]==[1,2,3] and all(c.get('status')=='pass' and c.get('equal') is True and c.get('onlineDuringResult') is False and {'lost','restored'}.issubset(c.get('events',[])) and native(c.get('after') or {}) and number(c.get('old')) and number(c['after'].get('epoch')) and c['after']['epoch']>c['old'] and number(c.get('triggerMs')) and number(c.get('fullSubmitMs')) and 0<=c['fullSubmitMs']-c['triggerMs']<=2000 for c in cycles)
    shots=doc.get('textures',[])
    g['textureReadback']=bool(shots) and all((x.get('pixels') or {}).get('error')==0 and native(x.get('snapshot') or {}) for x in shots)
    manual=doc.get('manual',[])
    g['all21SceneObservations']={m.get('id') for m in manual if isinstance(m.get('note'),str) and m['note'].strip()}==set(SCENES)
    guides=doc.get('guides',[])
    g['guideObservations']=bool(guides) and any(x.get('rootVisible') is True and (x.get('guide') or {}).get('visible') is True and len(x.get('glints',[]))==8 and (x.get('guide') or {}).get('index')==1 for x in guides)
    g['noRecordedErrors']=not doc.get('errors')
    return {'checks':g,'visibleMs':visible,'motion':{m.get('name'):{'raf':intervals(m.get('rawRAF')),'draw':intervals(m.get('rawDrawRAF'))} for m in motions},'missingSceneIds':sorted(set(SCENES)-{m.get('id') for m in manual}),'mode':[(s.get('snapshot') or {}).get('standalone') for s in starts],'geometry':[(s.get('visible') or {}).get('viewportGeometry') for s in starts]}
def assess(f,a,b):
    out={'status':'phone-evidence-not-accepted','physicalDeviceConfirmed':False,'activationAuthorized':False,'publicationAuthorized':False}
    try:
        if f['status']!='phone-fixtures-built-not-tested' or len(f['builds'])!=2:raise ValueError('wrong fixture manifest')
        c,d=f['builds']
        if c['variant']!='control' or c['session']==d['session'] or c['origin']==d['origin']:raise ValueError('not an isolated pair')
        out['control']=review(a,c);out['candidate']=review(b,d)
        out['sameModesAndGeometry']=out['control']['mode']==out['candidate']['mode'] and out['control']['geometry']==out['candidate']['geometry']
        x,y=a.get('textures',[]),b.get('textures',[])
        out['textureSamplesEqual']=bool(x and y) and all(t.get('pixels')==x[0].get('pixels') for t in x+y)
        out['note']='Missing or false data are not waived. Independent optical candidates retain the original splash duration; 2s gate remains open. Actual device, GPU/memory, comparative cadence and human visual review remain manual release gates.'
    except (KeyError,AttributeError,TypeError,ValueError,IndexError,ArithmeticError) as e:out['error']='Missing or malformed evidence: '+repr(e)
    return out
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--fixtures',required=True,type=Path);p.add_argument('--control',required=True,type=Path);p.add_argument('--candidate',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    if a.out.exists():p.error('Refusing to overwrite result')
    data=[p.read_bytes() for p in (a.fixtures,a.control,a.candidate)]
    r=assess(*[json.loads(x) for x in data]);r['rawSHA256']=[hashlib.sha256(x).hexdigest() for x in data];a.out.write_text(json.dumps(r,indent=2)+'\n');print(r['status'])
