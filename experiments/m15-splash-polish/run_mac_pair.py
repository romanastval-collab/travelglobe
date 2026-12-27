#!/usr/bin/env python3
"""Reuse fail-closed M15 device handoff for a single splash-easing candidate.
Never activates, changes system settings, or waives the original fast gates."""
import argparse,importlib.util,json,sys
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
from splash_candidates import REPLACEMENTS,REL,transform,sha,MANIFEST
spec=importlib.util.spec_from_file_location('handoff_mac',HERE.parent/'m15-device-handoff'/'run_mac_pair.py')
mac=importlib.util.module_from_spec(spec);spec.loader.exec_module(mac)
def assess(a,b,variant):
    o={'status':'splash-diagnostic-not-accepted','activationAuthorized':False,'publicationAuthorized':False}
    try:
        # Keep the entire old strict assessment, including fast-only gates.
        o['originalAssessment']=mac.cr.prior.assess(a,b)
        c=json.loads((HERE/'CANDIDATES.json').read_text())
        e=next(x for x in c['variants'] if x['variant']==variant)
        changed=b['integrity']['changedDerivedFiles'];matches=[x for x in changed if x.get('path')==REL]
        # Verify the same exact flags as control, plus only the sealed CSS.
        stripped=dict(b,environment=dict(b['environment'],build='control'),rows=[dict(r,build='control') for r in b['rows']],integrity=dict(b['integrity'],changedDerivedFiles=[x for x in changed if x.get('path')!=REL]))
        o['identity']=mac.cr.identity(a,'control') and mac.cr.identity(stripped,'control') and b['environment']['build']==variant and all(r['build']==variant for r in b['rows']) and len(matches)==1 and matches[0]['before']==e['before'] and matches[0]['after']==e['after']
        o['native60']=all(len(d.get('rows',[]))==3 and all(mac.motion60(r) and len(r.get('startup',[]))==3 and all(mac.native_start(s) for s in r['startup']) for r in d['rows']) for d in (a,b))
        o['visualChronology']=[(d.get('scenes') or {}).get('splashSequence') for d in (a,b)]
        o['allNineVisibleWithin2s']=len(b.get('rows',[]))==3 and all(len(r.get('startup',[]))==3 and all(mac.native_start(s) and s['handoffVisible']['secondFrameOpportunityMs']<=2000 for s in r['startup']) for r in b['rows'])
        o['note']='CSS aesthetic changes cannot solve current 3.5s handoff; speed gate remains open. Human aesthetics and physical iPhone/PWA required. No gate waived.'
    except (TypeError,KeyError,ValueError,StopIteration,AttributeError) as ex:o['error']=repr(ex)
    return o
def run_pair(kit,out,variant,chrome=mac.CHROME):
    mac.HERE=HERE;mac.FNS=REPLACEMENTS;mac.cr.assess=assess
    return mac.run_pair(kit,out,variant,chrome)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--kit',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--variant',required=True,choices=sorted(REPLACEMENTS));p.add_argument('--chrome',default=mac.CHROME);a=p.parse_args()
    r=run_pair(a.kit.resolve(),a.output.resolve(),a.variant,a.chrome);print(r['status']);raise SystemExit(0 if r['status']=='diagnostic-complete-not-accepted' else 2)
