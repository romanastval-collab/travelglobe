#!/usr/bin/env python3
"""Read-only independent-variant diagnostic: original M14b gates retained.
Never converts optical diagnostics (or intentional night pixels) to approval."""
from pathlib import Path
import argparse,hashlib,importlib.util,json,statistics,math
from candidate_catalog import expected
from candidate_runner import repair
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('compare_prior',HERE.parent/'m14b'/'compare.py')
prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
names=set(expected())
def finite(v):return isinstance(v,(int,float)) and not isinstance(v,bool) and math.isfinite(v)
def identity(doc,name):
    if doc.get('environment',{}).get('build')!=name:return False
    if doc.get('integrity',{}).get('verifiedOriginalFiles')!=248:return False
    if any(row.get('build')!=name for row in doc.get('rows',[])):return False
    changed=doc['integrity'].get('changedDerivedFiles',[])
    if not isinstance(changed,list) or not all(isinstance(x,dict) and 'path' in x for x in changed):return False
    flags={'img/flags-svg/4x3/'+rel:digest for rel,digest in repair.FLAG_SHA.items()}
    wanted=set(flags)|({expected()[name]['path']} if name!='control' else set())
    if len(changed)!=len(wanted) or {x.get('path') for x in changed}!=wanted:return False
    for x in changed:
        if x['path'] in flags:
            if x.get('gitBlob')!=flags[x['path']]:return False
        else:
            e=expected()[name]
            if x.get('before')!=e['baseSHA256'] or x.get('after')!=e['candidateSHA256']:return False
    return True
def assess(a,b,name):
    r={'status':'diagnostic-not-accepted','candidate':name,'activationAuthorized':False,'releaseAuthorized':False}
    if name not in names:r['error']='Not an independent sealed variant';return r
    try:
        # Keep the original result, including the fast-only and pixel gates.
        old=prior.assess(a,b);r['originalM14bAssessment']=old
        r['exactIndependentIdentity']=identity(a,'control') and identity(b,name)
        rows=[a.get('rows',[]),b.get('rows',[])]
        versions=[{x.get('browserVersion') for x in rr} for rr in rows]
        r['sameBrowserVersion']=len(versions[0])==1 and versions[0]==versions[1] and None not in versions[0]
        r['allMotionSamplesAt60HzRounded']=all(len(rr)==3 and all(len(row.get('motion',[]))==2 and all(finite(m.get('renderedFPS')) and m['renderedFPS']>=59.5 and m.get('finalStep')==1 and m.get('steps') and all(x==1 for x in m['steps']) for m in row['motion']) for row in rr) for rr in rows)
        starts=[[x for row in rr for x in row.get('startup',[])] for rr in rows]
        def vis(x):return (x.get('handoffVisible') or {}).get('secondFrameOpportunityMs')
        def valid(x):
            z=x.get('handoffVisible') or {}
            return finite(vis(x)) and z.get('step')==1 and z.get('buffer')==[1179,2556] and z.get('hit')=='globe' and all(z.get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full'))
        r['allNineVisibleFullWithin2s']=len(starts[1])==9 and all(valid(x) and vis(x)<=2000 for x in starts[1])
        def med(v):return statistics.median(v) if len(v)==3 and all(finite(x) for x in v) else None
        r['visibleMedianByProfile']={l:[med([vis(x) if valid(x) else None for x in ss if x.get('label')==l]) for ss in starts] for l in ('cold','warm','offline')}
        r['visibleMedianNonRegression']=all(finite(x) and finite(y) and y<=x for x,y in r['visibleMedianByProfile'].values())
        r['fixedFieldPoseExplanation']='Intentional night lighting may change allowed pixels; exact original gate is reported, not waived. Independent day/Frost/deep-zoom, actual full scene and device review remain open.' if name=='night-packed-uniform' else 'Original exact field-pose gate is required and reported unchanged.'
        r['note']='No independent optical candidate changes the splash policy. The original fast-specific identity/handoff gates remain unchanged and separate. 59.5 FPS is an additional rounding-to-60 screen, not a relaxation of original strict cadence comparisons. All hardware and human release gates must still pass.'
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ArithmeticError) as e:
        r['error']='Missing or malformed evidence: '+repr(e)
    return r
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--control',required=True,type=Path);p.add_argument('--candidate',required=True,type=Path);p.add_argument('--variant',required=True,choices=sorted(names));p.add_argument('--out',required=True,type=Path);a=p.parse_args()
    if a.out.exists():p.error('Refusing to overwrite result')
    A=a.control.read_bytes();B=a.candidate.read_bytes();r=assess(json.loads(A),json.loads(B),a.variant)
    r['rawReportsSHA256']={'control':hashlib.sha256(A).hexdigest(),'candidate':hashlib.sha256(B).hexdigest()}
    a.out.write_text(json.dumps(r,indent=2)+'\n');print(r['status'])
