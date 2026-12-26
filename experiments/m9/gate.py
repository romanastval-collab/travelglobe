"""Conservative promotion gate. Software timings are diagnostics, not release approval."""
import json,sys,statistics
from pathlib import Path
if len(sys.argv)<2:raise SystemExit('usage: gate.py PAIR_JSON [COLD_JSON]')
pairs=json.loads(Path(sys.argv[1]).read_text())
cold=json.loads(Path(sys.argv[2]).read_text()) if len(sys.argv)>2 else {}
errors=[];output={}
for scenario,rows in [('installed-first',pairs),('same-tab',pairs),('offline',pairs),('cold',cold)]:
    A=[x[scenario] for x in rows.values() if not x['candidate'] and scenario in x]
    B=[x[scenario] for x in rows.values() if x['candidate'] and scenario in x]
    if len(A)<2 or len(B)<2:
        errors.append(scenario+': insufficient independent pairs');continue
    data={}
    for mark in ('w-fields','w-hl','w-end','m9-init-script'):
        a=[x['marks'][mark] for x in A];b=[x['marks'][mark] for x in B]
        data[mark]={'control':a,'candidate':b,'controlMedian':statistics.median(a),'candidateMedian':statistics.median(b)}
        if mark in ('w-fields','w-hl') and max(b)>3000:errors.append(f'{scenario} {mark}: candidate exceeds 3000ms')
        if mark in ('w-fields','w-hl','w-end') and statistics.median(b)>statistics.median(a)+100:
            errors.append(f'{scenario} {mark}: candidate median regresses by >100ms')
    data['shaderMs']={'control':[x['shaderMs'] for x in A],'candidate':[x['shaderMs'] for x in B]}
    expected=([x.get('baseHash') for x in A+B],[x.get('heightHash') for x in A+B])
    if scenario in ('offline','cold'):
        if any(len(set(xs))!=1 or None in xs for xs in expected):errors.append(scenario+': GPU texture hash not identical')
        hashes=[[p['hash'] for p in x.get('poses',[])] for x in A+B]
        data['samePoseHashes']=all(h==hashes[0] and len(h)==3 for h in hashes)
        if not data['samePoseHashes']:errors.append(scenario+': raw renderer pixels differ')
    if any('SwiftShader' in x.get('renderer','') for x in A+B):errors.append(scenario+': software renderer is not device certification')
    if any(x['gl'] or not x['ready'] or not x['ice'] for x in A+B):errors.append(scenario+': GL readiness/error')
    output[scenario]=data
# Phase M8's native physical-device frame/memory gate is independent
# and mandatory. This diagnostic can never authorize Main automatically.
errors.append('Physical iPhone/Mac interaction/thermal and release QA still required.')
print(json.dumps({'promotion':'BLOCKED','timings':output,'reasons':errors},indent=2))
raise SystemExit(1)
