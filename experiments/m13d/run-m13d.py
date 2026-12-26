#!/usr/bin/env python3
"""Travel Lights M13d: hardware screening and fresh confirmation. Never promotes a build."""
import argparse, json, os, platform, statistics, subprocess, sys, time, zipfile
from pathlib import Path

BUILDS=('m13b','m13c-guard','m13c')
KEYS=('baseMs','reliefMs','baseSubmitMs','fullSubmitMs','fcp')
REF='m12k'
CAND='m13c'  # historical report key, actual build is row.build / environment.candidate
def median(values): return statistics.median(values) if values and all(isinstance(v,(int,float)) for v in values) else None
def le(a,b): return a is not None and b is not None and a<=b
def by(report,v): return [r for r in report.get('rows',[]) if r.get('variant')==v]
def starts(report,v,label): return [s for r in by(report,v) for s in r.get('startup',[]) if s.get('label')==label]
def native(report,s):
    e=report.get('environment',{})
    return (e.get('os')=='Darwin' and e.get('machine')=='arm64' and e.get('native_requested') is True
            and not e.get('headless') and e.get('dpr')==3
            and 'angle metal renderer: apple m4' in (s.get('renderer') or '').lower()
            and s.get('buffer')==[1179,2556] and s.get('size')==[393,852,3])
def target(s):
    return (le(s.get('baseMs'),1500) and le(s.get('reliefMs'),2000) and le(s.get('fullSubmitMs'),2000)
            and s.get('beforeNominal') is True and s.get('beforeHandoff') is True
            and le(s.get('handoffLateByMs'),50) and s.get('step')==1 and s.get('ready') is True and s.get('full') is True)
def full_rows(report,n,labels):
    return report.get('status')=='complete' and all(len(by(report,v))==n and all(
        r.get('status')=='complete' and not r.get('errors') and not r.get('cleanupError')
        and [s.get('label') for s in r.get('startup',[])]==list(labels)
        and bool(r.get('browserVersion'))
        for r in by(report,v)) for v in (REF,CAND))
def timings(report,labels):
    return {l:{v:{k:median([s.get(k) for s in starts(report,v,l)]) for k in KEYS} for v in (REF,CAND)} for l in labels}
def screen(report,n=2):
    a=starts(report,REF,'cold'); b=starts(report,CAND,'cold')
    t=timings(report,('cold',))['cold']
    gates={'complete':full_rows(report,n,('cold',)),'nativeM4FullResolution':len(a)==len(b)==n and all(native(report,x) for x in a+b),
           'everyCandidateWithinTarget':len(b)==n and all(target(s) for s in b),
           'noMedianStartupRegression':all(le(t[CAND][k],t[REF][k]) for k in KEYS)}
    return {'eligible':all(gates.values()),'gates':gates,'medianMs':t,'candidateWorstFullMs':max((s['fullSubmitMs'] for s in b if isinstance(s.get('fullSubmitMs'),(int,float))),default=None)}
def select(screens):
    eligible=[b for b in BUILDS if screens.get(b,{}).get('eligible')]
    return (min(eligible,key=lambda b:(screens[b]['medianMs'][CAND]['fullSubmitMs'],BUILDS.index(b))),True) if eligible else ('m13b',False)

def memory(report,n):
    out={}; gates={}
    def rss(x):
        a=(x or {}).get('browserRSS') or {}
        return a.get('rssKiBSum') if a.get('available') and not a.get('partial') else None
    def heap(x):return (x or {}).get('heap')
    for v in (REF,CAND):
        rows=by(report,v)
        out[v]={l:{'rssKiB':median([rss(s) for s in starts(report,v,l)]),'heapBytes':median([heap(s) for s in starts(report,v,l)])} for l in ('cold','warm','offline')}
        settled=[r.get('settledMemory') or {} for r in rows]
        out[v]['settledAfterRestore']={'rssKiB':median([rss(s) for s in settled]),'heapBytes':median([heap(s) for s in settled])}
        # Only bounded/empty app resources at idle; not a claim about a GPU leak.
        gates[v+'SettledState']=len(settled)==n and all(s.get('jobs')==0 and s.get('step')==1 and s.get('buffer')==[1179,2556] and isinstance(s.get('retainedSources'),int) for s in settled)
        # Compare resource counts between successive cycles at fixed pose; the first cycle
        # deliberately skips RSS to keep the rapid second loss unchanged.
        gates[v+'RestoreResourceCounts']=len(rows)==n and all(len(r.get('restore',[]))==3 and all(c.get('status')=='complete' and (c.get('memory') or {}).get('jobs')==0 for c in r['restore']) and
           (r['restore'][2].get('memory') or {}).get('retainedSources') is not None and
           (r['restore'][2]['memory']['retainedSources']==r['restore'][1]['memory'].get('retainedSources')) for r in rows)
    gates['rssAndHeapMedianNonRegression']=all(le(out[CAND][l][k],out[REF][l][k]) for l in out[REF] for k in ('rssKiB','heapBytes'))
    return {'diagnosticPass':all(gates.values()),'gates':gates,'medians':out,'limitation':'RSS sums resident pages, may double-count shared pages. JS heap is GC-sensitive. Physical GPU memory and leak-free behavior are NOT certified.'}

