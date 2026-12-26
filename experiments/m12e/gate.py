"""M12e evidence gate. Never promotes a runtime build based on software GPU results."""
from pathlib import Path
import json
P=Path(__file__).parent
def read(n):
    try:return json.loads((P/n).read_text())
    except FileNotFoundError:return {}
def summarize(filename,scenario):
    doc=read(filename)
    out={}
    for n,group in doc.get('rows',{}).items():
        r=group.get(scenario)
        if not r:continue
        phase=r.get('phases',{})
        out[n]=dict(phases=phase, resource=r.get('cardsAtHandoff'), base=r.get('baseHash'), relief=r.get('heightHash'), poses=[x['hash'] for x in r.get('poses',[])],gl=r.get('gl'), errors=r.get('pageErrors'),record=r.get('records'),share=r.get('share'),shareDOM=r.get('shareDOM'),moving=r.get('movingFrames'))
    return out
cold=summarize('first-pair-partial.json','cold')
offline=summarize('offline-results.json','offline')
repeat=summarize('repeat-timing.json','cold')
share_only=summarize('offline-share-only.json','offline')
share_dom=summarize('offline-share-dom.json','offline')
a,b=cold['full-1'],cold['candidate-1']
m=read('module-results.json')
report=dict(
    cold=cold,offline=offline,repeat=repeat,shareOnly=share_only,shareDOM=share_dom,
    startupCardsBytes=dict(control=75058,candidate=8426,avoided=66632,avoidedPct=round(66632/75058*100,1)),
    exactBase=bool(a['base']) and a['base']==b['base'],
    exactRelief=bool(a['relief']) and a['relief']==b['relief'],
    exactThreePoses=len(a['poses'])==3 and a['poses']==b['poses'],
    modulesExact=m.get('exact',False),moduleOffline=all(m.get('candidate',{}).get('cached',{}).get(k,False) for k in ['cards-core.js','cards.js']),
    coldProbeCompleted=False, # record readback exceeded its original 20s deadline
    nativeGate=False,contextRestoreGate=False,
    actualOfflinePassportDOM=any(bool(r.get('shareDOM')) for r in share_dom.values()),
    release=False,reason='Diagnostic only. Need repeated native GPU cold/reload/offline + WebGL restore and no regressions; do not change production or the accepted preview.'
)
if len(offline)==2:
    report['offlineRegression']=any(offline['candidate-1']['phases'][k]>offline['full-1']['phases'][k] for k in ['base','relief'])
    report['offlineAppShareComplete']=all(bool(r['share']) for r in offline.values())
    report['offlineAppRecordsExact']=bool(offline['full-1']['record'] and offline['candidate-1']['record']) and offline['full-1']['record']['hash']==offline['candidate-1']['record']['hash']
    report['offlineAppShareExact']=bool(offline['full-1']['share'] and offline['candidate-1']['share']) and offline['full-1']['share']['hash']==offline['candidate-1']['share']['hash']
(P/'gate-results.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ['cold','offline','repeat','shareOnly','shareDOM']},indent=2))
