import io,json,sys
from pathlib import Path
import numpy as np
from PIL import Image
root,out=map(Path,sys.argv[1:]);out.mkdir(parents=True,exist_ok=True)
raw=(root/'img/fv4/base.webp').read_bytes()
for i,e in enumerate(json.loads((root/'img/fv4/blocks.json').read_text())['pk']['base'].values()):
    a,n,b,k=e
    for kind,(start,length) in enumerate([(a,n),(b,k)]):
        img=np.array(Image.open(io.BytesIO(raw[start:start+length])).convert('RGBA'))
        (out/f'{i}-{kind}.rgba').write_bytes(img.tobytes())
