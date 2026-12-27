#!/usr/bin/env python3
"""Strict portable pacing evidence intake. Never accepts a release or infers native memory."""
import argparse,hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-paced-iphone'))
import phone_review as legacy
from build_mobile import REV
def portable_preflight(p):
 b=p.get('backend')
 return (p.get('portablePreflightSchema')==1 and b in ('scheduler','message-channel') and p.get('backendExecuted') is True and p.get('abortProof') is True and not p.get('taskError') and p.get('previous') is False and p.get('registrations')==[] and p.get('cacheNames')==[] and not p.get('storageError') and
  ((b=='scheduler' and p.get('postTaskSupported') is True and p.get('postTaskExecuted') is True) or (b=='message-channel' and p.get('postTaskSupported') is False and p.get('postTaskExecuted') is False)))
def assess(fixtures,a,b):
 pre_a,pre_b=a.get('preflight',{}),b.get('preflight',{})
 r=legacy.assess(fixtures,a,b,pre_a,pre_b)
 if 'checks' not in r:return r
 g=r['checks']
 # The old scheduler-specific gate is replaced, never silently passed.
 g.pop('candidateSchedulerSupported',None)
 f=fixtures['builds'][1];field=f.get('portableDelta') or {}
 g['portableFixtureIdentity']=fixtures.get('portableRevision')==REV and fixtures.get('hostedIsolation')=='root-preflight /app/index.html' and all(v.get('portableRevision')==REV and v.get('portableSchema')==1 for v in (a,b)) and field.get('before')==legacy.pair.pace.BEFORE_AFTER['js/fields.js'][1] and field.get('after')==f.get('files',{}).get('js/fields.js') and field.get('after')=='41921b5ee1151077850d53a5b6c30f2fc3be6dbce146ffe29f41610b7c803161' and 'm15portable=1' in f.get('url','') and 'm15portable=1' not in fixtures['builds'][0].get('url','')
 g['portableBackendPreflight']=portable_preflight(pre_a) and portable_preflight(pre_b) and pre_a.get('backend')==pre_b.get('backend')
 starts=b.get('starts',[])
 g['actualCandidateBackendAllThree']=len(starts)==3 and all((s.get('snapshot') or {}).get('pacingBackend')==pre_b.get('backend') and (legacy.mark(s,'w-m15-paced-start') or {}).get('detail',{}).get('backend')==pre_b.get('backend') and not legacy.mark(s,'w-m15-paced-fallback') for s in starts)
 g['allThreeCandidateFullNativeWithin2s']=g['allThreeCandidateFullNativeWithin2s'] and g['actualCandidateBackendAllThree'] and g['portableBackendPreflight']
 r['status']='portable-phone-short-evidence-not-accepted';r['physicalDeviceConfirmed']=False;r['activationAuthorized']=False;r['publicationAuthorized']=False
 return r
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--fixtures',type=Path,required=True);p.add_argument('--control',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
 data=[x.read_bytes() for x in (a.fixtures,a.control,a.candidate)];r=assess(*map(json.loads,data));r['rawSHA256']=[hashlib.sha256(x).hexdigest() for x in data]
 with a.out.open('x') as f:json.dump(r,f,indent=2)
 print(json.dumps(r.get('checks',r.get('error')),indent=2));print(r['status'])
