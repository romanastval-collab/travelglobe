#!/usr/bin/env python3
"""Physical M4 only, one strictly gated short pair. No auto full QA or activation."""
import argparse, asyncio, hashlib, importlib.util, json, math, platform, re, subprocess, sys, time, zipfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
PARENT=HERE.parent
PINNED={
 'm14b/runner.py':'ef43ebb1633914921d9587e563b4163216112ae1674501ec77d8b5123b65c423',
 'm14b/compare.py':'df707f61d67ae331267d6c7685e3ee639bf776469fd2489e1c2a6827579deb6d',
 'm14b/patch.py':'17ec73af21c966450f5e74d1b57e2107a65cc14cfc65ea39efe961ed9230c0a7',
 'm14/common.py':'e6affc4ed60bc439f1908adbad95090ed3ec9686345d4330f20f1c268592db10',
 'm14b-diagnostic/run.py':'42720422a065a6f065ef1ab284ae86817061561faf8a79ab93e3b9771f7dd1c6',
 'm13f/gates.py':'664616f634f9c6632a4cbe72c99aceb88ff3c2566ef59bb75648cfb048fc9b2d',
 'm15-corrective/CANDIDATES.json':'c229534ccc6cd512513795ffcc44df9af6e03e6c432f80a21887a22a0ca913f8'}
PATCH='e6ff6ff6dfabcd451b05ef15c2c8cc872bb19900bab248bbd3d5427bb9f4bb87'
MANIFEST_HASH='fe578391d0a6c9279c97827471be35ef5c41ab1d688f9b6fa1309782e4e1814c'
BEFORE_AFTER={'js/app.js': ('e337bff4f1acd5e6f51e40ed3679d43ef2b70e142a38f83d69f0052a960489c3', '7d66a43486b73c5f4607ccac32e5b23749817a6d44fc579108a0ebcbbc6c8172'), 'js/fields.js': ('df9d0cd0e6813ea4a44c5a2530fd6a2e24de6175d8d0f1060abba5ef0d2e067f', 'a9cbe6b240109ccd8f72ecf4f4ff7dc99b64b18c18472674b532a99b1afb950e'), 'js/fields-early-m3.js': ('ffc48b7295aa1355531eead1794fe177dfa0bb0e88a925cb4f972b52edb53d0d', '052e311c8dd8fa58f60d719d7395c74983138d2cae621bb313498cff0edad444')}
FLAGS={'img/flags-svg/4x3/es.webp':'ecdb7ca29d4684d12620d311c980c6ca12a64622','img/flags-svg/4x3/nz.svg':'060d454ff163c26d0eed89b32c831bb8ade580be'}
LABELS=['cold','warm','offline']
CHROME='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
def sha(b):return hashlib.sha256(b).hexdigest()
def pin():
 for p,d in PINNED.items():
  if sha((PARENT/p).read_bytes())!=d:raise ValueError('Pinned file drift: '+p)
 patch=(HERE/'paced-clean.patch').read_bytes()
 if sha(patch)!=PATCH:raise ValueError('Paced-clean patch drift')
 return patch
def load(name,p):
 spec=importlib.util.spec_from_file_location(name,p);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def once(s,a,b):
 if s.count(a)!=1:raise ValueError('Pinned anchor drift: '+a[:100])
 return s.replace(a,b,1)
