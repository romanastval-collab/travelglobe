"""Summarize real captured diagnostics, preserving failed/incomplete runs."""
import json,sys,statistics
from pathlib import Path
COLD,FULL,VISUAL,NO_SPLASH,OUT=map(Path,sys.argv[1:6]);AA=Path(sys.argv[6]) if len(sys.argv)>6 else None
def load(p):return json.loads(p.read_text())
def med(xs):return round(statistics.median(xs),2) if xs else None
def cold(p):
 d=load(p)
 rows=d['rows'];result={}
 keys=('baseMs','reliefMs','fullSubmitMs','fromFCPFullMs','clockToFullMs')
 for v in ['m12k','m13b']:
  entries=[r['startup'][0] for r in rows if r['variant']==v and r['startup']]
  result[v]={'n':len(entries),'median':{k:med([x[k] for x in entries if x.get(k) is not None]) for k in keys},'samples':[{k:round(x[k],2) if isinstance(x.get(k),(float,int)) else x.get(k) for k in keys}|{'beforeNominal':x['beforeNominal'],'beforeHandoff':x['beforeHandoff'],'heap':x.get('heap'),'rssKiB':x.get('browserRSS',{}).get('rssKiBSum')} for x in entries]}
 result['pairs']=[]
 for i in range(1,1+max(int(r['name'].split('-')[-1]) for r in rows)):
  a=next((r['startup'][0] for r in rows if r['name']==f'm12k-{i}' and r['startup']),None)
  b=next((r['startup'][0] for r in rows if r['name']==f'm13b-{i}' and r['startup']),None)
  if a and b:result['pairs'].append({'pair':i,'deltaFullMs':round(b['fullSubmitMs']-a['fullSubmitMs'],2),'deltaBaseMs':round(b['baseMs']-a['baseMs'],2),'deltaReliefMs':round(b['reliefMs']-a['reliefMs'],2)})
 result['complete']=len(result['pairs'])==3
 result['strictMedianNonRegression']=result['complete'] and all(result['m13b']['median'][k]<=result['m12k']['median'][k] for k in keys[:3])
 result['allThreeUnder2s']=result['complete'] and all(x['fullSubmitMs']<=2000 for x in result['m13b']['samples'])
 return result
d=load(FULL)
full={'note':'One completed A/B attempt; second pair deliberately stopped after both software recovery verifications timed out. No hardware FPS/memory claim.','rows':[]}
for row in d['rows']:
 if len(row['startup'])!=3:continue
 r={'name':row['name'],'status':row['status'],'errors':row['errors'],'startup':[],'motion':row['motion'],'restore':[]}
 for s in row['startup']:
  r['startup'].append({k:s.get(k) for k in ('label','baseMs','reliefMs','fullSubmitMs','beforeNominal','beforeHandoff','controlled','serverCritical','heap','heapTotal','jobs','blocks','bins','retainedSources','buffer','step','browserRSS')})
 for c in row['restore']:
  dg=c.get('diagnostic') or {};trigger=dg.get('trigger');samples=dg.get('samples',[])
  first=next((s for s in samples if s.get('full') and s.get('epoch',0)>c['oldEpoch']),None)
  r['restore'].append({k:c.get(k) for k in ('cycle','status','failure','classification','oldEpoch','epoch','pixelsEqual','glError','serverCritical','pageCritical')}|{'events':dg.get('events'),'diagnosticLast':dg.get('last'),'firstObservedFullAfterTriggerMs':round(first['t']-trigger,2) if first and trigger else None,'note':'Observer sample is an upper bound, not an actual submitted timestamp. Verification timed out.'})
 full['rows'].append(r)
a,b=(d['rows'][i] for i in (0,1));full['textureSamplesEqual']=a.get('pixels')==b.get('pixels') and a.get('pixels',{}).get('error')==0
full['countersEqual']=all(all(x.get(k)==y.get(k) for k in ('jobs','blocks','bins','retainedSources','buffer','step')) for x,y in zip(a['startup'],b['startup']))
full['cacheCriticalNetworkZero']=all(not x['serverCritical'] and x['controlled'] for r in full['rows'] for x in r['startup'] if x['label'] in ('warm','offline'))
result={'decision':'M12k remains selected; M13b NOT PROMOTED; strict startup/FPS/WebGL/memory gates not passed.','cloudRenderer':'SwiftShader; not native Apple Metal','coldAllSix':cold(COLD),'fullDiagnostic':full,'M13vsM13bVisual':load(VISUAL)['comparison'],'coldOriginalSplash':cold(NO_SPLASH) if NO_SPLASH.is_file() else None,'identicalM12kControl':cold(AA) if AA and AA.is_file() else None,'nativeMacEvidence':False,'nativeGPUAndSystemMemoryEvidence':False,'physicalIPhoneEvidence':False}
OUT.write_text(json.dumps(result,indent=2));print(json.dumps({'cold':result['coldAllSix']['pairs'],'noSplash':(result['coldOriginalSplash'] or {}).get('pairs'),'visual':result['M13vsM13bVisual'],'memoryCountersEqual':full['countersEqual'],'cache':full['cacheCriticalNetworkZero']},indent=2))
