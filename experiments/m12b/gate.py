"""M12 continued cold candidate gate. Never publish automatically."""
import sys,json,statistics
from pathlib import Path
p=Path(sys.argv[1]);d=json.loads(p.read_text());groups=d['rows']
a=[g['cold'] for k,g in groups.items() if k.startswith('control-') and 'cold'in g]
b=[g['cold'] for k,g in groups.items() if k.startswith('full-') and 'cold'in g]
reasons=[]; summary={}
def med(rows,key):return statistics.median(x['phases'][key] for x in rows)
if not a or not b:reasons.append('Missing independent paired cold runs')
else:
    for k in ['base','relief','end','p95','peak']:
        x,y=med(a,k),med(b,k);summary[k]={'controlMedian':x,'candidateMedian':y,'deltaPct':round((y/x-1)*100,1)}
        if y>x:reasons.append(f'{k} median regressed')
    if max(x['phases']['p95'] for x in b)>max(x['phases']['p95'] for x in a):reasons.append('Worst sampled splash frame p95 regressed')
    if med(b,'base')>1500 or med(b,'relief')>2000:reasons.append('Absolute base/relief targets not achieved')
    for r in b:
        x=r['phases']
        if not x['firstFrameFull'] or max(x['base'],x['relief'],x['readyFrame'] or 10**9)>x['deadline']:reasons.append('At least one cold run did not render the complete globe before nominal splash deadline')
        if x['end']>x['deadline']+100:reasons.append('At least one cold run exceeded nominal splash deadline by >100ms')
        if r['gl'] or r['pageErrors']:reasons.append('App or WebGL error')
        if r['peakTexture']>max(x['peakTexture'] for x in a):reasons.append('Estimated GPU texture peak regressed')
    if not d.get('exactHashes') or not d.get('exactPoseHashes'):reasons.append('Missing/non-identical base, relief or rendered pose hash')
    if len(a)<3 or len(b)<3:reasons.append('Fewer than three independent runs per route')
if d.get('gpu')!='native':reasons.append('Software GPU: no physical Mac/iPhone performance certification')
reasons.append('Context restoration after loss, skip/fallback, native full graphics interaction, memory/thermal and release QA not verified')
print(json.dumps({'promotion':'BLOCKED' if reasons else 'MANUAL REVIEW','summary':summary,'completeBeforeNominal':sum(bool(x['phases']['firstFrameFull'] and max(x['phases']['base'],x['phases']['relief'],x['phases']['readyFrame'] or 10**9)<=x['phases']['deadline']) for x in b),'candidateRuns':len(b),'reasons':list(dict.fromkeys(reasons))},indent=2))
raise SystemExit(bool(reasons))
