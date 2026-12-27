import sys,json,copy
from pathlib import Path
from review import assess
from test_phone import synthetic,pre
f=json.loads(Path(sys.argv[1]).read_text());a,b=[synthetic(x) for x in f['builds']]
for d,x in [(a,f['builds'][0]),(b,f['builds'][1])]:
 d.update(portableRevision=f['portableRevision'],portableSchema=1)
 d['preflight']=pre(x)|{'postTaskSupported':False,'postTaskExecuted':False,'backend':'message-channel','backendExecuted':True,'abortProof':True,'portablePreflightSchema':1,'registrations':[],'cacheNames':[],'previous':False,'storageError':None}
for s in b['starts']:
 s['snapshot']['pacingBackend']='message-channel'
 next(m for m in s['snapshot']['marks'] if m['name']=='w-m15-paced-start')['detail']={'backend':'message-channel'}
out=assess(f,a,b)
assert all(v for k,v in out['checks'].items() if k!='NativeProcessMemoryIndependentEvidence'),out.get('checks')
assert out['activationAuthorized'] is False and out['checks']['NativeProcessMemoryIndependentEvidence'] is False
tests=['synthetic portable path preserves original non-native gates','native process memory remains open']
for name,key,mut in [
 ('unexecuted backend','portableBackendPreflight',lambda v:v['preflight'].update(backendExecuted=False)),
 ('abort missing','portableBackendPreflight',lambda v:v['preflight'].update(abortProof=False)),
 ('existing worker','portableBackendPreflight',lambda v:v['preflight'].update(registrations=[{'scope':'/app/'}])),
 ('fake scheduler flag','portableBackendPreflight',lambda v:v['preflight'].update(postTaskSupported=True)),
 ('different actual backend','actualCandidateBackendAllThree',lambda v:v['starts'][0]['snapshot'].update(pacingBackend='scheduler')),
 ('no backend mark','actualCandidateBackendAllThree',lambda v:next(m for m in v['starts'][0]['snapshot']['marks'] if m['name']=='w-m15-paced-start').update(detail={})),
 ('fallback','actualCandidateBackendAllThree',lambda v:v['starts'][2]['snapshot']['marks'].append({'name':'w-m15-paced-fallback','t':100})),
 ('M12k disguised as candidate','portableFixtureIdentity',lambda v:v.update(portableRevision='wrong')),
 ('late handoff','allThreeCandidateFullNativeWithin2s',lambda v:v['starts'][0]['visible'].update(t2=2001)),
 ('small buffer','bothArmsComplete',lambda v:v['starts'][0]['visible'].update(buffer=[786,1704])),
 ('FPS regression','motionNoRegression',lambda v:v['motions'][0][0].update(rawDrawRAF=[32*i for i in range(151)])),
 ('missing JS heap','JSMemoryNoRegression',lambda v:v['starts'][0]['snapshot'].update(heap=None)),
 ('texture mismatch','exactTextureSamples',lambda v:v['textures'][0]['pixels']['base'][0].__setitem__(0,1)),
 ('restore wrong DPR','bothArmsComplete',lambda v:v['restores'][0][0]['after'].update(buffer=[786,1704]))]:
 c=copy.deepcopy(b);mut(c);r=assess(f,a,c);assert r['checks'][key] is False,(name,r['checks']);tests.append('reject '+name)
print(json.dumps({'count':len(tests),'tests':tests,'hardware':False},indent=2))
