#!/usr/bin/env python3
"""Negative/control testing against actual historical M14b ZIP. No new native QA."""
import argparse,json,zipfile,hashlib
from pathlib import Path
from candidate_report import assess,prior
def run(path):
    rows=[]
    with zipfile.ZipFile(path) as z:
      for p in ('run-1','run-2'):
        names=z.namelist()
        def find(prefix):return next(n for n in names if n.startswith(p+'/'+prefix) and n.endswith('/report.json'))
        a=json.loads(z.read(find('M14b-control-')));b=json.loads(z.read(find('M14b-fast-')))
        recorded=json.loads(z.read(p+'/AB-VERDICT.json'));fresh=prior.assess(a,b)
        assert fresh['gates']==recorded['gates'] and fresh['status']==recorded['status']=='not-accepted'
        r=assess(a,b,'sky-safe')
        assert not r['exactIndependentIdentity'] and not r['activationAuthorized'] and not r['releaseAuthorized']
        assert r['originalM14bAssessment']['gates']==recorded['gates']
        rows.append({'historicalRun':p,'originalGatesUnchanged':True,'fastCannotMasqueradeAsOptical':True,'status':r['status'],'rounded60Hz':r['allMotionSamplesAt60HzRounded']})
    a=assess({},{} ,'sky-safe');assert a['status']=='diagnostic-not-accepted' and not a['releaseAuthorized']
    b=assess({},{} ,'fast');assert 'error' in b and not b['releaseAuthorized']
    return {'status':'historical-evidence-replay-negative-tests-only','runs':rows,'missingEvidenceBlocked':True,'fastVariantRejected':True}
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--archive',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    r=run(a.archive);a.out.write_text(json.dumps(r,indent=2)+'\n');print('2 historical gate replays + 2 negative cases')
