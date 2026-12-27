#!/usr/bin/env python3
"""Compact auditable software-only evidence; raw raster and shader JSON retained."""
import sys,json,hashlib
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]);out=Path(sys.argv[2])
def sha(b):return hashlib.sha256(b).hexdigest()
raw=[json.loads(p.read_text()) for p in sorted(root.glob('raster-*.json'))];assert len(raw)==12
counts={k:sum(a['summary'][k] for a in raw) for k in raw[0]['summary']}
assert counts['cometFrames']==288 and counts['cacheExact']==288 and counts['skyFrames']==192 and counts['haloPairs']==72 and counts['haloExact']==72
def gain(xs,a,b):return round(100*(sum(x[b] for x in xs)/sum(x[a] for x in xs)-1),4)
co=[x for a in raw for x in a['comet'] if x['mode']=='D']
sk=[x for a in raw for x in a['skyRows'] if x['mode']=='D']
ha=[x for a in raw for x in a['halo'] if x['mode']=='D']
shader=json.loads((root/'shader.json').read_text())
s=[x for x in shader['rows'] if x['variant']=='night-premium'];c=[x for x in shader['citySignalPairs'] if x['variant']=='night-premium']
contrast=[round(100*(x['meanRelativeContrastCandidate']/x['meanRelativeContrastBase']-1),4) for x in c]
grad=[round(100*(x['nightGradientCandidate']/x['nightGradientBase']-1),4) for x in s if 'nightGradientBase' in x]
assert len(s)==24 and len(c)==8 and len(grad)==8 and min(contrast)>0 and min(grad)>0 and all(x['dayExact'] and x['alphaExact'] and x['newClippedChannels']==0 for x in s)
assert all(x['unchangedZoom'] for x in s if x['pose'][2]>=2.4)
pictures=[]
for skin in ['b','g']:
    for pose in ['america','europe']:
        a,b=[np.asarray(Image.open(root/f'review-earth-{skin}-{pose}-{v}.png')) for v in ['control','integrated-review-only']]
        assert a.shape==b.shape==(1179,1179,4) and np.array_equal(a[:,:,3],b[:,:,3])
        mask=a[:,:,3]>250
        yy,xx=np.mgrid[0:1179,0:1179];qx=(xx+.5-589.5)/(393*.44*3);qy=-(yy+.5-589.5)/(393*.44*3);z=np.sqrt(np.maximum(0,1-qx*qx-qy*qy));term=.32*z+.947*(qy*.72-qx*.69)
        day=mask&(term>.33)
        assert np.array_equal(a[day],b[day]) and a[mask,:3].mean()>20 and b[mask,:3].mean()>20
        pictures.append({'skin':skin,'pose':pose,'buffer':[1179,1179],'alphaExact':True,'dayExact':True,'hash':[sha(a.tobytes()),sha(b.tobytes())]})
hashes={p.name:sha(p.read_bytes()) for p in sorted(root.glob('*.json'))}
e={'status':'software-visual-candidates-not-accepted','counts':counts,'DCometAlphaGainPercent':gain(co,'baseEnergy','tailEnergy'),'DSkyAlphaGainPercent':gain(sk,'baseEnergy','depthEnergy'),'DHaloAlphaGainPercent':round(100*(sum(x['density']['energy'] for x in ha)/sum(x['base']['energy'] for x in ha)-1),4),'shader':{'backend':shader['renderer'],'pairs':len(s),'dayExact':len(s),'alphaExact':len(s),'deepZoomExact':sum(x['unchangedZoom'] for x in s),'newClippedChannels':sum(x['newClippedChannels'] for x in s),'maxChannelDelta':max(x['maxChannelDelta'] for x in s),'cityRelativeContrastGainPercent':contrast,'nightLumaLocalGradientGainPercent':grad,'originalAssetHashes':shader['originalAssetHashes']},'alignedReviewDPR3SphereOnly':pictures,'rawJsonSHA256':hashes,'deviceAcceptance':False}
out.write_text(json.dumps(e,indent=2));print(json.dumps({k:v for k,v in e.items() if k not in ['rawJsonSHA256','alignedReviewDPR3SphereOnly']},indent=2))
