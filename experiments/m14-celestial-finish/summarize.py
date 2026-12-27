#!/usr/bin/env python3
"""Compact software evidence; all raw JSON hashes retained."""
import sys,json,hashlib
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]);out=Path(sys.argv[2])
def read(job):
    files=sorted(root.glob(job+'-[0-9].json'));assert len(files)==4,(job,files)
    return [x for f in files for x in json.loads(f.read_text())['rows']]
motion=read('motion');fixed=read('fixed');sky=read('sky');halo=read('halo');occlusion=read('occlusion');combined=read('combined')
assert len(motion)==12 and sum(x['intervals']+1 for x in motion)==2100 and all(x['cacheExact'] for x in motion)
assert len(fixed)==288 and all(x['cacheExact'] for x in fixed)
assert len(sky)==192 and len(halo)==72 and all(x['prior']['alphaHash']==x['new']['alphaHash'] for x in halo)
assert len(occlusion)==32 and all(x['hiddenAndRestored'] for x in occlusion) and sum(x.get('skyExactPoses',0) for x in combined)==16 and sum(x.get('exact',False) for x in combined)==48
p,g=[json.loads((root/f'lighting-stress-{v}.json').read_text()) for v in ['night-premium','night-frost-guard']]
assert len(p['rows'])==len(g['rows'])==24
assert all(x['alphaExact'] and x['dayExact'] and not x['newClippedChannels'] for x in g['rows'])
assert all(b['fullExact'] for b in g['rows'] if 'frost' in b['scene'] or b['scene']=='mountains')
assert all(a['hashes'][1]==b['hashes'][1] for a,b in zip(p['rows'],g['rows']) if 'frost' not in b['scene'] and b['scene']!='mountains')
assert all(x['relativeContrastGainPercent']>=0 for x in g['cityContrastPairs'])
S=json.loads((root/'review-sphere.json').read_text());assert len(S)==4 and all(x['rawExact'] for x in S)
D=[x for x in sky if x['mode']=='D']
def gain(a,b):return round(100*(a/b-1),4)
anim=[]
for f in sorted(root.glob('animation-*.webp')):
    im=Image.open(f);assert im.size==(393,852) and im.n_frames>10
    for i in range(im.n_frames):im.seek(i);im.load()
    anim.append({'name':f.name,'frames':im.n_frames,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()})
assert len(anim)==6
e={'status':'software-visual-review-not-accepted','comet':{'sequences':12,'continuousPairsCacheExact':2100,'fixedPairsCacheExact':288,'fixedChangedVsM12k':sum(x['changed'] for x in fixed),'totalAlphaGainVsPriorPercent':gain(sum(x['new']['energy'] for x in motion),sum(x['old']['energy'] for x in motion)),'worstIncreasePeakNormalizedAdjacentAlphaStepPercentagePoints':round(100*max(x['new']['normalizedMaxStep']-x['old']['normalizedMaxStep'] for x in motion),4),'endpointHiddenAndNoRAF':True,'sameDimensionsAndCountedCalls':True,'primarySimulatedIntervals':[x['intervals'] for x in motion[:3]]},'sky':{'pairs':192,'changedD':sum(x['prior']['hash']!=x['new']['hash'] for x in sky),'alphaGainDVsPriorPercent':gain(sum(x['new']['energy'] for x in D),sum(x['prior']['energy'] for x in D)),'arcPositionsAndCallsExact':True,'guideExact':True,'invalidTransitionsRestored':32},'halo':{'pairs':72,'alphaExact':72,'changedD':sum(x['prior']['hash']!=x['new']['hash'] for x in halo),'sameCalls':True},'lighting':{'renderer':g['renderer'],'stressPairs':24,'previousNewClippedChannels':sum(x['newClippedChannels'] for x in p['rows']),'guardNewClippedChannels':sum(x['newClippedChannels'] for x in g['rows']),'frostExactBaseline':sum('frost' in x['scene'] or x['scene']=='mountains' for x in g['rows']),'dayExact':24,'alphaExact':24,'deepZoomExact':sum(x['fullExact'] for x in g['rows'] if x['k']>=2.4),'nonFrostExactPrior':sum('frost' not in x['scene'] and x['scene']!='mountains' for x in g['rows']),'cityContrastPairs':g['cityContrastPairs'],'DPR3SphereExactPrior':4,'additionalUniformSelections':2},'combined':{'skyExactPoses':16,'cometExactSamples':48},'animations':anim,'rawJsonSHA256':{f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(root.glob('*.json'))},'deviceAcceptance':False}
out.write_text(json.dumps(e,indent=2));print(json.dumps({k:v for k,v in e.items() if k not in ['rawJsonSHA256','animations']},indent=2))
