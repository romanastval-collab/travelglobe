"""Conservative promotion gate: this software-only run never authorizes release."""
import json,statistics,sys
from pathlib import Path
p=Path(sys.argv[1])
def read(n):return json.loads((p/n).read_text())
screen=read('screen-results.json');pair=read('pair-results.json');confirm=read('confirm-results.json');adaptive=read('adaptive-results.json')
sky=read('sky-results.json');fault=read('partial-results.json')
out={};reasons=[]
def compare(key,A,B):
    data={}
    for m in ['w-fields','w-hl','w-end','m10-init-script']:
        a=[x['marks'][m] for x in A];b=[x['marks'][m] for x in B]
        data[m]={'control':a,'candidate':b,'controlMedian':statistics.median(a),'candidateMedian':statistics.median(b)}
        if m in ['w-fields','w-hl'] and max(b)>3000:reasons.append(f'{key}: {m} exceeds 3000ms')
        if m!='m10-init-script' and statistics.median(b)>statistics.median(a)+100:reasons.append(f'{key}: {m} slower median >100ms')
    out[key]=data
compare('cold M10 CPU vs M11 stream',[confirm[x]['cold'] for x in ('A1','A2')],[confirm[x]['cold'] for x in ('B1','B2')])
for key in ('installed-first','same-tab','offline'):
    compare(key,[pair[x][key] for x in ('A1','A2')],[pair[x][key] for x in ('B1','B2')])
rows=[x['cold'] for x in screen.values()]+[x['cold'] for x in confirm.values()]+[x['offline'] for x in pair.values()]+[adaptive['cold']['cold'],adaptive['installed']['offline'],fault['partial']['cold']]
for key in ('baseHash','heightHash'):
    if len({x.get(key) for x in rows})!=1 or None in {x.get(key) for x in rows}:reasons.append('Exact '+key+' fails')
poses=[[p['hash'] for p in x.get('poses',[])] for x in rows]
if any(x!=poses[0] or len(x)!=3 for x in poses):reasons.append('Exact pose hashes fail')
if any(x['gl'] or not x['ice'] or not x['ready'] for x in rows):reasons.append('Geometry readiness or GL error')
if any(x['estimatedPeakTextureBytes']>44750000 for x in rows):reasons.append('Estimated texture payload exceeds control')
assert sky['result']['exactCometFrames']==12 and sky['result']['exactStarFrames']==4
assert adaptive['installed']['offline']['cpuUploads']==0 and adaptive['installed']['resume']['ready']
assert fault['partial']['cold']['cpuUploads']==2 and fault['partial']['cold']['bootStrips']==4
out['adaptive']={'cold':{k:adaptive['cold']['cold']['marks'][k] for k in ('w-fields','w-hl','w-end')},'offline':{k:adaptive['installed']['offline']['marks'][k] for k in ('w-fields','w-hl','w-end')},'resume':adaptive['installed']['resume']}
reasons.extend(['Only one adaptive installed/offline run; route parity verified but speed not statistically established','Software SwiftShader; no physical iPhone/Mac, CPU memory, thermal/ICC or native FPS certification','Hard navigation new document init remains slow; retained resume is a separate scenario','Full deep zoom and release QA still required.'])
print(json.dumps({'promotion':'BLOCKED','timings':out,'exactTestRows':len(rows),'samePoseHashes':all(x==poses[0] and len(x)==3 for x in poses),'reasons':reasons},indent=2))
raise SystemExit(1)
