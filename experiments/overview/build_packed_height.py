"""Lossless packed R/G/B elevations + original A ice for the isolated startup trial."""
from pathlib import Path
import numpy as np
from PIL import Image
import hashlib,json
ROOT=Path(__file__).resolve().parents[2]
src=ROOT/'img/hl6-2048.webp';ice=ROOT/'img/ice6.webp'
h=np.array(Image.open(src).convert('RGB'));a=np.array(Image.open(ice).convert('RGB'))[:,:,0]
rgba=np.concatenate([h,a[:,:,None]],axis=2)
assert rgba.shape==(1024,2048,4)
p=ROOT/'img/hl6-2048-packed-experiment.webp'
Image.fromarray(rgba).save(p,lossless=True,exact=True,method=6)
assert np.array_equal(rgba,np.array(Image.open(p).convert('RGBA')))
report={'original_bytes':src.stat().st_size+ice.stat().st_size,'packed_bytes':p.stat().st_size,
'exact_rgba_sha256':hashlib.sha256(rgba.tobytes()).hexdigest(),'packed_sha256':hashlib.sha256(p.read_bytes()).hexdigest(),
'nonzero_ice_texels':int(np.count_nonzero(a)),'warning':'Browser WebGL readback and Safari/iOS need independent verification; alpha preservation is not assumed.'}
(ROOT/'experiments/overview/packed-height-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
