#!/usr/bin/env python3
from pathlib import Path
import sys,json,hashlib
d=Path(sys.argv[1]);out=Path(sys.argv[2])
def read(name):return json.loads((d/name).read_text())
names=['lighting-uniform.json','sphere-uniform.json','uniform-probe.json','sky-transitions.json']
light,sphere,uniform,sky=map(read,names)
assert len(light['rows'])==24 and all(x['packedExact'] and x['dayExact'] and x['alphaExact'] and x['newClippedChannels']==0 and x['packedHash']==x['hashes'][1] for x in light['rows'])
assert len(sphere)==8 and all(x['rawExact'] for x in sphere)
assert len(uniform)==8 and sum(x['states'] for x in uniform)==64
assert len(sky['rows'])==108 and len(sky['occlusion'])==32
assert all(x['safe']=={'active':False,'hidden':True,'pending':0,'extraClears':0} for x in sky['rows'])
assert all(x['restoredExactly'] for x in sky['occlusion'])
r={'status':'software-tested-not-accepted','builds':[read(p.name) for p in sorted(d.glob('build-*.json'))],
 'lighting':{'renderer':light['renderer'],'originalBaseSHA':light['baseSHA'],'syntheticBaseSHA':light['syntheticBaseSHA'],'reliefSHA':light['reliefSHA'],'pairs':light['rows'],'cityContrastPairs':light['cityContrastPairs'],'DPR3SpherePairs':sphere},
 'uniformCache':uniform,
 'sky':{'cometTransitionPairs':len(sky['rows']),'exactBefore':len(sky['rows']),'suppressedStaleFrames':len(sky['rows']),'glintAndFieldExactReturns':len(sky['occlusion']),'viewports':sorted(set(tuple(x['cfg']) for x in sky['rows'])),'paths':sorted(set(x['path'] for x in sky['rows'])),'reasons':sorted(set(x['reason'] for x in sky['rows'])),'occlusion':sky['occlusion']},
 'rawSHA256':{n:hashlib.sha256((d/n).read_bytes()).hexdigest() for n in names}}
assert len(r['builds'])==5 and all(x['verified']==248 for x in r['builds'])
out.write_text(json.dumps(r,indent=2)+'\n')