def derive(dest,repo,variant):
 """Apply only the already sealed delta, in a disposable verified tree."""
 patch=pin()
 if variant not in ('control','paced-clean'):raise ValueError('No other candidate allowed')
 sys.path.insert(0,str(PARENT/'m14'))
 from common import MANIFEST
 if len(MANIFEST)!=248 or sha(json.dumps(MANIFEST,sort_keys=True,separators=(',',':')).encode())!=MANIFEST_HASH:raise ValueError('Manifest drift')
 dest=Path(dest)
 def manifest_check(after=False):
  expected={**MANIFEST,**({f:ab[1] for f,ab in BEFORE_AFTER.items()} if after and variant=='paced-clean' else {})}
  for rel,d in expected.items():
   p=dest/rel
   if p.is_symlink() or not p.is_file() or sha(p.read_bytes())!=d:raise ValueError('Invalid derivative file '+rel)
  actual={str(p.relative_to(dest)) for p in dest.rglob('*') if p.is_file() or p.is_symlink()}
  if actual!=set(expected)|(set(FLAGS) if after else set()):raise ValueError('Unexpected derived tree contents')
 manifest_check()
 repair=load('paced_clean_flag_repair',PARENT/'m14b/patch.py')
 changes=repair.derive(dest,repo,'control')
 if variant=='paced-clean':
  for rel,(before,_) in BEFORE_AFTER.items():
   if sha((dest/rel).read_bytes())!=before:raise ValueError('Base hash mismatch '+rel)
  for opts in (['--check'],[]):
   subprocess.run(['git','apply',*opts,'-'],cwd=dest,input=patch,check=True,capture_output=True)
  for rel,(a,b) in BEFORE_AFTER.items():changes.append({'path':rel,'before':a,'after':b})
 manifest_check(True)
 for rel,d in FLAGS.items():
  if repair.git_blob((dest/rel).read_bytes())!=d:raise ValueError('Flag drift '+rel)
 return changes
def comparator():
 """Reuse existing threshold math. Only profile cardinality and identity change.
 Scene gates remain explicitly open; full comparator and original files untouched."""
 pin();p=PARENT/'m14b/compare.py';s=p.read_text()
 for a,b in [
  ("len([s for s in v if s.get('label')==l and s.get('controlled') and not s.get('serverCritical')])==3","len([s for s in v if s.get('label')==l and s.get('controlled') and not s.get('serverCritical')])==1"),
  ('len(rr)==9','len(rr)==3'),('len(rows)==6','len(rows)==2'),('memory(report,3)','memory(report,1)'),('motion(report,3)','motion(report,1)'),('full_rows(report,3,labels)','full_rows(report,1,labels)'),('len(A)==len(B)==9','len(A)==len(B)==3'),
  ("candidate.get('environment',{}).get('build')=='fast'","candidate.get('environment',{}).get('build')=='paced-clean'"),
  ("'allNineCandidateFullNativeVisibleWithin2s':len(B)==9","'allThreeCandidateFullNativeVisibleWithin2s':len(B)==3"),
  ("'nineOfflineRestoreControl'","'threeOfflineRestoreControl'"),("'nineOfflineRestoreCandidate'","'threeOfflineRestoreCandidate'")]:s=once(s,a,b)
 env={'__file__':str(p),'__name__':'paced_clean_short_compare'}
 exec(compile(s,str(p),'exec'),env);return env
def finite(x):return isinstance(x,(int,float)) and not isinstance(x,bool) and math.isfinite(x)
def identity(doc,name):
 e=doc.get('environment',{});i=doc.get('integrity',{});rows=doc.get('rows',[])
 want=set(FLAGS)|(set(BEFORE_AFTER) if name=='paced-clean' else set())
 changes=i.get('changedDerivedFiles',[])
 return (e.get('build')==name and len(rows)==1 and rows[0].get('build')==name and i.get('verifiedOriginalFiles')==248 and i.get('manifestSHA256')==MANIFEST_HASH and e.get('sourceRunnerSHA256')==PINNED['m14b/runner.py'] and e.get('pacedCleanPatchSHA256')==(PATCH if name=='paced-clean' else None)
 and isinstance(changes,list) and len(changes)==len(want) and {x.get('path') for x in changes}==want and all(x.get('gitBlob')==FLAGS[x['path']] if x['path'] in FLAGS else (x.get('before'),x.get('after'))==BEFORE_AFTER[x['path']] for x in changes))
