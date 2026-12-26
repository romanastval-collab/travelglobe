"""M12j fail-closed summary. Separate full submitted frame from fallback."""
import json,statistics
from pathlib import Path
D=Path(__file__).parent
load=lambda n:json.loads((D/n).read_text())
rows=[]
for file in ['startup-results.json','startup-reverse-results.json']:
 for n,row in load(file)['rows'].items():
  e=next(x for x in row['events'] if x['type']=='ready')
  motion=next(x for x in row['events'] if x['type']=='motion')
  m=e['marks'];marks={q['name']:q for q in e['jmarks']};r=marks.get('w-m12b-ready-frame',{});f=r.get('detail') or {}
  row_out={'name':n,'file':file,'base':m['w-fields'],'relief':m['w-hl'],'submittedFrame':m.get('w-m12b-ready-frame'),'fullFrame':m.get('w-m12b-ready-frame') if f.get('full') and f.get('relief') and f.get('base') else None,'frameDetail':f,'plannedEnd':e['clock']['plannedEnd'],'fcp':e['fcp'],'handoff':e['hand'],'bufferReallocMs':m.get('w-m12j-buffer-end',0)-m.get('w-m12j-buffer-start',0),'preparedMs':(marks.get('w-m12j-buffer-prepared',{}).get('detail') or {}).get('ms'),'fieldDrawMs':(marks.get('w-m12j-render-end',{}).get('detail') or {}).get('fields'),'renderMs':(marks.get('w-m12j-render-end',{}).get('detail') or {}).get('render'),'motion':motion['frameStats'],'step':motion['step'],'errors':row['errors']}
  rows.append(row_out)
med={}
for name in ['control','order','size','candidate']:
 r=[x for x in rows if x['name'].startswith(name+'-')]
 med[name]={'samples':len(r),**{k:statistics.median(x[k] for x in r if x[k] is not None) for k in ['base','relief','fullFrame','bufferReallocMs','fieldDrawMs','renderMs']},'fullBeforeDeadline':sum(x['fullFrame'] is not None and x['fullFrame']<=x['plannedEnd'] for x in r),'fullSubmissions':sum(x['fullFrame'] is not None for x in r)}
rig=load('rig-results.json');control=rig['cases']['control']['initialPixels'];rig_summary={}
for name,r in rig['cases'].items():
 stages=[]
 for s in r['stages']:
  marks=dict(s['marks']);stages.append({'stage':s['stage'],'epoch':s['epoch'],'base':marks.get('w-fields'),'relief':marks.get('w-hl'),'restoredEvent':marks.get('w-m12h-context-restored'),'currentGeneration':s['baseGen']==[s['gen'],s['gen']],'jobs':s['jobs'],'restored':s['restored'],'readySame':s['readySame']})
 rig_summary[name]={'status':r['status'],'pixelSamplesEqualControl':r.get('initialPixels')==control,'glError':r.get('initialPixels',{}).get('error'),'restoredPixels':r.get('restoredPixels'),'offlineCriticalRequests':r.get('offlineCriticalRequests'),'errors':r['errors'],'stages':stages}
(D/'rig-summary.json').write_text(json.dumps(rig_summary,indent=2))
sky=load('sky-pixel-results.json');ss=sky['summary'];cd=[z for z in ss if z['key'].split('/')[0] in ('C','D')]
sky_summary={'status':sky['status'],'rows':len(ss),'exactFrames':sum(z['exactFrames'] for z in ss),'frames':sum(z['frames'] for z in ss),'allSkyExact':all(z['skyExact'] for z in ss),'meanClearAreaRatioCD':statistics.mean(z['clearAreaRatio'] for z in cd),'minClearAreaRatioCD':min(z['clearAreaRatio'] for z in cd),'maxClearAreaRatioCD':max(z['clearAreaRatio'] for z in cd),'cases':ss}
(D/'sky-summary.json').write_text(json.dumps(sky_summary,indent=2))
app=load('app-results.json');cycles=[]
for i in [1,2]:
 e={v['type']:v for v in app['events'] if v['cycle']==i};times={k:v['t'] for k,v in e.items()}
 cycles.append({'cycle':i,'events':times,'lossDispatchMs':times['lost-event']-times['loss-trigger'] if 'lost-event' in times and 'loss-trigger' in times else None,'restoreToFullMs':times['fully-restored']-times['restored-event'] if 'fully-restored' in times and 'restored-event' in times else None,'currentGeneration':e.get('fully-restored',{}).get('baseGen')==[e.get('fully-restored',{}).get('gen')]*2 if 'fully-restored' in e else None})
out={'status':'DO NOT PROMOTE','environment':'isolated Chromium SwiftShader 160x320 DPR1; Canvas2D pixels separately tested at DPR1 and 2.5; no native GPU','unit':load('unit-results.json')['status'],'assets':load('asset-integrity.json'),'startup':rows,'median':med,'rig':rig_summary,'sky':{k:v for k,v in sky_summary.items() if k!='cases'},'fullAppLifecycle':{'status':app['status'],'cycles':cycles,'errors':app['errors'],'criticalRequests':app['requests']},'gates':{'1to2Seconds':False,'fullBeforeNominalDeadlineAllCandidateRuns':med['candidate']['fullBeforeDeadline']==med['candidate']['samples'],'nativeFrameNonRegressionProven':False,'nativeWebGLRecoveryProven':False,'sampledTextureEquality':all(x['pixelSamplesEqualControl'] and x['glError']==0 for x in rig_summary.values()),'consecutiveCometFramesExact':sky_summary['exactFrames']==sky_summary['frames'],'offlineContextRestores':all(x['exact'] and x['error']==0 for x in rig_summary['candidate']['restoredPixels']) and rig_summary['candidate']['offlineCriticalRequests']==[]},'next':'M12k: native paired timings on physical devices; consider one exact initial buffer allocation before context creation if final viewport is known, compare native prewarm vs deferred; verify all scenario budgets, no promotion yet.'}
(D/'gate-results.json').write_text(json.dumps(out,indent=2))
print(json.dumps({'median':med,'sky':out['sky'],'gates':out['gates'],'app':out['fullAppLifecycle']},indent=2))
