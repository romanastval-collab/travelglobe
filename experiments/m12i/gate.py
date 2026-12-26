"""Fail-closed evidence gate; no native hardware is claimed by these tests."""
import json,statistics
from pathlib import Path
D=Path(__file__).parent
load=lambda n:json.loads((D/n).read_text())
rows=[]
for file in ['startup-results.json','startup-reverse-results.json']:
 for n,row in load(file)['rows'].items():
  ready=next(e for e in row['events'] if e['type']=='ready')
  motion=next(e for e in row['events'] if e['type']=='motion')
  m=ready['marks'];full=m['w-m12b-ready-frame']
  job=next(t for k,t in ready['m'] if 'w-m3-job-start-' in k)
  rows.append({'order':file,'name':n,'base':m['w-fields'],'relief':m['w-hl'],'firstFullFrame':full,'splashEnd':m['w-end'],'plannedEnd':ready['clock']['plannedEnd'],'fcp':ready['fcp'],'fullBeforeDeadline':full<=ready['clock']['plannedEnd'],'fullAtHandoff':all(ready['hand'][x] for x in ['base','relief','reliefFullyFaded']),'gateToFirstJob':job-m['w-go'],'kick':m.get('w-m12i-arm'),'sameFrame':m.get('w-m12i-same-frame'),'yield':m.get('w-m12i-yield'),'motion':motion['frameStats'],'step':motion['step'],'errors':row['errors']})
med={name:{k:statistics.median(x[k] for x in rows if x['name'].startswith(name)) for k in ['base','relief','firstFullFrame','gateToFirstJob']} for name in ['control','candidate']}
rig=load('rig-results.json');control=rig['cases']['control']['initialPixels'];rig_summary={}
for name,r in rig['cases'].items():
 stages=[]
 for s in r['stages']:
  marks=dict(s['marks'])
  stages.append({'stage':s['stage'],'epoch':s['epoch'],'base':marks.get('w-fields'),'relief':marks.get('w-hl'),'restoredEvent':marks.get('w-m12h-context-restored'),'arm':marks.get('w-m12i-arm'),'lut':marks.get('w-m12i-lut'),'currentGeneration':s['baseGen']==[s['gen'],s['gen']],'jobs':s['jobs'],'restored':s['restored'],'readySame':s['readySame']})
 rig_summary[name]={'status':r['status'],'pixelSamplesEqualControl':r.get('initialPixels')==control,'glError':r.get('initialPixels',{}).get('error'),'restoredPixels':r.get('restoredPixels'),'offlineCriticalRequests':r.get('offlineCriticalRequests'),'errors':r['errors'],'stages':stages}
(D/'rig-summary.json').write_text(json.dumps(rig_summary,indent=2))
app=load('app-results.json')
cycles=[]
for i in [1,2]:
 e={v['type']:v for v in app['events'] if v['cycle']==i}
 times={k:v['t'] for k,v in e.items()}
 cycles.append({'cycle':i,'events':times,'lossDispatchMs':times['lost-event']-times['loss-trigger'] if 'lost-event' in times and 'loss-trigger' in times else None,'restoreToFullMs':times['fully-restored']-times['restored-event'] if 'fully-restored' in times and 'restored-event' in times else None,'currentGeneration':e.get('fully-restored',{}).get('baseGen')==[e.get('fully-restored',{}).get('gen')]*2 if 'fully-restored' in e else None})
out={'status':'DO NOT PROMOTE','environment':'Chromium software WebGL SwiftShader, 160x320 DPR1; no real device timing','unit':load('unit-results.json')['status'],'assets':load('asset-integrity.json'),'startup':rows,'median':med,'rig':rig_summary,'fullAppLifecycle':{'status':app['status'],'cycles':cycles,'errors':app['errors'],'criticalRequests':app['requests']},'gates':{'1to2Seconds':False,'fullFrameBeforeNominalSplashEndAllRuns':all(x['fullBeforeDeadline'] for x in rows if x['name'].startswith('candidate')),'sameFrameActivatedInActualApp':any(x['sameFrame'] is not None for x in rows),'nativeFrameNonRegressionProven':False,'nativeWebGLRecoveryProven':False,'sampledTextureEquality':all(x['pixelSamplesEqualControl'] and x['glError']==0 for x in rig_summary.values()),'offlineContextRestores':all(x['exact'] and x['error']==0 for x in rig_summary['candidate']['restoredPixels']) and rig_summary['candidate']['offlineCriticalRequests']==[]},'next':'Investigate native context creation and main app loading/parse before actual style availability; optimize without shifting splash clock, lower resolution, extra GPU passes, or render budget regression.'}
(D/'gate-results.json').write_text(json.dumps(out,indent=2))
print(json.dumps({'median':med,'gates':out['gates'],'app':out['fullAppLifecycle']},indent=2))
