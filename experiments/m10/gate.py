"""Conservative promotion gate, not software-device certification."""
import json,sys,statistics
from pathlib import Path
if len(sys.argv)<3:raise SystemExit('usage: gate.py PAIR_JSON COLD_JSON [VISUAL_JSON]')
pairs=json.loads(Path(sys.argv[1]).read_text());cold=json.loads(Path(sys.argv[2]).read_text())
errors=[];out={}
for scenario,rows in [('installed-first',pairs),('same-tab',pairs),('offline',pairs),('cold',cold)]:
    A=[x[scenario] for x in rows.values() if x['variant']=='control' and scenario in x]
    B=[x[scenario] for x in rows.values() if x['variant']!='control' and scenario in x]
    if len(A)<2 or len(B)<2:errors.append(scenario+': insufficient independent pairs');continue
    data={}
    for mark in ('w-fields','w-hl','w-end','m10-init-script'):
        a=[x['marks'][mark] for x in A];b=[x['marks'][mark] for x in B]
        data[mark]={'control':a,'candidate':b,'controlMedian':statistics.median(a),'candidateMedian':statistics.median(b)}
        if mark in ('w-fields','w-hl') and max(b)>3000:errors.append(f'{scenario} {mark}: candidate exceeds 3000ms')
        if mark in ('w-fields','w-hl','w-end') and statistics.median(b)>statistics.median(a)+100:errors.append(f'{scenario} {mark}: candidate median regresses by >100ms')
    if scenario in ('offline','cold'):
        for k in ('baseHash','heightHash'):
            h=[x.get(k) for x in A+B]
            if len(set(h))!=1 or None in h:errors.append(scenario+': texture hash differs '+k)
        h=[[p['hash'] for p in x.get('poses',[])] for x in A+B]
        data['samePoseHashes']=all(x==h[0] and len(x)==3 for x in h)
        if not data['samePoseHashes']:errors.append(scenario+': raw renderer pixels differ')
    pA=[x['estimatedPeakTextureBytes'] for x in A];pB=[x['estimatedPeakTextureBytes'] for x in B]
    data['estimatedGPUTexturePeakBytes']={'control':pA,'candidate':pB}
    if max(pB)>max(pA):errors.append(scenario+': estimated texture peak increases')
    if any(x['gl'] or not x['ready'] or not x['ice'] for x in A+B):errors.append(scenario+': readiness/GL error')
    if any('SwiftShader' in x.get('renderer','') for x in A+B):errors.append(scenario+': software renderer is not device certification')
    out[scenario]=data
if len(sys.argv)>3:
    v=json.loads(Path(sys.argv[3]).read_text());d=v.get('dark',{});vf=d.get('perf',[])
    if not vf or any(x['frame']['n']<120 for x in vf):errors.append('Visual native fixed-quality timing samples insufficient')
    else:
        for x in vf:
            if x['variant']=='D' and (x['frame']['p95']>18.5 or x['frame']['over50']>0):errors.append('Visual candidate exceeds frame gate')
    if len(d.get('comets',{}))!=3 or 'alps' not in d.get('scenes',{}):errors.append('Visual deep-zoom scenario incomplete')
else:errors.append('Visual native performance not verified')
errors.append('Physical iPhone/Mac interaction/thermal and worker CPU memory/ICC exactness still require verification. Release QA required.')
print(json.dumps({'promotion':'BLOCKED','timings':out,'reasons':errors},indent=2))
raise SystemExit(1)
