"""M12g evidence gate; never equate synthetic or software GPU with native promotion."""
import json,sys,statistics
from pathlib import Path
P=Path(__file__).parent
def data(name):
 try:return json.loads((P/name).read_text())
 except (OSError,ValueError):return {}
unit=data('unit-results.json');decoder=data('decoder-results.json');sky=data('sky-results.json');pixels=data('sky-pixel-results.json');prior=data('prior-unit-results.json');restore=data('restore-results.json');ab=data('throttled-results.json');rig=data('gpu-worker-results.json');initial=data('restore-initial-results.json');initialAB=data('throttled-initial-results.json')
rows=[]
for name,scenarios in ab.get('rows',{}).items():
 for scenario,r in scenarios.items():
  if r.get('phases'):
   p=r['phases'];rows.append(dict(name=name,scenario=scenario,**p,pack=r.get('pack'),httpAssetRequests=r.get('httpAssetRequests')))
restored=[e for e in restore.get('events',[]) if 'restored' in e]
lost=[e for e in restore.get('events',[]) if 'lost' in e]
report={'status':'EXPERIMENTAL / DO NOT PROMOTE','packCases':len(unit.get('pack',[])),'workerCases':len(unit.get('worker',[])),'priorRecoveryCases':len(prior.get('recovery',[])),'skyExactPoints':unit.get('sky',[{}])[0].get('points'),'skyTraceCases':sky.get('exactScenarios'),'skyPixelCases':len(pixels.get('candidate',{}).get('rows',[])),'skyPixelsExact':pixels.get('exact'),'bitmapExactSampleCount':decoder.get('exactSampleCount'),'partialDecodeLeadMs':decoder.get('leadMs'),'basePackSHA256':decoder.get('stream',{}).get('hash'),'releaseStates':decoder.get('release',{}).get('states'),'abRows':rows,'restoredCycles':len(restored),'lossEvents':lost,'restoreEvents':restored,'restoreStatus':restore.get('status'),'requiredNativeGpu':True,'promotion':False}
report['isolatedRealWebGLWorkerCycles']=len(rig.get('cycles',[]));report['isolatedRealWebGLWorkerPass']=rig.get('status')=='PASS'
report['initialAppLifecycleDiagnostic']={'failure':initial.get('failure'),'lastSample':next(reversed(initial.get('samples',[])),None)}
report['initialABControlOnly']=initialAB.get('rows',{}).get('full-1',{}).get('cold',{}).get('phases')
report['target1to2sInSoftwareRows']=bool(rows) and all(max(r['base'],r['relief'])<=2000 for r in rows if r['base'] is not None and r['relief'] is not None)
report['repeatRestorePass']=len(restored)>=2 and bool(restore.get('lifecyclePass'))
report['checks']={'pack':report['packCases']==9,'worker':report['workerCases']==6,'previous_recovery':report['priorRecoveryCases']==20,'sky':report['skyPixelsExact'] is True and report['skyTraceCases']==70 and report['skyExactPoints']==141525,'decoder':report['bitmapExactSampleCount']==27 and report['partialDecodeLeadMs']>0 and report['releaseStates']==['rejected']*3,'native_1_to_2s':False,'native_frame_stability':False,'native_repeated_webgl':False}
(P/'gate-results.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ('abRows','lossEvents','restoreEvents')},indent=2))
