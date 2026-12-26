"""Generate self-contained M13/M13b A/B QA using the pinned, already tested M12l observer.
Run on Mac with existing M12k kit/.venv. Only fixture data and loopback origins.
"""
from pathlib import Path
D=Path(__file__).parent;R=D.parents[1]
def once(s,a,b):
 assert s.count(a)==1,(a[:120],s.count(a));return s.replace(a,b)
s=(R/'experiments/m12l/run-m12l.py').read_text()
s=s.replace('M12l: incremental isolated QA for the exact M12k Mac kit.','M13b: controlled visual/startup/FPS/WebGL/memory A/B on the exact M12k Mac kit.').replace('M12k reference (buffer + wake) vs the new opt-in controlled-cache buffer.','M12k reference vs M13 visual candidate with identical M12k buffer/wake.')
start=s.index('def once(s,a,b):');end=s.index('ap=argparse.ArgumentParser',start)
prep=(R/'experiments/m13/patch.py').read_text()+'\nFILES_M13=FILES\n'+(D/'patch.py').read_text()+'\nFILES_M13B=FILES\n'+'''
def prepare(source, dest, candidate):
    source=source.resolve()
    if not source.is_dir():raise SystemExit('M12k preview not found: '+str(source))
    for rel,expected in MANIFEST.items():
        p=source/rel
        if p.is_symlink() or not p.is_file():raise SystemExit('Missing or symlinked pinned file: '+rel)
        content=p.read_bytes()
        if hashlib.sha256(content).hexdigest()!=expected:raise SystemExit('M12k integrity mismatch: '+rel)
        out=dest/rel;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(content)
    if candidate:
        for rel,fn in FILES_M13.items():
            p=dest/rel;p.write_text(fn(p.read_text()))
        if candidate=='m13b':
            for rel,fn in FILES_M13B.items():
                p=dest/rel;p.write_text(fn(p.read_text()))
        for rel in ['js/app.js','sw.js']:
            p=dest/rel;s=p.read_text();assert '403-visual-m12k-preview' in s;p.write_text(s.replace('403-visual-m12k-preview','403-visual-'+candidate+'-preview'))
    changed=[rel for rel,sha in MANIFEST.items() if hashlib.sha256((dest/rel).read_bytes()).hexdigest()!=sha]
    assert set(changed)==(set(FILES_M13)|{'sw.js'} if candidate else set()),changed
    return {'verifiedOriginalFiles':len(MANIFEST),'changedDerivedFiles':changed,'manifestSHA256':hashlib.sha256(json.dumps(MANIFEST,sort_keys=True,separators=(',',':')).encode()).hexdigest()}
'''
s=s[:start]+prep+s[end:]
s=once(s,"ap.add_argument('--check-only',action='store_true');ap.add_argument('--out',type=Path)","ap.add_argument('--check-only',action='store_true');ap.add_argument('--out',type=Path)\nap.add_argument('--candidate',choices=['m12k','m13','m13b'],default='m13b');ap.add_argument('--dpr',type=int,choices=[1,2,3],default=None);ap.add_argument('--cold-only',action='store_true');ap.add_argument('--reverse',action='store_true',help='Start candidate first rather than reference first');ap.add_argument('--no-splash',action='store_true',help='Keep exact M12k splash easing, enable five other M13 flags');ap.add_argument('--runtime-only',action='store_true',help='Cold + FPS/restore without SW registration');ap.add_argument('--visual-flags',help='Comma-separated candidate features: globe,sky,comets,splash,routes,modes')")
s=once(s,"args.cache=True;args.relief_wake=True;args.cold_only=False","args.cache=not (args.cold_only or args.runtime_only);args.relief_wake=True;args.legacy=False\nargs.dpr=args.dpr or (1 if args.software or args.small else 3)\nargs.enabled_flags=tuple(dict.fromkeys(args.visual_flags.split(','))) if args.visual_flags else None\nif args.enabled_flags and (args.no_splash or args.candidate=='m12k' or any(k not in ('globe','sky','comets','splash','routes','modes') for k in args.enabled_flags)):raise SystemExit('Invalid or incompatible visual flags')\nargs.candidate_query=(''.join('&m13'+k+'=1' for k in args.enabled_flags) if args.enabled_flags else ('&m13globe=1&m13sky=1&m13comets=1&m13routes=1&m13modes=1' if args.no_splash else '&m13visual=1')) if args.candidate!='m12k' else ''")
s=s.replace('M12l-Mac-','M13b-QA-').replace('travel-lights-m12l-','travel-lights-m13b-')
s=once(s,"work=tempfile.TemporaryDirectory(prefix='travel-lights-m13b-');P=Path(work.name)/'preview'\ntry:integrity=prepare(args.source,P)","work=tempfile.TemporaryDirectory(prefix='travel-lights-m13b-');P=Path(work.name)/'reference';C=Path(work.name)/'candidate'\ntry:integrity={'reference':prepare(args.source,P,None),'candidate':prepare(args.source,C,None if args.candidate=='m12k' else args.candidate)}")
s=once(s,"print('Verified and copied',integrity['verifiedOriginalFiles'],'original files; only the 3 derived code/version files differ.',flush=True)","print('Verified and copied',integrity['reference']['verifiedOriginalFiles'],'original files; candidate changed only',integrity['candidate']['changedDerivedFiles'],flush=True)")
s=once(s,"srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))\nthreading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{srv.server_port}/'","servers={};bases={}\nfor variant,folder in [('m12k',P),('m13b',C)]:\n srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(folder)));threading.Thread(target=srv.serve_forever,daemon=True).start();servers[variant]=srv;bases[variant]=f'http://127.0.0.1:{srv.server_port}/'")
s=s.replace("'comparison':'m12k exact cold buffer + wake vs m12l exact cold/cache buffer + wake'","'comparison':'m12k reference vs '+args.candidate+' visual (same startup flags)', 'candidate':args.candidate,'dpr':args.dpr,'cold_only':args.cold_only,'runtime_only':args.runtime_only,'no_splash':args.no_splash,'enabled_flags':args.enabled_flags,'reverse':args.reverse")
s=once(s,"for variant in (['legacy'] if pair==args.pairs else (['m12k','m12l'] if pair%2==0 else ['m12l','m12k'])):","for variant in (['m12k','m13b'] if (pair+int(args.reverse))%2==0 else ['m13b','m12k']):")
s=once(s,"device_scale_factor=1 if args.small else 3","device_scale_factor=args.dpr")
s=once(s,"url=base+Q+('' if variant=='legacy' else '&m12kbuffer=1&m12kreliefwake=1')+('&m12lcachebuffer=1' if variant=='m12l' else '')","url=bases[variant]+Q+'&m12kbuffer=1&m12kreliefwake=1'+(args.candidate_query if variant=='m13b' else '')")
# Capture critical phase elapsed from FCP/clock and resource lengths, no visual screenshot or forced GC.
s=once(s,"row['startup'].append(s);save();print(row['name'],label,round(s['baseMs']),round(s['reliefMs']),round(s['fullSubmitMs']),s['renderer'],flush=True)","s['fromFCPFullMs']=s['fullSubmitMs']-s['fcp'] if s.get('fcp') is not None else None;s['clockToFullMs']=s['fullSubmitMs']-clock['t'] if clock else None;row['startup'].append(s);save();print(row['name'],label,round(s['baseMs']),round(s['reliefMs']),round(s['fullSubmitMs']),s['renderer'],flush=True)")
s=once(s,"     if args.cache:\n      # Production","     if args.cold_only:\n      row['status']='complete' if not row['errors'] else 'failed';save();continue\n     if args.cache:\n      # Production")
# At startup timing no screenshots or readbacks; download/resource requests and errors collected. Check SW and no critical offline network.
# Add HTTP errors for all local responses rather than only JS errors.
s=once(s,"pg.on('pageerror',lambda e:row['errors'].append(str(e)));pg.on('request'","pg.on('pageerror',lambda e:row['errors'].append(str(e)));pg.on('response',lambda r:row['errors'].append('HTTP '+str(r.status)+' '+urlparse(r.url).path) if r.url.startswith(bases[variant]) and r.status>=400 else None);pg.on('request'")
s=once(s,"     await startup(pg,url,'warm',row,b)\n     await c.set_offline(True)\n     try:await startup(pg,url,'offline',row,b)\n     finally:await c.set_offline(False)","     if args.cache:\n      await startup(pg,url,'warm',row,b)\n      await c.set_offline(True)\n      try:await startup(pg,url,'offline',row,b)\n      finally:await c.set_offline(False)")
# Persist restore timing before the expensive verification readback; use an explicit phase on failure.
s=once(s,"    await evaluate(pg,RESTORE_TRIGGER,12)\n    await pg.wait_for_function","    r['phase']='loss-trigger';await evaluate(pg,RESTORE_TRIGGER,12)\n    r['phase']='wait-full';await pg.wait_for_function")
s=once(s,"    d=await evaluate(pg,'()=>window.__m12lStopCycle?.()',8);r['diagnostic']=d","    r['phase']='stop-observer';d=await evaluate(pg,'()=>window.__m12lStopCycle?.()',15 if args.software else 8);r['diagnostic']=d;save()")
s=once(s,"    s=await evaluate(pg,SNAP,12);pix=await evaluate(pg,PIXELS,15);m=next(x for x in s['marks'][::-1] if x['name']=='w-m12k-full-submitted' and x['detail']['epoch']==s['epoch'])","    r['phase']='snapshot';s=await evaluate(pg,SNAP,35 if args.software else 12);m=next(x for x in s['marks'][::-1] if x['name']=='w-m12k-full-submitted' and x['detail']['epoch']==s['epoch'])")
s=once(s,"    r.update({'epoch':s['epoch'],'status':'complete','fullSubmitted':m,'triggerToSubmitMs':m['t']-d['trigger'],'restoreToSubmitMs':m['t']-restored,'pixelsEqual':pix==beforepix,'glError':pix['error'],'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:],'memory':{k:s.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer')}})","    r.update({'epoch':s['epoch'],'fullSubmitted':m,'triggerToSubmitMs':m['t']-d['trigger'],'restoreToSubmitMs':m['t']-restored,'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:],'memory':{k:s.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer')}});save()\n    r['phase']='pixel-readback';pix=await evaluate(pg,PIXELS,45 if args.software else 15);r.update({'pixelsEqual':pix==beforepix,'glError':pix['error']});save()")
s=once(s,"    # Preserve the rapid second loss: no RSS query between cycles 1 and 2.","    r['phase']='validated';r['status']='complete'\n    # Preserve the rapid second loss: no RSS query between cycles 1 and 2.")
# Variant names in summary and final output, observer names may remain unchanged.
i=s.index('def summary():')
s=s[:i]+s[i:].replace("'m12l'","'m13b'").replace("'cycle','status','classification'","'cycle','status','phase','classification'")
s=once(s,"'controlledCacheFirstBufferExact':all(metrics[label]['m13b']['n']==args.pairs and metrics[label]['m13b']['firstExact']==args.pairs and metrics[label]['m12k']['firstExact']==0 and metrics[label]['m13b']['cacheOK'] and metrics[label]['m12k']['cacheOK'] for label in ('warm','offline'))","'controlledCacheBehaviorUnchanged':all(metrics[label]['m13b']['n']==args.pairs and metrics[label]['m13b']['firstExact']==0 and metrics[label]['m12k']['firstExact']==0 and metrics[label]['m13b']['cacheOK'] and metrics[label]['m12k']['cacheOK'] for label in ('warm','offline'))")
s=once(s,"not args.headless and not args.small and all","not args.headless and not args.small and args.dpr==3 and all")
# Cold-only summary explicitly accepts only count for diagnostic; never enables native/release gates without 3 startup labels.
s=once(s,"    return {'decision':'DO NOT PROMOTE AUTOMATICALLY — full iPhone / memory / scene gates remain open'","    cold_pairs=[]\n    for i in range(args.pairs):\n        a=next((x for x in by['m12k'] if x['name']==f'm12k-{i+1}'),None);b=next((x for x in by['m13b'] if x['name']==f'm13b-{i+1}'),None)\n        if a and b and a['startup'] and b['startup']:\n            aa,bb=a['startup'][0],b['startup'][0];cold_pairs.append({'pair':i+1,'candidateMinusReferenceMs':{k:round(bb[k]-aa[k],2) for k in ('baseMs','reliefMs','fullSubmitMs')},'referenceFCP':aa.get('fcp'),'candidateFCP':bb.get('fcp'),'referenceClockToFull':aa.get('clockToFullMs'),'candidateClockToFull':bb.get('clockToFullMs')})\n    return {'coldPairs':cold_pairs,'candidate':args.candidate,'decision':'DO NOT PROMOTE AUTOMATICALLY — full iPhone / memory / scene gates remain open'")
s=once(s,"save();srv.shutdown();srv.server_close();work.cleanup()","save()\n    for srv in servers.values():srv.shutdown();srv.server_close()\n    work.cleanup()")
# Diagnostic gates are intentionally separate from the strict release gate, including A/A controls.
s=once(s,"    return {'coldPairs':cold_pairs,'candidate':args.candidate,",'''    diagnostic={}
    cold_n=len(cold_pairs)==args.pairs and args.pairs>=3
    diagnostic['coldThreePairs']=cold_n
    diagnostic['coldMedianNonRegression']=cold_n and all(metrics['cold']['m13b']['median'][k]<=metrics['cold']['m12k']['median'][k] for k in ('baseMs','reliefMs','fullSubmitMs'))
    diagnostic['coldAllPairsNonRegression']=cold_n and all(p['candidateMinusReferenceMs']['fullSubmitMs']<=0 for p in cold_pairs)
    diag_memory={}
    for v,rows in by.items():
        diag_memory[v]={}
        for label in ('cold','warm','offline'):
            entries=[st for row in rows for st in row['startup'] if st['label']==label]
            diag_memory[v][label]={'n':len(entries),'heapMedianBytes':med([st['heap'] for st in entries if st.get('heap') is not None]),'rssMedianKiB':med([st['browserRSS']['rssKiBSum'] for st in entries if st.get('browserRSS',{}).get('available') and not st['browserRSS'].get('partial')]),'counters':[{k:st.get(k) for k in ('jobs','blocks','bins','retainedSources','buffer','step')} for st in entries]}
        diag_memory[v]['restore']=[{'row':row['name'],'cycle':c['cycle'],'memory':c.get('memory'),'rss':c.get('browserRSS')} for row in rows for c in row['restore']]
    # No substitute for physical device GPU/system memory. Any missing sample stays explicitly open.
    diagnostic['textureSamplesAvailableEqual']=bool(pixels) and len(pixels)==args.pairs*2 and all(p is not None and p==pixels[0] and p['error']==0 for p in pixels)
    diagnostic['restoreAllObservedPassed']=bool(cycles['m12k']) and bool(cycles['m13b']) and all(len(cycles[v])==args.pairs*args.restore_cycles and all(c.get('status')=='complete' and c.get('pixelsEqual') and c.get('glError')==0 and c.get('serverCritical')==[] and c.get('pageCritical')==[] for c in cycles[v]) for v in by)
    return {'diagnostic':diagnostic,'memoryDiagnostics':diag_memory,'coldPairs':cold_pairs,'candidate':args.candidate,'noSplash':args.no_splash,''')
(D/'run-m13b.py').write_text(s)
