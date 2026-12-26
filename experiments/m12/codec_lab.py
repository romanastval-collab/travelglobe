"""Evaluate exact alternatives on the shipped base data (Pillow, not native browser)."""
import gzip, hashlib, io, json, sys, time
from pathlib import Path
import numpy as np
from PIL import Image
root=Path(sys.argv[1]); raw=(root/'img/fv4/base.webp').read_bytes()
blocks=json.loads((root/'img/fv4/blocks.json').read_text())['pk']['base']
totals={}; strips=[]
for half in range(2):
    a,n,b,k=blocks[f'b{half}']
    rgb=np.array(Image.open(io.BytesIO(raw[a:a+n])).convert('RGB'))
    gray=np.array(Image.open(io.BytesIO(raw[b:b+k])).convert('RGB'))[:,:,0]
    rgb[:,:,1]=np.where(rgb[:,:,1]>127,255,np.minimum(gray,254))
    for seq in range(4):
        x=rgb[seq*512:(seq+1)*512]
        rgba=np.zeros((512,2048,4),np.uint8);rgba[:,:,:3]=x
        planar=x.transpose(2,0,1).copy()
        delta=planar.copy();delta[:,:,1:]=planar[:,:,1:]-planar[:,:,:-1]
        record={'half':half,'stripe':seq,'rgbaSha256':hashlib.sha256(rgba.tobytes()).hexdigest(),'formats':{}}
        for name,data in [('rgba',rgba),('rgb',x),('planar',planar),('planar_delta',delta)]:
            src=data.tobytes();t=time.perf_counter();z=gzip.compress(src,compresslevel=6,mtime=0);enc=time.perf_counter()-t
            t=time.perf_counter();un=gzip.decompress(z)
            if name=='rgba': out=np.frombuffer(un,np.uint8).reshape(rgba.shape)[:,:,:3]
            elif name=='rgb':out=np.frombuffer(un,np.uint8).reshape(x.shape)
            else:
                p=np.frombuffer(un,np.uint8).reshape(planar.shape)
                if name=='planar_delta':p=np.cumsum(p,axis=2,dtype=np.uint8)
                out=p.transpose(1,2,0)
            assert np.array_equal(out,x)
            dec=time.perf_counter()-t
            r={'bytes':len(z),'encodeMs':round(enc*1000,2),'decodeMs':round(dec*1000,2)}
            record['formats'][name]=r
            q=totals.setdefault(name,{'bytes':0,'encodeMs':0,'decodeMs':0})
            for key in q:q[key]+=r[key]
        strips.append(record)
result={'sourceBytes':len(raw),'sourceSha256':hashlib.sha256(raw).hexdigest(),'stripCount':8,'totals':totals,'strips':strips,'scope':'Pillow + Python gzip, exact relative to this decode. Not browser performance.'}
print(json.dumps(result,indent=2))