def native_start(s):
 v=s.get('handoffVisible') or {}
 return (s.get('size')==[393,852,3] and s.get('buffer')==[1179,2556] and s.get('step')==1 and s.get('ready') is True and s.get('full') is True
 and 'angle metal renderer: apple m4' in (s.get('renderer') or '').lower() and s.get('visibility')=='visible' and s.get('hasFocus') is True and s.get('worldGstep') in (None,'','1')
 and v.get('buffer')==[1179,2556] and v.get('step')==1 and v.get('hit')=='globe' and finite(v.get('secondFrameOpportunityMs')) and all(v.get(k) is True for k in ('splashAbsent','introCleared','fieldVisible','globeVisible','globeInteractive','full')))
def motion60(row):
 m=row.get('motion',[])
 return len(m)==2 and {x.get('name') for x in m}=={'rotation','zoom'} and all(finite(x.get('renderedFPS')) and 59.5<=x['renderedFPS']<=62 and x.get('finalStep')==1 and bool(x.get('steps')) and all(s==1 for s in x['steps']) and (x.get('drawIntervalStats') or {}).get('n',0)>=100 for x in m)
def restore_native(r):
 x=r.get('fullSubmitted') or {};d=x.get('detail') or {};mem=r.get('memory') or {}
 return (r.get('status')=='complete' and mem.get('buffer')==[1179,2556] and d.get('buffer')==[1179,2556] and d.get('step')==1 and d.get('epoch')==r.get('epoch') and r.get('pixelsEqual') is True and r.get('glError')==0 and finite(r.get('triggerToSubmitMs')) and r['triggerToSubmitMs']<=2000 and not r.get('pageCritical') and not r.get('serverCritical'))
def health(doc,name,old=None):
 """Reject invalid controls instead of comparing a degraded baseline."""
 old=old or comparator();rows=doc.get('rows',[]);e=doc.get('environment',{})
 checks={'identity':identity(doc,name),'complete':doc.get('status')=='complete' and len(rows)==1,'actualMac':e.get('os')=='Darwin' and e.get('machine')=='arm64' and e.get('native_requested') is True and e.get('headless') is False and e.get('dpr')==3}
 if len(rows)==1:
  row=rows[0];sample=row.get('blankPreflight') or {};ts=sample.get('ts') or []
  fps=1000*(len(ts)-1)/(ts[-1]-ts[0]) if len(ts)>=121 and all(finite(t) for t in ts) and all(b>a for a,b in zip(ts,ts[1:])) else 0
  starts=row.get('startup',[]);poses=row.get('poses') or [];rr=row.get('restore',[]);px=row.get('pixels') or {}
  checks.update({'blank60':sample.get('valid') is True and sample.get('focus') is True and sample.get('visibility')=='visible' and 59.5<=fps<=62,
   'clean':row.get('status')=='complete' and bool(row.get('browserVersion')) and not row.get('errors') and not row.get('cleanupError'),
   'threeFullNativeStarts':[x.get('label') for x in starts]==LABELS and all(native_start(x) and old['target'](x) for x in starts),
   'cache':len(starts)==3 and all(x.get('controlled') is True and not x.get('serverCritical') for x in starts[1:]),
   'motion60':motion60(row),'textureReadback':px.get('error')==0 and all(len(px.get(k,[]))==3 and all(len(x)==64 for x in px[k]) for k in ('base','height')),
   'threeFullNativePoses':len(poses)==3 and all(x.get('w')==1179 and x.get('h')==2556 and x.get('step')==1 and x.get('nonzero') is True and x.get('error')==0 and bool(re.fullmatch(r'[0-9a-f]{64}',x.get('hash',''))) for x in poses),
   'threeNativeRestores':len(rr)==3 and [x.get('cycle') for x in rr]==[1,2,3] and all(restore_native(x) for x in rr)})
  # Check all original memory/math on the baseline against itself, including bounded jobs/resources.
  selfcmp=old['assess'](doc,doc)
  checks['memoryEvidence']=selfcmp['memory']['diagnosticPass']
  # Extra gate, never waive any prior check. Report must prove paced path ran
  # at each navigation, not silently pass via the old batched fallback.
  checks['pacedBootEvidence']=name=='control' or (len(starts)==3 and all(
   any(m.get('name')=='w-m15-paced-start' for m in x.get('marks',[])) and
   not any(m.get('name')=='w-m15-paced-fallback' for m in x.get('marks',[])) for x in starts))
  diag=load('paced_clean_health_diag',PARENT/'m14b-diagnostic/run.py')
  checks['alignedSamplesValid']=len(starts)==3 and all(finite(diag.aligned_value(x,t)) for x in starts for t in (4000,8000))
  # Missing or malformed original metrics must not become a control.
  checks['sourceMetricsComplete']=selfcmp['gates']['allStartupMediansNonRegression'] and selfcmp['gates']['splashCadenceNonRegression'] and selfcmp['gates']['drawnFrameCadenceNonRegression']
 return {'pass':all(checks.values()),'checks':checks}
