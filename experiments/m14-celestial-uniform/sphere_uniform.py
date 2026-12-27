#!/usr/bin/env python3
"""Actual shader at DPR3 in a centered sphere-only square, review images."""
from pathlib import Path
import sys,math,json,importlib.util
import numpy as np
from PIL import Image
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('shader_core',HERE.parent/'m14-celestial/shader.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
directory=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
r=m.Render(1179);base,hl=m.decode(directory/'control')
r.texture(0,base,repeat=True);r.texture(3,hl,linear=True,mip=True,repeat=True)
for u in [1,2,4,5,6,7]:r.texture(u,np.zeros((1,1,4),np.uint8))
progs=[]
for v in ['night-frost-guard','night-packed-uniform']:
    s=m.shader_src(directory/v/'js/fields.js');progs.append(r.compile(s['VS'],s['FS']))
rows=[]
for skin in ['b','g']:
  for frost in (0,1):
    for pose,lon,lat in [('america',-75.7,33),('europe',16,47)]:
        lo,la=map(math.radians,[lon,lat])
        params={'uBase':0,'uAt':1,'uTab':2,'uHL':3,'uPK':4,'uAt2':5,'uTab2':6,'uOB':7,
        'uC':[196.5,196.5],'uO':[0,0],'uR':393*.44,'uRot':[math.cos(lo),math.sin(lo),math.cos(la),math.sin(la)],
        'uH':1179,'uS':3,'uK':1,'uCv':1,'uLit':1,'uOcean':int(skin=='g'),'uGlow':[.3,.31,.35] if skin=='g' else [.102,.34,.56525],
        'uSel':-9,'uIgn':[-9,-9,-9,-9],'uIce':[-9,-9],'uPk':[0,0,1,0],'uHw':1,
        'uBro':1,'uNt':1,'uLt':1,'uLtP':[1,1.4,.45,.7],'uBk':0,'uCo':.5,'uSm':[1,0,1,0],'uFr':frost,
        'uAc':[.6,.4,1],'uAcD':[.3,.2,.6],'uAcL':[.8,.7,1],'uAcE':[.9,.8,1],'uAcS':[.4,.3,.7],'uFl':1}
        a=r.draw(progs[0],params);b=r.draw(progs[1],dict(params,uFr=[.57,.48,.31,1.] if frost else [.52,.44,.30,1.085]))
        assert a.shape==(1179,1179,4) and np.count_nonzero(a[:,:,3]>250)>600000 and np.array_equal(a,b)
        rows.append({'skin':skin,'pose':pose,'frost':bool(frost),'rawExact':True,'hash':m.sha(a.tobytes())})
r.close();(out/'sphere-uniform.json').write_text(json.dumps(rows,indent=2));print('1179 square DPR3 exact:',len(rows))
