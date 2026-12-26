"""M12 lead-in: optional predecoded, static base cache feasibility only.
Never writes into app or SW; generated gzip files live only in scratch.
Pillow result previously matched Chrome GPU RGB in M9; Safari must be tested separately.
"""
import io,json,hashlib,gzip,sys,time
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]).resolve();out=Path(sys.argv[2]).resolve();out.mkdir(parents=True,exist_ok=True)
raw=(root/'img/fv4/base.webp').read_bytes();m=json.loads((root/'img/fv4/blocks.json').read_text())
result={'sourceBytes':len(raw),'sourceSha256':hashlib.sha256(raw).hexdigest(),'strips':[]}
rgb_hashes=[]
for i in range(2):
 a,n,b,k=m['pk']['base'][f'b{i}'];rb=np.array(Image.open(io.BytesIO(raw[a:a+n])).convert('RGB'))
 gray=np.array(Image.open(io.BytesIO(raw[b:b+k])).convert('RGB'))[:,:,0]
 rb[:,:,1]=np.where(rb[:,:,1]>127,255,np.minimum(gray,254))
 rgb_hashes.append(hashlib.sha256(rb.tobytes()).hexdigest())
 for j in range(4):
  rgba=np.zeros((512,2048,4),dtype=np.uint8);rgba[:,:,:3]=rb[j*512:(j+1)*512,:,:]
  buf=rgba.tobytes();t=time.monotonic();z=gzip.compress(buf,compresslevel=6,mtime=0)
  assert gzip.decompress(z)==buf;name=f'base-{i}-{j}.rgba.gz';(out/name).write_bytes(z)
  result['strips'].append({'file':name,'rawBytes':len(buf),'gzipBytes':len(z),'sha256':hashlib.sha256(buf).hexdigest(),'gzipSha256':hashlib.sha256(z).hexdigest(),'encodeMs':round((time.monotonic()-t)*1000,1)})
result['rgbHashes']=rgb_hashes;result['gzipBytes']=sum(x['gzipBytes'] for x in result['strips']);result['ratio']=result['gzipBytes']/len(raw)
result['note']='No runtime integration, no extra cache download, no user alpha. Lab only; browser decode parity and native memory/energy require validation.'
(out/'manifest.json').write_text(json.dumps(result,indent=2));print(json.dumps({k:v for k,v in result.items() if k!='strips'},indent=2))