def compare(a,b):
 old=comparator();r=old['assess'](a,b)
 r['originalShortGates']=dict(r.pop('gates'))
 # The 14 scene groups were explicitly not requested in this short screen.
 # Keep their false/open values in originalShortGates; do not claim full approval.
 applicable={k:v is True for k,v in r['originalShortGates'].items() if k not in ('actualSceneChecksControl','actualSceneChecksCandidate')}
 r['fullSuiteOpen']=['14 scenes each','9 starts and 9 restores each','physical iPhone/PWA','human scene review','native GPU allocation / footprint','integration']
 r['controlHealth']=health(a,'control',old);r['candidateHealth']=health(b,'paced-clean',old)
 applicable['controlHealth']=r['controlHealth']['pass'];applicable['candidateHealth']=r['candidateHealth']['pass']
 applicable['sameChrome']=a['rows'][0].get('browserVersion')==b['rows'][0].get('browserVersion') and bool(a['rows'][0].get('browserVersion'))
 diag=load('paced_clean_diag',PARENT/'m14b-diagnostic/run.py')
 r['diagnostics']=diag.compare_pair(a['rows'][0]['startup'],b['rows'][0]['startup'])
 # Extra conservative screen: equal-age RSS at 4/8s; no missing/late samples.
 # Original after-handoff memory gate stays intact.
 applicable['alignedRSSNonRegression']=all(finite(v) and v<=0 for row in r['diagnostics'].values() for v in row['alignedRSSDeltaKiB'].values())
 r['shortGates']=applicable;r['status']='short-screen-pass-not-accepted' if all(applicable.values()) else 'not-accepted'
 r['activationAuthorized']=False;r['publicationAuthorized']=False
 r['note']='One sample per profile; not proof of performance, GPU residency, full native acceptance or a release. Original thresholds unchanged; equal-age RSS added. Missing scene/full cardinality not waived for release.'
 return r
def actual_mac():
 return platform.system()=='Darwin' and platform.machine()=='arm64'
def prefix():
 pin();d=load('paced_clean_diag',PARENT/'m14b-diagnostic/run.py')
 t=d.diagnostic_prefix((PARENT/'m14b/runner.py').read_bytes())
 t=once(t,'from patch import derive','derive = _paced_clean_derive')
 t=once(t,"choices=['control','camera','fast']","choices=['control','paced-clean']")
 t=once(t,"if args.variant=='fast':Q+=","if args.variant=='paced-clean':Q+=")
 t=once(t,"'M14b-'+args.variant","'M15-paced-clean-'+args.variant")
 # Abort the original restore loop on the first wrong native buffer, not after three.
 t=once(t,"and m['detail']['step']==1","and m['detail']['step']==1 and s['buffer']==[1179,2556] and m['detail']['buffer']==[1179,2556]")
 return t,d
