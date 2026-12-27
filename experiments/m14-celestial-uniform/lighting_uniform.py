#!/usr/bin/env python3
"""Actual shader and original texture size, synthetic selected-country bits.
No real user data, atlas, browser or hardware FPS/quality acceptance."""
from pathlib import Path
import sys,math,json,hashlib,importlib.util
import numpy as np
from PIL import Image
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('shader_core',HERE.parent/'m14-celestial/shader.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
directory=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(exist_ok=True,parents=True)
variant='night-frost-guard'
assert variant in ['night-premium','night-frost-guard']
base,hl=m.decode(directory/'control')
# Only test data: preserve the original country IDs, terrain, water and
# borders; mark a deterministic subset by the original unA bit layout.
source_sha=m.sha(base.tobytes());ids=base[:,:,0];test=base.copy()
test[:,:,3]=np.where(ids==0,0,np.where(ids%3==0,1,np.where(ids%3==1,2,4))).astype(np.uint8)
assert np.array_equal(test[:,:,:3],base[:,:,:3]) and np.any(test[:,:,3])
s0=m.shader_src(directory/'control/js/fields.js');s1=m.shader_src(directory/variant/'js/fields.js')
expected=s0['FS'].replace('col*=1.-vec3(.57,.48,.31)*night;','col*=1.-vec3(.52,.44,.30)*night;').replace('mix(uLtP.z*.09,1.,night)','mix(uLtP.z*.09,1.085,night)')
if variant=='night-frost-guard':expected=expected.replace('col*=1.-vec3(.52,.44,.30)*night;','col*=1.-(uFr>.5?vec3(.57,.48,.31):vec3(.52,.44,.30))*night;').replace('mix(uLtP.z*.09,1.085,night)','mix(uLtP.z*.09,uFr>.5?1.:1.085,night)')
assert s0['VS']==s1['VS'] and expected==s1['FS']
s2=m.shader_src(directory/'night-packed-uniform/js/fields.js')
assert s0['VS']==s2['VS']
expected2=expected.replace('uniform float uFr;','uniform vec4 uFr;').replace('col*=1.-(uFr>.5?vec3(.57,.48,.31):vec3(.52,.44,.30))*night;','col*=1.-uFr.xyz*night;').replace('mix(uLtP.z*.09,uFr>.5?1.:1.085,night)','mix(uLtP.z*.09,uFr.w,night)').replace('uFr>.5','uFr.w<1.04').replace('uFr<.5','uFr.w>1.04')
assert s2['FS']==expected2
# 768² standalone full shader, identical texture resolution to M12k.
r=m.Render(768);p=[r.compile(s['VS'],s['FS']) for s in [s0,s1,s2]]
r.texture(0,test,repeat=True);r.texture(3,hl,linear=True,mip=True,repeat=True)
for u in [1,2,4,5,6,7]:r.texture(u,np.zeros((1,1,4),np.uint8))
def smooth(a,b,x):t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
rows=[];city={};pairs=[]
def luma(x):return x[:,:,0]*.299+x[:,:,1]*.587+x[:,:,2]*.114
# One overview each over land-rich America, Europe and Asia, two zoom
# points close to the exact night fade boundary, with selected/visited/
# planned/ignored/frost states. All accents synthetic.
cases=[('visited',-75.7,33,1,0,0,0,1,1),('visited-off',-75.7,33,1,0,0,0,1,0),
('frost',16,47,1,0,1,0,1,1),('frost-off',16,47,1,0,1,0,1,0),
('plan',105,28,1,1,0,0,.7,1),('plan-off',105,28,1,1,0,0,.7,0),
('selected',16,47,1,0,0,1,.45,1),('selected-off',16,47,1,0,0,1,.45,0),
('zoom-near',16,47,1.9,0,0,1,1,1),('zoom-fade',16,47,2.38,0,0,1,1,1),('zoom-exact',16,47,2.4,0,0,1,1,1),('mountains',7.72,45.98,4,0,1,1,1,1)]
for skin in ['b','g']:
  for name,lon,lat,k,plan,frost,selected,strength,lights in cases:
    n=r.n;cx=cy=n/2;rad=n*.43*k;lo=math.radians(lon);la=math.radians(lat)
    # Choose ID from original base at controlled camera target; no personal
    # state, filename, account, storage or real selection is read.
    id0=int(ids[min(2047,int((90-lat)/180*2048)),min(4095,int((lon+180)/360*4096))])
    params={'uBase':0,'uAt':1,'uTab':2,'uHL':3,'uPK':4,'uAt2':5,'uTab2':6,'uOB':7,
        'uC':[cx,cy],'uO':[0,0],'uR':rad,'uRot':[math.cos(lo),math.sin(lo),math.cos(la),math.sin(la)],
        'uH':n,'uS':1,'uK':k,'uCv':1,'uLit':1,'uOcean':int(skin=='g'),'uGlow':[.3,.31,.35] if skin=='g' else [.102,.34,.56525],
        'uSel':id0 if selected and id0 else -9,'uIgn':[id0,-9,-9,-9] if selected and id0 else [-9,-9,-9,-9],'uIgA':.4 if selected else 0,'uIce':[-9,-9],'uPk':[0,0,1,0],'uHw':1,
        'uBro':1-smooth(7,11,k),'uNt':1-smooth(1.55,2.4,k),'uLt':lights,'uLtP':[1,1.4,.45,.7],
        'uBk':smooth(1.35,2.6,k),'uCo':.5+.5*smooth(1.4,3,k),'uSm':[1,0,1,0],'uP':plan,'uFr':frost,
        'uAc':[.6,.4,1],'uAcD':[.3,.2,.6],'uAcL':[.8,.7,1],'uAcE':[.9,.8,1],'uAcS':[.4,.3,.7],'uFl':strength}
    a,b=[r.draw(pr,params) for pr in p[:2]]
    c=r.draw(p[2],dict(params,uFr=[.57,.48,.31,1.] if frost else [.52,.44,.30,1.085]))
    assert np.array_equal(b,c),(skin,name,int(np.abs(b.astype(np.int16)-c.astype(np.int16)).max()),int(np.count_nonzero(b!=c)))
    mask=a[:,:,3]>250
    yy,xx=np.mgrid[0:n,0:n];qx=(xx+.5-cx)/rad;qy=-(yy+.5-cy)/rad;z=np.sqrt(np.maximum(0,1-qx*qx-qy*qy));term=.32*z+.947*(qy*.72-qx*.69)
    day=mask&(term>.33);nightmask=mask&(term<-.20)
    assert np.array_equal(a[:,:,3],b[:,:,3]) and np.array_equal(a[day],b[day])
    if k>=2.4 or (variant=='night-frost-guard' and frost):assert np.array_equal(a,b)
    delta=b[:,:,:3].astype(np.int16)-a[:,:,:3].astype(np.int16)
    row={'skin':skin,'scene':name,'k':k,'selectedId':id0 if selected else None,'packedExact':True,'packedHash':m.sha(c.tobytes()),'alphaExact':True,'dayExact':True,'fullExact':bool(np.array_equal(a,b)),'newClippedChannels':int(((b[:,:,:3]==255)&(a[:,:,:3]<255)).sum()),'maxDelta':int(delta.max()),'minDelta':int(delta.min()),'hashes':[m.sha(a.tobytes()),m.sha(b.tobytes())]}
    if variant=='night-frost-guard':assert row['newClippedChannels']==0,row
    rows.append(row)
    if k==1:
      key=name.removesuffix('-off')
      if lights:city[(skin,key)]=(luma(a),luma(b),nightmask)
      else:
        on_a,on_b,nm=city.pop((skin,key));off_a,off_b=luma(a),luma(b)
        sig0=on_a-off_a;sig1=on_b-off_b;mm=nm&(sig0>4)
        assert mm.any(),(skin,name)
        old=float((sig0[mm]/(off_a[mm]+1)).mean());new=float((sig1[mm]/(off_b[mm]+1)).mean())
        pairs.append({'skin':skin,'scene':key,'pixels':int(mm.sum()),'relativeContrastGainPercent':100*(new/old-1)})
    if name in ['visited','frost','plan','selected']:
      for tag,im in [('control',a),(variant,b),('night-packed-uniform',c)]:
        Image.fromarray(im,'RGBA').save(out/f'lighting-stress-{skin}-{name}-{tag}.png')
    print(skin,name,row['newClippedChannels'],flush=True)
r.close()
result={'status':'standalone-Mesa-not-browser-or-hardware','renderer':r.renderer,'baseSHA':source_sha,'syntheticBaseSHA':m.sha(test.tobytes()),'reliefSHA':m.sha(hl.tobytes()),'rows':rows,'cityContrastPairs':pairs}
(out/'lighting-uniform.json').write_text(json.dumps(result,indent=2))
print(json.dumps({'pairs':len(rows),'clipped':sum(x['newClippedChannels'] for x in rows),'minCityContrastGain':min(x['relativeContrastGainPercent'] for x in pairs),'maxCityContrastGain':max(x['relativeContrastGainPercent'] for x in pairs)}))
