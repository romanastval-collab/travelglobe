"""Synthetic evidence and exact fixture derivation checks. Not hardware tests."""
import argparse,copy,json,subprocess,tempfile
from pathlib import Path
import phone_pair as p
import phone_review as r
def synthetic(f):
 fast=f['variant']=='paced-clean';geo=[393,852,3];buf=[1179,2556]
 shot={'viewportGeometry':geo,'buffer':buf,'step':1,'ready':True,'ua':'synthetic iPhone','standalone':False,'epoch':1,'gen':1,'supportsPacing':True,'fcp':80,'heap':10}
 vis={**shot,'t1':1683 if fast else 3583,'t2':1700 if fast else 3600,'hit':'globe','visibility':'visible','hasFocus':True,**{k:True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive')}}
 proof={'w':1179,'h':2556,'epoch':1,'gen':1,'at':550}
 marks=[{'name':k,'t':t,'detail':d} for k,t,d in [('w-fields',100,{}),('w-hl',200,{}),('w-m12k-base-submitted',110,{}),('w-m12k-full-submitted',500,{}),('w-m12-splash-clock',80,{'plannedEnd':3580}),('w-m12-handoff',1660 if fast else 3560,{'reliefFullyFaded':True,'lateBy':0}),('w-end',1670 if fast else 3570,{})]]
 if fast:marks += [{'name':k,'t':t,'detail':d} for k,t,d in [('w-m15-paced-start',100,{}),('w-m14b-native-submitted',550,proof),('w-m14b-fast-admit',560,{'native':proof}),('w-m14b-fast-complete',1650,{'native':proof})]]
 shot['marks']=marks
 # Exactly representable 16 ms intervals across both windows.
 ts=[16*i for i in range(1,101 if fast else 220)]
 px={'error':0,'base':[[0]*64]*3,'height':[[1]*64]*3}
 return {'evidenceSchema':3,'pacedPhoneSchema':1,'fixtureSession':f['session'],'build':f['variant'],'manifest':f['manifestSHA256'],'derivedChanges':f['changedDerivedFiles'],
 'starts':[{'label':l,'initialOnline':l!='offline','initialControlled':l!='cold/uncontrolled','visible':copy.deepcopy(vis),'snapshot':copy.deepcopy(shot),'rawRAF':ts[:],'alignedMemory':[{'targetMs':t,'valid':True,'step':1,'buffer':buf,'heap':10} for t in (4000,8000)]} for l in ('cold/uncontrolled','warm-controlled','offline')],
 'motions':[[{'name':n,'steps':[1],'rawRAF':[16*i for i in range(301)],'rawDrawRAF':[16*i for i in range(301)]} for n in ('rotation','zoom')]],
 'restores':[[{'cycle':i,'status':'pass','equal':True,'onlineDuringResult':False,'events':['lost','restored'],'after':dict(shot,epoch=i+1),'old':i,'triggerMs':10,'fullSubmitMs':1000} for i in (1,2,3)]],
 'textures':[{'snapshot':copy.deepcopy(shot),'pixels':copy.deepcopy(px)} for _ in range(3)],'poses':[[{'w':1179,'h':2556,'step':1,'nonzero':True,'error':0,'hash':'a'*64} for _ in range(3)]],'manual':[],'guides':[],'errors':[]}
def pre(f):
 return {'rawRAF':[16*i for i in range(121)],'origin':f['origin'],'secure':True,'online':True,'controlled':False,'visibility':'visible','focus':True,'ua':'synthetic iPhone','viewport':[393,852,3],'visibilityHistory':[],'postTaskSupported':True,'postTaskExecuted':True,'taskError':None}
def tests(source):
 passed=[]
 def check(name,v):
  assert v,name;passed.append(name)
 with tempfile.TemporaryDirectory() as td:
  f=p.pair(source,Path(td)/'pair','https://control.test','https://candidate.test')
  a,b=f['builds'];check('250 original+flag files plus one untimed preflight',len(a['files'])==len(b['files'])==251 and a['verifiedOriginalFiles']==b['verifiedOriginalFiles']==248)
  check('exact runtime identities',all(a['files'][x]==ab[0] and b['files'][x]==ab[1] for x,ab in p.pace.BEFORE_AFTER.items()))
  check('only candidate m14fast query','m14fast=1' not in a['url'] and 'm14fast=1' in b['url'])
  for addr in ['http://a.test','https://github.io','https://127.0.0.1','https://public.example.com','https://a.test/path','https://a.test?x=1']:
   try:p.old.origin(addr);raise AssertionError('accepted '+addr)
   except ValueError:passed.append('reject '+addr)
  try:p.pair(source,Path(td)/'same','https://A.test:443','https://a.test/');raise AssertionError('same origin')
  except ValueError:passed.append('reject same origin')
  A,B=synthetic(a),synthetic(b);pa,pb=pre(a),pre(b)
  result=r.assess(f,A,B,pa,pb)
  check('synthetic positive only non-native gates',all(v for k,v in result['checks'].items() if k!='NativeProcessMemoryIndependentEvidence'))
  check('never accept synthetic or missing native memory',result['status']=='phone-short-evidence-not-accepted' and result['activationAuthorized'] is False and not result['checks']['NativeProcessMemoryIndependentEvidence'])
  negatives=[
   ('unsupported scheduler','candidateSchedulerSupported',lambda b,p:p.update(postTaskSupported=False)),
   ('fallback','allThreeCandidateFullNativeWithin2s',lambda b,p:b['starts'][0]['snapshot']['marks'].append({'name':'w-m15-paced-fallback','t':200})),
   ('no pacing mark','allThreeCandidateFullNativeWithin2s',lambda b,p:b['starts'][1]['snapshot']['marks'].pop(-4)),
   ('late handoff','allThreeCandidateFullNativeWithin2s',lambda b,p:b['starts'][2]['visible'].update(t2=2001)),
   ('FCP regression','allStartupNoRegression',lambda b,p:b['starts'][0]['snapshot'].update(fcp=90)),
   ('memory absent','JSMemoryNoRegression',lambda b,p:b['starts'][1]['alignedMemory'][0].update(heap=None)),
   ('memory up','JSMemoryNoRegression',lambda b,p:b['starts'][2]['alignedMemory'][1].update(heap=11)),
   ('small buffer','bothArmsComplete',lambda b,p:b['starts'][0]['visible'].update(buffer=[786,1704])),
   ('30fps','motionNoRegression',lambda b,p:b['motions'][0][0].update(rawDrawRAF=[32*i for i in range(151)])),
   ('pixel mismatch','exactTextureSamples',lambda b,p:b['textures'][0]['pixels']['base'][0].__setitem__(0,1)),
   ('pose mismatch','exactFieldPoses',lambda b,p:b['poses'][0][0].update(hash='b'*64)),
   ('restore wrong DPR','bothArmsComplete',lambda b,p:b['restores'][0][0]['after'].update(buffer=[786,1704])),
   ('foreign origin','preflightCandidate',lambda b,p:p.update(origin='https://wrong.test'))]
  for name,key,fn in negatives:
   d,e=copy.deepcopy(B),copy.deepcopy(pb);fn(d,e);out=r.assess(f,A,d,pa,e);check('reject '+name,out.get('checks',{}).get(key) is False)
 return {'status':'software-only-not-accepted','tests':passed,'count':len(passed),'hardware':False,'activationAuthorized':False}
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('--source',type=Path,required=True);v=a.parse_args()
 print(json.dumps(tests(v.source.resolve()),indent=2))
