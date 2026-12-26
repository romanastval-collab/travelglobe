"""Strict M12d stripe experiment gate. Never promotes or writes Git refs."""
import json,sys,statistics
from pathlib import Path
d=json.loads(Path(sys.argv[1]).read_text())
a=[r['cold'] for k,r in d['rows'].items() if k.startswith('full-') and 'cold'in r]
b=[r['cold'] for k,r in d['rows'].items() if k.startswith('candidate-') and 'cold'in r]
reasons=[];metrics={}
if not a or not b:reasons.append('missing control or candidate')
else:
    for key in ('base','relief','end','p95','peak'):
        x,y=(statistics.median(r['phases'][key] for r in rs) for rs in (a,b))
        metrics[key]={'m12bMedian':x,'m12dMedian':y,'deltaPct':round((y/x-1)*100,1)}
        if y>x:reasons.append(key+' median regressed')
    for rs in (a,b):
        if any(not r.get('movingFrames') for r in rs):reasons.append('missing movement measurement')
    if all(r.get('movingFrames') for r in a+b):
        x,y=(statistics.median(r['movingFrames']['p95'] for r in rs) for rs in (a,b))
        metrics['movingP95']={'m12bMedian':x,'m12dMedian':y,'deltaPct':round((y/x-1)*100,1)}
        if y>x:reasons.append('movement p95 regressed in software test')
    if any(r['phases']['base']>2000 or r['phases']['relief']>2000 for r in b):reasons.append('1–2s startup target not met')
    if any(r['phases']['readyFrame']>r['phases']['deadline'] for r in b):reasons.append('nominal splash deadline missed')
    if any(r.get('rgbaBoot',0)==0 for r in b):reasons.append('RGBA staging mechanism did not exercise')
    if any(r.get('movingFrames',{}).get('gl') or r['gl'] or r['pageErrors'] for r in a+b):reasons.append('GL or page error')
if not d.get('exactHashes') or not d.get('exactPoseHashes'):reasons.append('exact texture/pose failure or incomplete')
if len(a)<3 or len(b)<3:reasons.append('fewer than three independent runs per route')
if d.get('gpu')!='native':reasons.append('software GPU; no device certification')
print(json.dumps({'promotion':'BLOCKED' if reasons else 'MANUAL REVIEW','metrics':metrics,'reasons':reasons,'runs':[len(a),len(b)]},indent=2))
sys.exit(bool(reasons))
