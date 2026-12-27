#!/usr/bin/env python3
"""One independent A/B, no fast variant; fail closed before full control or B.
New local output only, no installations, Main writes or system settings."""
import argparse,contextlib,hashlib,json,math,platform,subprocess,sys,time
from pathlib import Path
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'m15-preparation'))
import candidate_report as cr
from candidate_catalog import FNS
DIAG=HERE.parent/'m14b-diagnostic'/'run.py'
DIAG_PIN='ef43ebb1633914921d9587e563b4163216112ae1674501ec77d8b5123b65c423'
CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
LABELS=['cold','warm','offline']
def finite(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def motion60(row):
    m=row.get('motion',[])
    return len(m)==2 and {x.get('name') for x in m}=={'rotation','zoom'} and all(
      finite(x.get('renderedFPS')) and 59.5<=x['renderedFPS']<=62 and x.get('finalStep')==1 and
      bool(x.get('steps')) and all(s==1 for s in x['steps']) and (x.get('drawIntervalStats') or {}).get('n',0)>=100 for x in m)
def native_start(s):
    v=s.get('handoffVisible') or {}
    return s.get('buffer')==[1179,2556] and s.get('size')==[393,852,3] and s.get('step')==1 and s.get('ready') is True and s.get('full') is True and 'angle metal renderer: apple m4' in (s.get('renderer') or '').lower() and v.get('buffer')==[1179,2556] and v.get('step')==1 and v.get('hit')=='globe' and all(v.get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full')) and finite(v.get('secondFrameOpportunityMs'))
def preflight(doc):
    e=doc.get('environment',{});rows=doc.get('rows',[])
    checks={'identity':cr.identity(doc,'control'),'complete':doc.get('status')=='complete' and len(rows)==1,
      'actualMac':e.get('os')=='Darwin' and e.get('machine')=='arm64' and e.get('native_requested') is True and not e.get('headless') and e.get('dpr')==3,
      'pinnedDiagnostic':e.get('diagnosticOnly') is True and e.get('sourceRunnerSHA256')==DIAG_PIN}
    if len(rows)==1:
      r=rows[0];blank=r.get('blankPreflight') or {};ts=blank.get('ts') or []
      realfps=1000*(len(ts)-1)/(ts[-1]-ts[0]) if len(ts)>=121 and all(finite(t) for t in ts) and all(b>a for a,b in zip(ts,ts[1:])) else 0
      checks['blank60']=blank.get('valid') is True and blank.get('focus') is True and blank.get('visibility')=='visible' and 59.5<=realfps<=62
      starts=r.get('startup',[])
      checks['fullNativeFocusedStarts']=[x.get('label') for x in starts]==LABELS and all(native_start(x) and x.get('hasFocus') is True and x.get('visibility')=='visible' and x.get('worldGstep') in (None,'','1') for x in starts)
      checks['cache']=len(starts)==3 and all(x.get('controlled') is True and not x.get('serverCritical') for x in starts[1:])
      checks['motion60']=motion60(r)
      checks['clean']=r.get('status')=='complete' and bool(r.get('browserVersion')) and not r.get('errors') and not r.get('cleanupError')
      checks['pixels']=(r.get('pixels') or {}).get('error')==0 and bool(r.get('poses'))
    return {'pass':all(checks.values()),'checks':checks,'note':'Extra rounded-to-60 screen, no fast/2s acceptance.'}
def control_health(doc):
    # Existing comparator self-comparison retains all original completeness,
    # native, restore, cadence, memory, pixel, scene and cache requirements.
    # Fast-only identity/handoff cannot be applied to baseline M12k itself.
    try:
        g=cr.prior.assess(doc,doc)['gates']
        individual={k:v is True for k,v in g.items() if k not in ('exactVariants','allNineCandidateFullNativeVisibleWithin2s')}
        rows=doc.get('rows',[])
        individual['identityControl']=cr.identity(doc,'control')
        individual['rounded60AndNativeVisible']=len(rows)==3 and all(motion60(r) and len(r.get('startup',[]))==3 and all(native_start(x) for x in r['startup']) for r in rows)
        individual['originalTextureSubmitBudget']=len(rows)==3 and all(all(cr.prior.target(x) for x in r.get('startup',[])) for r in rows)
        individual['sameBrowserVersion']=len({r.get('browserVersion') for r in rows})==1 and all(r.get('browserVersion') for r in rows)
        return {'pass':all(individual.values()),'checks':individual,'originalSelfGates':g,'baselineVisible2sNotWaived':'M12k baseline is not a fast candidate; original release gate is still open.'}
    except (ValueError,TypeError,KeyError,IndexError,AttributeError,ArithmeticError) as e:
        return {'pass':False,'error':repr(e)}
def locate_report(folder,pattern):
    found=list(folder.glob(pattern+'/report.json'))
    if len(found)!=1:raise RuntimeError('Expected exactly one raw report: '+str(folder))
    p=found[0];data=p.read_bytes()
    return json.loads(data),{'path':str(p.relative_to(folder.parent)),'sha256':hashlib.sha256(data).hexdigest()}
def run_pair(kit,out,variant,chrome=CHROME):
    if platform.system()!='Darwin' or platform.machine()!='arm64':raise SystemExit('Actual arm64 Mac needed, no cloud substitute.')
    if variant not in FNS or not (kit/'preview').is_dir() or not Path(chrome).is_file():raise SystemExit('Missing verified kit/Chrome or invalid independent variant')
    out.mkdir(parents=True,exist_ok=False)
    report={'status':'stopped-not-accepted','variant':variant,'phase':'preflight','activationAuthorized':False,'publicationAuthorized':False}
    def save():(out/'PAIR.json').write_text(json.dumps(report,indent=2)+'\n')
    def execute(name,args,seconds):
        # New browser/profile per original runner; logs only within output.
        with (out/(name+'.log')).open('wb') as log:
            proc=subprocess.run([sys.executable,'-B',*map(str,args)],stdout=log,stderr=subprocess.STDOUT,timeout=seconds,check=False)
        return proc.returncode
    save()
    try:
        short=out/'preflight';short.mkdir()
        rc=execute('preflight',[DIAG,'--child','--source',kit/'preview','--variant','control','--chrome',chrome,'--output-dir',short],240)
        A,ref=locate_report(short,'M14b-control-*');report['preflightReport']=ref;report['preflight']=preflight(A);save()
        if rc or not report['preflight']['pass']:raise RuntimeError('Current hardware/60Hz preflight failed; no full A/B started.')
        report['phase']='control';save()
        cd=out/'control';cd.mkdir()
        rc=execute('control',[HERE/'native_runner.py','--source',kit/'preview','--variant','control','--chrome',chrome,'--output-dir',cd],1800)
        A,ref=locate_report(cd,'M14-independent-control-*');report['controlReport']=ref;report['controlHealth']=control_health(A);save()
        if rc or not report['controlHealth']['pass']:raise RuntimeError('Full control evidence invalid; candidate not run.')
        report['phase']='candidate';save()
        bd=out/'candidate';bd.mkdir()
        rc=execute('candidate',[HERE/'native_runner.py','--source',kit/'preview','--variant',variant,'--chrome',chrome,'--output-dir',bd],1800)
        B,ref=locate_report(bd,'M14-independent-'+variant+'-*');report['candidateReport']=ref;report['comparison']=cr.assess(A,B,variant)
        if rc:raise RuntimeError('Candidate runner returned '+str(rc)+'; see raw report.')
        report['phase']='review';report['status']='diagnostic-complete-not-accepted'
    except (RuntimeError,ValueError,TypeError,KeyError,subprocess.TimeoutExpired,OSError) as exc:report['error']=repr(exc)
    finally:save()
    return report
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--kit',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--variant',required=True,choices=sorted(FNS));p.add_argument('--chrome',default=CHROME);a=p.parse_args()
    r=run_pair(a.kit.resolve(),a.output.resolve(),a.variant,a.chrome);print(r['status']);raise SystemExit(0 if r['status']=='diagnostic-complete-not-accepted' else 2)
