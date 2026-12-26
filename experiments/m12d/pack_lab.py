"""Lossless RGB pack feasibility; decode the existing file, never recreate geography."""
import io,json,hashlib,sys,time
from pathlib import Path
import numpy as np
from PIL import Image
P=Path(sys.argv[1]).resolve(); out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
data=(P/'img/fv4/base.webp').read_bytes();meta=json.loads((P/'img/fv4/blocks.json').read_text())
r={'originalBytes':len(data),'sourceSha256':hashlib.sha256(data).hexdigest(),'halves':[]}
for i in range(2):
 t=time.monotonic(); a,b,c,d=meta['pk']['base']['b'+str(i)]
 rb=np.asarray(Image.open(io.BytesIO(data[a:a+b])).convert('RGB')).copy()
 gray=np.asarray(Image.open(io.BytesIO(data[c:c+d])).convert('RGB'))[:,:,0]
 rb[:,:,1]=np.where(rb[:,:,1]>127,255,np.minimum(gray,254))
 p=out/f'b{i}.webp';Image.fromarray(rb).save(p,format='WEBP',lossless=True,method=6,exact=True)
 dec=np.asarray(Image.open(p).convert('RGB'));assert np.array_equal(dec,rb)
 r['halves'].append({'half':i,'originalBytes':b+d,'packedBytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'rgbSha256':hashlib.sha256(rb.tobytes()).hexdigest(),'seconds':round(time.monotonic()-t,2)})
 print(r['halves'][-1],flush=True)
r['combinedBytes']=sum(x['packedBytes'] for x in r['halves']);r['networkDeltaPct']=round((r['combinedBytes']/len(data)-1)*100,1)
(out/'pack-results.json').write_text(json.dumps(r,indent=2));print(r)
