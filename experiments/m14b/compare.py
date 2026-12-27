"""Conservative acceptance: same M4, exact quality, no relaxed M13f gates.
Not a release gate; physical iPhone, GPU memory, integration & human review open.
"""
import json,sys,statistics
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parents[1]/'m13f'))
from gates import memory,motion,timings,native,full_rows,target
def read(p):return json.loads(Path(p).read_text())
def le(a,b):return isinstance(a,(int,float)) and isinstance(b,(int,float)) and a<=b
def assess(control,candidate):
    report={'status':'complete' if control.get('status')==candidate.get('status')=='complete' else 'incomplete','environment':candidate.get('environment',{}),'rows':[]}
    for v,src in [('m12k',control),('m13c',candidate)]:
        report['rows'] += [dict(r,variant=v) for r in src.get('rows',[])]
    aa=control.get('rows',[]);bb=candidate.get('rows',[])
    rows=aa+bb
    A=[s for r in aa for s in r.get('startup',[])];B=[s for r in bb for s in r.get('startup',[])]
    labels=('cold','warm','offline')
    def med(x):return statistics.median(x) if x and all(isinstance(v,(int,float)) for v in x) else None
    t=timings(report,labels)
    def mark(s,n):return next((m for m in s.get('marks',[]) if m.get('name')==n),None)
    def fast(s):
        v=s.get('handoffVisible') or {};p=mark(s,'w-m14b-native-submitted');a=mark(s,'w-m14b-fast-admit');z=mark(s,'w-m14b-fast-complete')
        if not (p and a and z and not mark(s,'w-m14b-fallback')):return False
        d=p.get('detail') or {};ad=a.get('detail') or {};zd=z.get('detail') or {}
        return bool(target(s) and d==ad.get('native')==zd.get('native') and [d.get('w'),d.get('h')]==v.get('buffer')==[1179,2556] and d.get('epoch')==v.get('epoch')==s.get('epoch') and d.get('gen')==s.get('gen') and v.get('step')==1 and v.get('hit')=='globe' and all(v.get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full')) and le(s.get('fullSubmitMs'),p.get('t')) and le(p.get('t'),a.get('t')) and le(a.get('t'),z.get('t')) and le(z.get('t'),s.get('actualEndMs')) and le(s.get('actualEndMs'),v.get('secondFrameOpportunityMs')) and le(v.get('secondFrameOpportunityMs'),2000))
    def cache(v):return all(len([s for s in v if s.get('label')==l and s.get('controlled') and not s.get('serverCritical')])==3 for l in ('warm','offline'))
    def restores(v):
        rr=[c for r in v for c in r.get('restore',[])]
        return len(rr)==9 and all(c.get('status')=='complete' and c.get('pixelsEqual') is True and c.get('glError')==0 and le(c.get('triggerToSubmitMs'),2000) and not c.get('serverCritical') and not c.get('pageCritical') for c in rr)
    def scene(src):
        s=src.get('scenes') or {};v=s.get('checks') or []
        return len(v)==14 and all(x.get('status')=='pass' for x in v) and not s.get('errors') and bool(s.get('splashCapture'))
    def equal(key):
        return len(rows)==6 and all(r.get(key) is not None and r[key]==rows[0][key] for r in rows)
    try:mem=memory(report,3)
    except (KeyError,TypeError,IndexError):mem={'diagnosticPass':False,'error':'incomplete memory evidence'}
    try:mot=motion(report,3)
    except (KeyError,TypeError,IndexError):mot={'pass':False,'error':'incomplete motion evidence'}
    def same_splash_stats_metric(metric,high):
        # Startup cadence also must not regress; no missing comparable inputs.
        for l in labels:
            a=med([(s.get('splashStats') or {}).get(metric) for s in A if s.get('label')==l])
            b=med([(s.get('splashStats') or {}).get(metric) for s in B if s.get('label')==l])
            if not (le(a,b) if high else le(b,a)):return False
        return True
    gates={
      'complete':full_rows(report,3,labels) and not any(src.get(k) for src in (control,candidate) for k in ('sceneFailure','sceneCleanupError')),
      'nativeM4FullResolution':len(A)==len(B)==9 and all(native(control,s) for s in A) and all(native(candidate,s) for s in B),
      'exactVariants':control.get('environment',{}).get('build')=='control' and candidate.get('environment',{}).get('build')=='fast' and all(src.get('integrity',{}).get('verifiedOriginalFiles')==248 for src in (control,candidate)),
      'allNineCandidateFullNativeVisibleWithin2s':len(B)==9 and all(fast(s) for s in B),
      'allStartupMediansNonRegression':all(le(t[l]['m13c'][k],t[l]['m12k'][k]) for l in labels for k in ('baseMs','reliefMs','baseSubmitMs','fullSubmitMs','fcp')),
      'drawnFrameCadenceNonRegression':mot['pass'],
      'splashCadenceNonRegression':same_splash_stats_metric('p95',False) and same_splash_stats_metric('p99',False),
      'memoryDiagnosticsNonRegression':mem['diagnosticPass'],
      'cacheWarmOffline':cache(A) and cache(B),
      'textureSamplesEqual':equal('pixels'),
      'fixedFieldPosesEqual':equal('poses'),
      'nineOfflineRestoreControl':restores(aa),
      'nineOfflineRestoreCandidate':restores(bb),
      'actualSceneChecksControl':scene(control),
      'actualSceneChecksCandidate':scene(candidate)
    }
    return {'status':'native-diagnostic-pass-not-activation' if all(gates.values()) else 'not-accepted','gates':gates,'startupMedians':t,'memory':mem,'motion':mot,'visibleByBuild':{k:[(s.get('handoffVisible') or {}).get('secondFrameOpportunityMs') for s in v] for k,v in [('control',A),('candidate',B)]},'releaseGatesStillOpen':['physical iPhone and PWA','human scene approval','native GPU allocations/footprint','integration from latest Main'], 'note':'Sequential same-device control and candidate, not crossover. No approval or automatic activation.'}
if __name__=='__main__':
    a,b,out=sys.argv[1:]
    result=assess(read(a),read(b))
    Path(out).write_text(json.dumps(result,indent=2))
    print(json.dumps(result['gates'],indent=2));print(result['status'])