async def run_child(env,diag):
 args,report,save=env['args'],env['report'],env['save']
 evaluate=env['evaluate']
 report['environment'].update({'shortOnly':True,'sourceRunnerSHA256':PINNED['m14b/runner.py'],'pacedCleanPatchSHA256':PATCH if args.variant=='paced-clean' else None,'restore_cycles':3,'pinnedCommit':'570b8def4cc6efa69e9ac10b0b07ed062e634df1','pinnedCorrective':'570b8def4cc6efa69e9ac10b0b07ed062e634df1','qaHarnessSHA256':sha(Path(__file__).read_bytes()),'coldWarmOfflinePerBuild':1})
 row={'name':args.variant,'build':args.variant,'startup':[],'motion':[],'restore':[],'errors':[],'criticalRequests':[],'status':'running'}
 report['rows'].append(row);save()
 async with env['async_playwright']() as pw:
  b=await pw.chromium.launch(executable_path=args.chrome,headless=False,args=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
  try:
   row['browserVersion']=b.version
   row['blankPreflight']=await diag.blank_check(b);save()
   blank=row['blankPreflight']
   if blank.get('valid') is not True or not (59.5<=blank['stats']['fps']<=62):raise RuntimeError('Blank page is not focused at 60Hz')
   c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=3,is_mobile=True,has_touch=True,reduced_motion='no-preference',service_workers='allow')
   await c.add_init_script(env['INIT']);pg=await c.new_page();await pg.bring_to_front()
   pg.on('pageerror',lambda e:row['errors'].append(str(e)))
   pg.on('response',lambda r:row['errors'].append('HTTP '+str(r.status)+' '+env['urlparse'](r.url).path) if r.url.startswith(env['BASE']) and r.status>=400 else None)
   pg.on('request',lambda r:row['criticalRequests'].append(env['urlparse'](r.url).path) if env['urlparse'](r.url).path in env['CRITICAL'] else None)
   url=env['BASE']+env['Q']
   async def start(label):
    s=await env['startup'](pg,url,label,row,b)
    if not native_start(s):raise RuntimeError('Invalid native resolution/focus at '+label)
    if label!='cold' and (not s.get('controlled') or s.get('serverCritical')):raise RuntimeError('Invalid cache at '+label)
    s['alignedMemory']=[]
    for t in (4000,8000):
     s['alignedMemory'].append(await diag.aligned_memory(pg,b,env,t));save()
    return s
   await start('cold')
   await evaluate(pg,"async()=>{const r=await navigator.serviceWorker.register('/sw.js');return r.scope}",25)
   await pg.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=90000,polling=400)
   row['pixels']=await evaluate(pg,env['PIXELS']);row['poses']=await evaluate(pg,env['POSES'],65);save()
   await asyncio.sleep(.5)
   for m in await evaluate(pg,env['MOTION'].replace('1800','5000'),65):
    ts=m.pop('ts');m['frameStats']=env['stats'](ts);m['drawIntervalStats']=env['stats'](m.pop('drawTS'));m['renderedFPS']=round(1000*m['rendered']/(ts[-1]-ts[0]),2) if len(ts)>1 else None;row['motion'].append(m)
   save()
   if not motion60(row):raise RuntimeError('Motion not at 60 FPS / step 1')
   await start('warm')
   await c.set_offline(True)
   try:await start('offline')
   finally:await c.set_offline(False)
   # Keep original rapid sequence and timed observer exactly. Verify full restored buffer too.
   restored=await env['restore'](pg,c,row,3,b)
   if not restored or len(row['restore'])!=3 or not all(restore_native(x) for x in row['restore']):raise RuntimeError('Incomplete/native-resolution WebGL recovery')
   await asyncio.sleep(2);settle=await evaluate(pg,env['SNAP'],20)
   row['settledMemory']={k:settle.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer','step')}
   row['settledMemory']['browserRSS']=await env['rss_snapshot'](b)
   if row['errors']:raise RuntimeError('Page errors; report invalid')
   row['status']=report['status']='complete'
  except Exception as exc:row['status']='failed';row['failure']=repr(exc);report['status']='incomplete'
  finally:
   save()
   try:await asyncio.wait_for(b.close(),20)
   except Exception as exc:row['cleanupError']=repr(exc);row['status']='failed';report['status']='incomplete';save()
 return report['status']=='complete'
def child(argv):
 if not actual_mac():raise SystemExit('Physical arm64 Mac required; no software substitute.')
 t,d=prefix();p=PARENT/'m14b/runner.py'
 sys.dont_write_bytecode=True;sys.path.insert(0,str(p.parent));sys.argv=[str(p),*argv]
 env={'__file__':str(p),'__name__':'paced_clean_child','_paced_clean_derive':derive}
 # No main() or scene suite from the original source is evaluated.
 exec(compile(t,str(p),'exec'),env)
 try:return 0 if asyncio.run(run_child(env,d)) else 2
 finally:
  env['save']();env['srv'].shutdown();env['srv'].server_close();env['work'].cleanup()
def parent(kit,out,chrome):
 if not actual_mac():raise SystemExit('Physical arm64 Mac required; no software substitute.')
 if not Path(chrome).is_file() or not (kit/'preview').is_dir():raise SystemExit('Missing Chrome or M12k preview')
 pin();out.mkdir(parents=True,exist_ok=False)
 result={'status':'not-accepted','phase':'control','activationAuthorized':False,'publicationAuthorized':False,'runs':[]}
 def save():(out/'PAIR.json').write_text(json.dumps(result,indent=2,allow_nan=False)+'\n')
 save()
 try:
  docs={}
  for variant in ('control','paced-clean'):
   result['phase']=variant;save();dest=out/variant;dest.mkdir()
   with (out/(variant+'.log')).open('wb') as log:
    rc=subprocess.run([sys.executable,'-B',str(__file__),'--child','--source',str(kit/'preview'),'--variant',variant,'--chrome',chrome,'--output-dir',str(dest)],stdout=log,stderr=subprocess.STDOUT,timeout=420,check=False).returncode
   raw=list(dest.glob('M15-paced-clean-'+variant+'-*/report.json'))
   if len(raw)!=1:raise RuntimeError('Missing or ambiguous report '+variant)
   data=raw[0].read_bytes();doc=json.loads(data);docs[variant]=doc
   result['runs'].append({'variant':variant,'report':str(raw[0].relative_to(out)),'sha256':sha(data),'exitCode':rc})
   result[variant+'Health']=health(doc,variant);save()
   if rc or (variant=='control' and not result[variant+'Health']['pass']):raise RuntimeError('Invalid '+variant+' run, stop without another run.')
  result['comparison']=compare(docs['control'],docs['paced-clean'])
  result['status']=result['comparison']['status'];result['phase']='review'
 except Exception as e:result['error']=repr(e)
 finally:
  save();lines=['# Travel Lights — короткий A/B paced-clean','Вердикт: **'+result['status']+'**.','Аппаратная приёмка релиза не выполнена; M12k активна; Main не меняется.', 'Этап: '+result['phase']]
  if result.get('error'):lines+=['Причина остановки: '+result['error']]
  for name in ('control','paced-clean'):
   if name+'Health' in result:lines+=['## '+name]+['- '+k+': '+('PASS' if v else 'FAIL') for k,v in result[name+'Health']['checks'].items()]
  if 'comparison' in result:
   lines+=['## Строгие пороги короткой серии']+['- '+k+': '+('PASS' if v else 'FAIL') for k,v in result['comparison']['shortGates'].items()]
   lines+=['## Время видимого старта (мс)',str(result['comparison']['visibleByBuild'])]
  lines+=['Следующий полный A/B автоматически не запускается. Если not-accepted — сначала разбор сырых данных и исправление конкретного дефекта, без ослабления критериев.']
  (out/'REPORT.ru.md').write_text('\n'.join(lines)+'\n')
  with zipfile.ZipFile(out.with_suffix('.zip'),'x',zipfile.ZIP_DEFLATED) as z:
   for f in out.rglob('*'):
    if f.is_file():z.write(f,f.relative_to(out))
  print('REPORT:',out/'REPORT.ru.md','\nZIP:',out.with_suffix('.zip'),'\nVERDICT:',result['status'],flush=True)
 return result
if __name__=='__main__':
 if '--child' in sys.argv[1:]:raise SystemExit(child([x for x in sys.argv[1:] if x!='--child']))
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--kit',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--chrome',default=CHROME);a=p.parse_args()
 r=parent(a.kit.resolve(),a.output.resolve(),a.chrome);raise SystemExit(0 if r['status']=='short-screen-pass-not-accepted' else 2)
