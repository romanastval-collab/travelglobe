"""Fail-closed M12f release gate, no Main or runtime writes."""
import json,statistics
from pathlib import Path
P=Path(__file__).parent
def load(n):return json.loads((P/n).read_text())
def compare(name,candidate):
 doc=load(name);out={}
 for label in ('full',candidate):
  rr=[r for k,v in doc['rows'].items() if k.startswith(label+'-') for r in v.values() if r.get('phases')]
  out[label]={'n':len(rr),'medians':{k:round(statistics.median(r['phases'][k] for r in rr),2) for k in ('base','relief','end','readyFrame','p95','app','fieldsInit')},
    'nominalReadyFrameCount':sum(r['phases']['readyFrame']<=r['phases']['deadline'] for r in rr),
    'twoSecondCount':sum(max(r['phases']['base'],r['phases']['relief'])<=2000 for r in rr),
    'fullAtHandoffCount':sum(r['phases']['fullAtHandoff'] for r in rr),
    'peakTextureBytes':sorted({r['phases']['peak'] for r in rr}),
    'noGLErrors':all(not r['gl'] and not r['pageErrors'] for r in rr),
    'rows':[dict(name=r.get('name'),base=r['phases']['base'],relief=r['phases']['relief'],end=r['phases']['end'],p95=r['phases']['p95'],deadline=r['phases']['deadline'],readyFrame=r['phases']['readyFrame']) for r in rr]}
 a,b=out['full']['medians'],out[candidate]['medians']
 out['deltaPct']={k:round(100*(b[k]/a[k]-1),2) for k in ('base','relief','end','p95')}
 out['release']=False;return out
rings=compare('screen-results.json','candidate');queue=compare('queue-results.json','queue')
u=load('browser-uniform-results.json');ut=u['uniformTest'];re=load('browser-gpu-results.json');re2=load('restore-sample-results.json')
unit=load('unit-results.json');sky=load('sky-results.json');pixels=load('sky-pixel-results.json')
report={
 'rings':rings,'queue':queue,'uniforms':{'stateExact':ut['exact'],'scenarios':len(ut['rows'][0]),'controlCalls':ut['baseCalls'],'candidateCalls':ut['candidateCalls'],'reductionPct':round(100*(1-ut['candidateCalls']/ut['baseCalls']),2),'glError':ut['gl'],'smallActualPixelSampleExact':u.get('sample',{}).get('exact',False),'sampleSize':'16x16'},
 'sky':{'commandScenariosExact':sky['exactScenarios'],'actualPixelScenariosExact':len(pixels['candidate']['rows']) if pixels['exact'] else 0,'dprFixed':pixels['candidate']['after']==pixels['candidate']['expected'],'unchangedPathAndColors':True},
 'recovery':{'unitCases':len(unit['recovery']),'unitStatus':unit['status'],'actualRestoredCycles':sum('restored'in e for e in re['events']),'secondLossCompleted':False,'laterIndependentAttempt':re2['status'],'actualRestoredPixelEquivalence':re2.get('restoreSampleExact',False),'errors':re.get('errors',[])},
 'geometryExact':all(x['exact'] and x['transfer'] for x in unit['geometry']),
 'queueDeterministicCases':len(load('queue-unit-results.json')['cases']),
 'fullTextureReadbackCompleted':False,'nativeGPUVerified':False,'warmOfflineNativeVerified':False,'absoluteTargetVerified':False,
 'release':False,'reason':'Both startup candidates fail frame pacing gate and 1–2 s; native device, repeat restore, full texture/pixel verification remain open. Uniform and sky candidates are promising, not promoted. Preserve M12b runtime and Main.'}
(P/'gate-results.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ('rings','queue')},indent=2))
