"""Fail-closed stage gate based on actual results; no native device or Main promotion."""
from pathlib import Path
import json,statistics
P=Path(__file__).parent
def read(n):return json.loads((P/n).read_text())
rig=read('rig-summary.json');app=read('app-results.json');dec=read('decoder-results.json');unit=read('unit-results.json');prior=read('prior-results.json');integrity=read('asset-integrity.json')
rows=[]
for name in ('startup-results.json','startup-reverse-results.json'):
 for key,row in read(name)['rows'].items():
  e=next(x for x in row['events'] if x['type']=='ready');motion=next(x for x in row['events'] if x['type']=='motion');m=e['marks'];deadline=e['clock']['plannedEnd']
  rows.append({'name':row['name'],'order':key,'source':name,'fcp':e['fcp'],'base':m['w-fields'],'relief':m['w-hl'],'fullFrame':m.get('w-m12b-ready-frame'),'deadline':deadline,'end':m['w-end'],'fullAtActualHandoff':e['hand']['reliefFullyFaded'],'fullBeforeNominalEnd':m.get('w-m12b-ready-frame',1e10)<=deadline,'splashP95':e['splashFrames']['p95'],'splashFrames':e['splashFrames']['n'],'motionP95':motion['frameStats']['p95'],'motionFrames':motion['frameStats']['n'],'rendered':motion['rendered'],'step':e['step'],'requests':row['requests'],'pageErrors':row['errors']})
med={kind:{k:round(statistics.median(x[k] for x in rows if x['name']==kind),2) for k in ['base','relief','fullFrame','end','splashP95','motionP95']} for kind in ['control','candidate']}
events=app['events'];cycles=[]
for n in (1,2):
 times={e['type']:e['t'] for e in events if e['cycle']==n}
 if 'fully-restored'in times:cycles.append({'cycle':n,'triggerToLostMs':times['lost-event']-times['loss-trigger'],'restoreEventToFullMs':times['fully-restored']-times['restored-event']})
r=rig['candidate'];rpre=rig['loss-during-compile']
isolated=[{'cycle':s['restored'],'restoreEventToBaseMs':s['base']-s['restoreEvent'],'restoreEventToFullMs':s['relief']-s['restoreEvent']} for s in r['stages'] if s['stage'].startswith('restored-')]
report={'status':'EXPERIMENTAL / DO NOT PROMOTE','unit':unit['status'],'previousM12gPackCases':len(prior['pack']),'previousM12gWorkerCases':len(prior['worker']),'previousSkyPointsExact':prior['sky'][0]['points'],'retainedOriginalReliefBytes':dec['retainedBytes'],'reliefDecoderFullCanvasExact':dec['exact'],'decoderMedianMs':dec['medianMs'],'decoderReductionPct':round(100*(1-dec['medianMs']['blob']/dec['medianMs']['buffer']),2),'assetIntegrity':all(x['exact'] for x in integrity.values()),'realFieldsOfflineCycles':isolated,'realFieldsOfflineNoCriticalRequests':r['offlineCriticalRequests']==[],'realFieldsSampledGPUPixelsExact':all(x['exact'] and x['error']==0 for x in r['pixelChecks']),'compileLossRestored':rpre['status']=='PASS' and rpre['stages'][0]['readySame'] and rpre['stages'][0]['retired']==1,'fullApplicationCycles':cycles,'fullApplicationPageErrors':app['errors'],'fullApplicationCriticalRequests':app['requests'],'startupRows':rows,'startupMedians':med,'nativeHardwareVerified':False,'nativeFrameStabilityVerified':False,'targetFull2SecondsVerified':False,'promotion':False}
(P/'gate-results.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ('startupRows','fullApplicationCriticalRequests')},indent=2))
