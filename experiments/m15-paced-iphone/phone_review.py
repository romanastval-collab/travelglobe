#!/usr/bin/env python3
"""Strict short-screen evidence review, never certifies real hardware or activation."""
import argparse,hashlib,importlib.util,json,math,sys
from pathlib import Path
import phone_pair as pair
def load_old():
 # Reuse the old intake's native/cardinality/restore math without modifying it.
 spec=importlib.util.spec_from_file_location('old_device_intake',pair.PARENT/'m15-device-handoff/phone_intake.py')
 old=importlib.util.module_from_spec(spec)
 sys.modules['phone_pair'].SCENES=pair.old.SCENES
 spec.loader.exec_module(old);return old
old=load_old()
def num(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def le(a,b):return num(a) and num(b) and a<=b
def mark(s,name):
 return next((m for m in (s.get('snapshot') or {}).get('marks',[]) if m.get('name')==name),None)
def timing(s,k):
 m=mark(s,k);return m.get('t') if m else None
def preflight(x,fixture):
 d=old.intervals(x.get('rawRAF'))
 return bool(d and d['fps']>=59.5 and x.get('origin')==fixture['origin'] and x.get('secure') is True and x.get('online') is True and x.get('controlled') is False and x.get('visibility')=='visible' and x.get('focus') is True and 'iPhone' in x.get('ua','') and not any(h.get('hidden') for h in x.get('visibilityHistory',[])) and len(x.get('viewport',[]))==3 and x['viewport'][2]==3)
def fast(s):
 p,a,z=[mark(s,n) for n in ('w-m14b-native-submitted','w-m14b-fast-admit','w-m14b-fast-complete')]
 v=s.get('visible') or {};ss=s.get('snapshot') or {}
 h=mark(s,'w-m12-handoff');c=mark(s,'w-m12-splash-clock')
 if not (p and a and z and h and c and not mark(s,'w-m14b-fallback') and not mark(s,'w-m15-paced-fallback') and mark(s,'w-m15-paced-start') and ss.get('supportsPacing') is True):return False
 proof=p.get('detail') or {}
 return (proof==a.get('detail',{}).get('native')==z.get('detail',{}).get('native') and [proof.get('w'),proof.get('h')]==v.get('buffer') and proof.get('epoch')==v.get('epoch')==ss.get('epoch') and proof.get('gen')==v.get('gen')==ss.get('gen') and
  le(timing(s,'w-fields'),1500) and le(timing(s,'w-hl'),2000) and le(timing(s,'w-m12k-full-submitted'),2000) and le(timing(s,'w-m12k-full-submitted'),c.get('detail',{}).get('plannedEnd')) and
  le(timing(s,'w-m12k-full-submitted'),p.get('t')) and le(p.get('t'),a.get('t')) and le(a.get('t'),z.get('t')) and le(z.get('t'),timing(s,'w-end')) and le(timing(s,'w-end'),v.get('t2')) and le(v.get('t2'),2000) and
  le(timing(s,'w-m12k-full-submitted'),h.get('t')) and h.get('detail',{}).get('reliefFullyFaded') is True and le(h.get('detail',{}).get('lateBy'),50))
def stats(s):
 # Derive rather than trust summary. Shorter splash window stays shorter;
 # no retiming or padding of samples to pass cadence.
 f=(s.get('snapshot') or {}).get('fcp');e=timing(s,'w-end')
 if not num(f) or not num(e):return None
 frames=s.get('rawRAF',[])
 if not isinstance(frames,list) or not all(num(t) for t in frames) or any(a>=b for a,b in zip(frames,frames[1:])):return None
 ts=[t for t in frames if f<=t<=e]
 if len(ts)<2:return None
 d=sorted(b-a for a,b in zip(ts,ts[1:]));n=len(d)
 return {'n':n,'p95':d[math.ceil(n*.95)-1],'p99':d[math.ceil(n*.99)-1],'max':d[-1]}
def metrics(s):
 return {**{k:timing(s,m) for k,m in [('baseMs','w-fields'),('reliefMs','w-hl'),('baseSubmitMs','w-m12k-base-submitted'),('fullSubmitMs','w-m12k-full-submitted')]},'fcp':(s.get('snapshot') or {}).get('fcp'),'visibleMs':(s.get('visible') or {}).get('t2'),'splash':stats(s)}
def pose_ok(doc,buffer):
 p=doc.get('poses',[])
 return len(p)==1 and len(p[0])==3 and all([v.get('w'),v.get('h')]==buffer and v.get('step')==1 and v.get('nonzero') is True and v.get('error')==0 and isinstance(v.get('hash'),str) and len(v['hash'])==64 for v in p[0])
def pixel_ok(doc):
 rows=doc.get('textures',[])
 return len(rows)==3 and all(old.native(r.get('snapshot') or {}) and (r.get('pixels') or {}).get('error')==0 and all(len(r['pixels'].get(k,[]))==3 and all(len(x)==64 for x in r['pixels'][k]) for k in ('base','height')) for r in rows)
def assess(fixtures,control,candidate,pre_a,pre_b):
 out={'status':'phone-short-evidence-not-accepted','physicalDeviceConfirmed':False,'activationAuthorized':False,'publicationAuthorized':False}
 try:
  a,b=fixtures['builds']
  if fixtures.get('candidateCheckpoint')!='77b3a12527d39b8148f23323241ac6134abe7f79' or fixtures.get('candidatePatchSHA256')!=pair.pace.PATCH or a['variant']!='control' or b['variant']!='paced-clean' or a['origin']==b['origin'] or a['session']==b['session']:raise ValueError('foreign fixtures')
  A,B=[doc.get('starts',[]) for doc in (control,candidate)]
  if len(A)!=3 or len(B)!=3:raise ValueError('exact three starts per arm required')
  x,y=[old.review(doc,fix) for doc,fix in ((control,a),(candidate,b))]
  mandatory=('identity','threeProfiles','foregroundNativeStarts','cacheProfiles','iphoneUAClaim','motionRaw','offlineThreeRestore','textureReadback','noRecordedErrors')
  g={'fixtureIdentity':all(f.get('verifiedOriginalFiles')==248 for f in (a,b)),'preflightControl':preflight(pre_a,a),'preflightCandidate':preflight(pre_b,b),
   'candidateSchedulerSupported':pre_b.get('postTaskSupported') is True and pre_b.get('postTaskExecuted') is True and not pre_b.get('taskError'),
   'identicalSafariAndDPRGeometry':pre_a.get('ua')==pre_b.get('ua') and pre_a.get('viewport')==pre_b.get('viewport') and x['mode']==y['mode']==[False]*3 and x['geometry']==y['geometry'],
   'bothArmsComplete':all(v['checks'].get(k) is True for v in (x,y) for k in mandatory) and control.get('pacedPhoneSchema')==candidate.get('pacedPhoneSchema')==1,
   'allThreeCandidateFullNativeWithin2s':all(fast(s) for s in B),'allThreeTextureSamplesAndPoseEvidence':pixel_ok(control) and pixel_ok(candidate)}
  m,n=[list(map(metrics,q)) for q in (A,B)]
  keys=('baseMs','reliefMs','baseSubmitMs','fullSubmitMs','fcp')
  g['allStartupNoRegression']=all(le(v[k],u[k]) for u,v in zip(m,n) for k in keys)
  g['splashP95P99NoRegression']=all(u['splash'] and v['splash'] and all(le(v['splash'][k],u['splash'][k]) for k in ('p95','p99')) for u,v in zip(m,n))
  aa,bb=x['motion'],y['motion']
  g['motionNoRegression']=all(aa.get(name,{}).get('draw') and bb.get(name,{}).get('draw') and le(59.5,aa[name]['draw']['fps']) and le(aa[name]['draw']['fps'],bb[name]['draw']['fps']) and all(le(bb[name]['draw'][k],aa[name]['draw'][k]) for k in ('p95','p99')) for name in ('rotation','zoom'))
  g['exactTextureSamples']=g['allThreeTextureSamplesAndPoseEvidence'] and all(r['pixels']==control['textures'][0]['pixels'] for d in (control,candidate) for r in d['textures'])
  buffer=A[0]['visible']['buffer']
  g['exactFieldPoses']=pose_ok(control,buffer) and pose_ok(candidate,buffer) and control['poses']==candidate['poses']
  def aligned(s,t):
   z=[k for k in s.get('alignedMemory',[]) if k.get('targetMs')==t and k.get('valid') is True and k.get('step')==1 and k.get('buffer')==s['visible']['buffer']]
   return z[0].get('heap') if len(z)==1 else None
  g['JSMemoryNoRegression']=all(le((v.get('snapshot') or {}).get('heap'),(u.get('snapshot') or {}).get('heap')) and all(le(aligned(v,t),aligned(u,t)) for t in (4000,8000)) for u,v in zip(A,B))
  # iOS native process footprint / GPU memory is not Safari's JS heap.
  # No fake zero value and no acceptance without separately verified native evidence.
  g['NativeProcessMemoryIndependentEvidence']=False
  g={k:bool(v) for k,v in g.items()}
  out.update(checks=g,rawStartup={'control':m,'paced-clean':n},motion={'control':aa,'paced-clean':bb},controlDetails=x,candidateDetails=y,
   next='Physical device identity, native memory/footprint, screen observations and full QA remain external gates; missing evidence is not a pass. No release.')
 except (KeyError,IndexError,ValueError,TypeError,AttributeError,ArithmeticError) as e:out['error']=str(e)
 return out
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--control',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--control-preflight',type=Path,required=True);p.add_argument('--candidate-preflight',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
 raw=[x.read_bytes() for x in (a.fixtures,a.control,a.candidate,a.control_preflight,a.candidate_preflight)]
 r=assess(*map(json.loads,raw));r['rawSHA256']=[hashlib.sha256(x).hexdigest() for x in raw]
 with a.out.open('x') as f:json.dump(r,f,indent=2)
 print(json.dumps(r.get('checks',r.get('error')),indent=2));print(r['status'])