def motion(report,n):
    result={}; gate=True
    for name in ('rotation','zoom'):
        result[name]={}
        for v in (REF,CAND):
            samples=[m for r in by(report,v) for m in r.get('motion',[]) if m.get('name')==name]
            frames=[m.get('drawIntervalStats',{}) for m in samples]
            result[name][v]={'renderedFPS':median([m.get('renderedFPS') for m in samples]),'drawP95Ms':median([f.get('p95') for f in frames]),'drawP99Ms':median([f.get('p99') for f in frames]),'sampleCounts':[f.get('n',0) for f in frames],'worstDrawP95Ms':max((f['p95'] for f in frames if isinstance(f.get('p95'),(int,float))),default=None),'worstDrawP99Ms':max((f['p99'] for f in frames if isinstance(f.get('p99'),(int,float))),default=None),'minimumRenderedFPS':min((m['renderedFPS'] for m in samples if isinstance(m.get('renderedFPS'),(int,float))),default=None)}
            gate=gate and len(samples)==n and all(f.get('n',0)>=100 for f in frames) and all(m.get('finalStep')==1 and bool(m.get('steps')) and all(x==1 for x in m['steps']) for m in samples)
        a,b=result[name][REF],result[name][CAND]
        gate=bool(gate and le(a['renderedFPS'],b['renderedFPS']) and le(b['drawP95Ms'],a['drawP95Ms']) and le(b['drawP99Ms'],a['drawP99Ms']) and le(b['worstDrawP95Ms'],a['worstDrawP95Ms']) and le(b['worstDrawP99Ms'],a['worstDrawP99Ms']) and le(a['minimumRenderedFPS'],b['minimumRenderedFPS']))
    return {'pass':gate,'metrics':result}

