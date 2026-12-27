#!/usr/bin/env python3
"""Use previous exact Shader matrix, with previous balanced vs new candidate.
The second, aligned render is a review composite, not a browser screenshot."""
from pathlib import Path
import sys
HERE=Path(__file__).resolve().parent
old=HERE.parent/'m14-celestial/shader.py'
src=old.read_text().replace("directory/'night-light/js/fields.js'","directory/'night-balanced/js/fields.js'").replace("directory/'night-balanced/js/fields.js')\n    assert","directory/'night-premium/js/fields.js')\n    assert")
src=src.replace("assert s0['VS']==s1['VS'] and s0['FS'].replace('col*=1.-vec3(.57,.48,.31)*night;','col*=1.-vec3(.53,.45,.30)*night;')==s1['FS']", "assert s0['VS']==s1['VS'] and s0['FS'].replace('col*=1.-vec3(.57,.48,.31)*night;','col*=1.-vec3(.53,.45,.30)*night;').replace('mix(uLtP.z*.09,1.,night)','mix(uLtP.z*.09,1.065,night)')==s1['FS']")
src=src.replace("s1['FS'].replace('mix(uLtP.z*.09,1.,night)','mix(uLtP.z*.09,1.065,night)')", "s1['FS'].replace('vec3(.53,.45,.30)*night','vec3(.52,.44,.30)*night').replace('mix(uLtP.z*.09,1.065,night)','mix(uLtP.z*.09,1.085,night)')")
src=src.replace("'night-balanced',c","'night-premium',c").replace("'night-light',b","'night-balanced',b").replace("'night-light',on1","'night-balanced',on1").replace("'night-balanced',on2","'night-premium',on2")
# Add local band-limited relief gradient measurement in same night region
# using the lamp-off exposures, where no city emission contaminates detail.
src=src.replace("rows.append(row)", """if not lights and k==1:
                interior=night[1:-1,1:-1] & night[1:-1,2:] & night[2:,1:-1] & (yl[1:-1,1:-1]>12)
                def contrast(y):
                    q=np.hypot(y[1:-1,2:]-y[1:-1,1:-1],y[2:,1:-1]-y[1:-1,1:-1])
                    return float(q[interior].mean())
                row['nightGradientBase']=contrast(yl);row['nightGradientCandidate']=contrast(luma(img))
            rows.append(row)""")
src=src.replace("if __name__=='__main__':main()", "")
ns={'__name__':'quality_shader'};exec(compile(src,str(old),'exec'),ns)
if '--review-only' not in sys.argv:ns['main']()
# Same shader buffers at full 3x CSS resolution in a centered square, then
# measured physical image is composited on full-size background by review.py.
import math,numpy as np
from PIL import Image
directory=Path(sys.argv[1]);out=Path(sys.argv[2])
r=ns['Render'](1179)
base,hl=ns['decode'](directory/'control');r.texture(0,base,repeat=True);r.texture(3,hl,linear=True,mip=True,repeat=True)
for u in [1,2,4,5,6,7]:r.texture(u,np.zeros((1,1,4),np.uint8))
for v in ['control','integrated-review-only']:
    s=ns['shader_src'](directory/v/'js/fields.js');p=r.compile(s['VS'],s['FS'])
    for skin in ['b','g']:
        for name,lon,lat in [('america',-75.7,33),('europe',16,47)]:
            lo,la=map(math.radians,[lon,lat])
            params={'uBase':0,'uAt':1,'uTab':2,'uHL':3,'uPK':4,'uAt2':5,'uTab2':6,'uOB':7,
            'uC':[196.5,196.5],'uO':[0,0],'uR':393*.44,'uRot':[math.cos(lo),math.sin(lo),math.cos(la),math.sin(la)],
            'uH':1179,'uS':3,'uK':1,'uCv':1,'uLit':1,'uOcean':int(skin=='g'),'uGlow':[.3,.31,.35] if skin=='g' else [.102,.34,.56525],
            'uSel':-9,'uIgn':[-9,-9,-9,-9],'uIce':[-9,-9],'uPk':[0,0,1,0],'uHw':1,
            'uBro':1,'uNt':1,'uLt':1,'uLtP':[1,1.4,.45,.7],'uBk':0,'uCo':.5,'uSm':[1,0,1,0],
            'uAc':[.6,.4,1],'uAcD':[.3,.2,.6],'uAcL':[.8,.7,1],'uAcE':[.9,.8,1],'uAcS':[.4,.3,.7],'uFl':1}
            a=r.draw(p,params)
            assert np.count_nonzero(a[:,:,3]>250)>600000
            # GLSL emits premultiplied RGBA. Convert to straight alpha for
            # standalone Pillow composition; not a new runtime render pass.
            al=a[:,:,3:4].astype(np.float32)
            a[:,:,:3]=np.clip(np.rint(a[:,:,:3].astype(np.float32)*255/np.maximum(al,1)),0,255).astype(np.uint8)
            Image.fromarray(a,'RGBA').save(out/f'review-earth-{skin}-{name}-{v}.png')
r.close()