def confirmation(report,summary,n=3):
    labels=('cold','warm','offline'); t=timings(report,labels)
    a=[s for l in labels for s in starts(report,REF,l)]; b=[s for l in labels for s in starts(report,CAND,l)]
    mem=memory(report,n); mot=motion(report,n)
    # First visible paint and first submitted base frame must not regress, as well as full readiness.
    g={'complete':full_rows(report,n,labels),'nativeM4FullResolution':len(a)==len(b)==n*3 and all(native(report,s) for s in a+b),
       'allNineCandidateStartsWithinTarget':len(b)==n*3 and all(target(s) for s in b),
       'allStartupMediansNonRegression':all(le(t[l][CAND][k],t[l][REF][k]) for l in labels for k in KEYS),
       'drawnFrameCadenceNonRegression':mot['pass'],'memoryDiagnosticsNonRegression':mem['diagnosticPass']}
    needed=('controlledCacheBehaviorUnchanged','fpsSamplesSufficient','fpsNonRegression','textureSamplesEqual','fixedFieldPosesEqual','repeatedOfflineRestoreCandidate','repeatedOfflineRestoreM12kReference','modernRowsClean')
    g.update({k:summary.get('gates',{}).get(k) is True for k in needed})
    return {'nativeDiagnosticPass':all(g.values()),'gates':g,'medianMs':t,'drawnFrames':mot,'memory':mem,
            'releaseGatesStillOpen':['whole-scene visual approval','physical iPhone/PWA','native GPU allocations/footprint','integration from latest Main (only in feature branch)']}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',required=True,type=Path);p.add_argument('--chrome',type=Path,default=Path('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'));p.add_argument('--output-dir',type=Path,default=Path.home()/'Downloads')
    p.add_argument('--preflight-only',action='store_true');p.add_argument('--software-smoke',action='store_true',help='Linux diagnostics only, can never pass native gate')
    args=p.parse_args()
    if not args.software_smoke and (platform.system()!='Darwin' or platform.machine()!='arm64'):p.error('Requires native arm64 Mac; no native evidence on this host.')
    if not args.chrome.is_file():p.error('Chrome executable not found: '+str(args.chrome))
    try:import playwright.async_api
    except ImportError:p.error('Playwright missing. Use the existing M12k kit Python .venv; nothing is installed automatically.')
    root=args.output_dir.resolve()/('M13d-Mac-'+time.strftime('%Y%m%d-%H%M%S')+('-software' if args.software_smoke else ''))
    root.mkdir(parents=True,exist_ok=False)
    archive=root.with_suffix('.zip')
    matrix={'status':'running','nativeRequested':not args.software_smoke,'screens':{},'selected':None,'promotion':'NONE — app and Main untouched'}
    def persist():
        tmp=root/'matrix.tmp';tmp.write_text(json.dumps(matrix,indent=2,ensure_ascii=False,allow_nan=False));tmp.replace(root/'matrix.json')
        partial=archive.with_suffix('.tmp')
        with zipfile.ZipFile(partial,'w',zipfile.ZIP_DEFLATED) as z:
            for f in sorted(root.rglob('*')):
                if f.is_file() and f.suffix not in ('.tmp','.zip') and f.name in ('report.json','summary.json','matrix.json','run.log'):
                    z.write(f,f.relative_to(root))
        partial.replace(archive)
    def stage(name,build,opts):
        folder=root/name;folder.mkdir()
        cmd=[sys.executable,str(Path(__file__).with_name('runner.py')),'--source',str(args.source),'--chrome',str(args.chrome),'--candidate',build,'--out',str(folder/'report.json')]+opts
        if args.software_smoke:cmd+=['--software','--small']
        print('\n==',name,'==',flush=True)
        with (folder/'run.log').open('w') as log:
            # Read line by line so the user sees progress, but keep only output and reports.
            with subprocess.Popen(cmd,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,bufsize=1) as sub:
                try:
                    for line in sub.stdout:log.write(line);log.flush();print(line,end='',flush=True)
                except KeyboardInterrupt:
                    sub.terminate()
                    try:sub.wait(timeout=10)
                    except subprocess.TimeoutExpired:sub.kill();sub.wait()
                    raise
                rc=sub.wait()
        if rc:print('Stage exit:',rc,flush=True)
        def read(name):
            try:return json.loads((folder/name).read_text())
            except (OSError,ValueError):return {}
        return rc,read('report.json'),read('summary.json')
    try:
        # Exact source verification before the expensive test. No original files changed.
        rc,_,_=stage('00-preflight','m13b',['--check-only'])
        if rc:raise RuntimeError('Pinned M12k source verification failed.')
        if args.preflight_only:matrix['status']='preflight-only';return
        for i,b in enumerate(BUILDS):
            opts=['--cold-only','--pairs','1' if args.software_smoke else '2','--restore-cycles','0']
            if i%2:opts+=['--reverse']
            rc,r,s=stage('screen-'+b,b,opts)
            matrix['screens'][b]=screen(r,1 if args.software_smoke else 2)|{'exitCode':rc}
            if rc:matrix['screens'][b]['eligible']=False
            persist()
        selected,eligible=select(matrix['screens']);matrix.update(selected=selected,screenAccepted=eligible)
        persist()
        # Even if the screen fails, confirm the least invasive complete visual variant as
        # diagnosis. No candidate can be promoted solely from its screening data.
        if args.software_smoke:matrix['status']='software-screen-only';return
        rc,r,s=stage('confirmation-'+selected,selected,['--pairs','3','--poses','--restore-cycles','3','--motion-ms','5000','--reverse'])
        matrix['confirmation']=confirmation(r,s)|{'exitCode':rc}
        matrix['nativeDiagnosticPass']=eligible and rc==0 and matrix['confirmation']['nativeDiagnosticPass']
        matrix['status']='native-diagnostic-pass' if matrix['nativeDiagnosticPass'] else 'not-accepted'
    except KeyboardInterrupt:matrix['status']='interrupted';print('\nInterrupted; partial report saved.')
    except Exception as e:matrix['status']='error';matrix['error']=str(e);print('M13d:',e,file=sys.stderr)
    finally:
        persist();print('\nRESULT ZIP:',archive,flush=True)
        print('Status:',matrix['status'],'| NO PROMOTION',flush=True)
    return 0
if __name__=='__main__':sys.exit(main())
