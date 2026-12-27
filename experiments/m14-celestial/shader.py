#!/usr/bin/env python3
"""Mesa EGL/GLES isolated actual shader render with original base/relief bytes.
No app, browser, Metal, FPS, RSS or device acceptance. No runtime readback added."""
import ctypes as C,os,sys,json,subprocess,hashlib,io,math
from pathlib import Path
import numpy as np
from PIL import Image
os.environ.setdefault('EGL_PLATFORM','surfaceless');os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE','1')
E=C.CDLL('libEGL.so.1');G=C.CDLL('libGLESv2.so.2')
I=C.c_int;U=C.c_uint;F=C.c_float;P=C.c_void_p;S=C.c_char_p
def bind(lib,name,restype,*args):
    f=getattr(lib,name);f.restype=restype;f.argtypes=args;return f
def egl(name,r,*a):return bind(E,'egl'+name,r,*a)
def gl(name,r,*a):return bind(G,'gl'+name,r,*a)
def arr(xs):return (I*len(xs))(*xs)
def sha(b):return hashlib.sha256(b).hexdigest()
def shader_src(path):
    js="""const fs=require('fs');let s=fs.readFileSync(process.argv[1],'utf8');s=s.slice(0,s.indexOf('const FS_A =')).replace(/^import .*$/mg,'');process.stdout.write(new Function(s+'\\nreturn JSON.stringify({VS,FS})')());"""
    return json.loads(subprocess.check_output(['node','-e',js,str(path)]))
class Render:
    def __init__(self,n):
        self.n=n;d=self.d=egl('GetDisplay',P,P)(None);a=I();b=I()
        assert egl('Initialize',U,P,C.POINTER(I),C.POINTER(I))(d,C.byref(a),C.byref(b)),hex(E.eglGetError())
        assert egl('BindAPI',U,U)(0x30A0)
        config=P();num=I()
        # RGBA8, pbuffer, GLES2.
        assert egl('ChooseConfig',U,P,C.POINTER(I),C.POINTER(P),I,C.POINTER(I))(d,arr([0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3033,1,0x3040,4,0x3038]),C.byref(config),1,C.byref(num)) and num.value
        self.s=egl('CreatePbufferSurface',P,P,P,C.POINTER(I))(d,config,arr([0x3057,n,0x3056,n,0x3038]))
        self.ctx=egl('CreateContext',P,P,P,P,C.POINTER(I))(d,config,None,arr([0x3098,2,0x3038]))
        assert self.s and self.ctx and egl('MakeCurrent',U,P,P,P,P)(d,self.s,self.s,self.ctx),hex(E.eglGetError())
        self.renderer=gl('GetString',S,U)(0x1F01).decode();self.version=gl('GetString',S,U)(0x1F02).decode();self.driver=gl('GetString',S,U)(0x1F03).decode()
        gl('Viewport',None,I,I,I,I)(0,0,n,n)
        self.vertices=(F*8)(-1,-1,1,-1,-1,1,1,1)
        v=U();gl('GenBuffers',None,I,C.POINTER(U))(1,C.byref(v));gl('BindBuffer',None,U,U)(0x8892,v)
        gl('BufferData',None,U,C.c_ssize_t,P,U)(0x8892,C.sizeof(self.vertices),C.cast(self.vertices,P),0x88E4)
        gl('EnableVertexAttribArray',None,U)(0);gl('VertexAttribPointer',None,U,I,U,C.c_ubyte,I,P)(0,2,0x1406,0,0,None)
    def compile(self,vs,fs):
        def one(typ,src):
            sh=gl('CreateShader',U,U)(typ);src=S(src.encode());gl('ShaderSource',None,U,I,C.POINTER(S),C.POINTER(I))(sh,1,C.byref(src),None)
            gl('CompileShader',None,U)(sh);ok=I();gl('GetShaderiv',None,U,U,C.POINTER(I))(sh,0x8B81,C.byref(ok))
            if not ok.value:
                buf=C.create_string_buffer(32768);gl('GetShaderInfoLog',None,U,I,C.POINTER(I),P)(sh,len(buf),None,buf);raise RuntimeError(buf.value.decode())
            return sh
        pr=gl('CreateProgram',U)()
        for k,s in [(0x8B31,vs),(0x8B30,fs)]:gl('AttachShader',None,U,U)(pr,one(k,s))
        gl('BindAttribLocation',None,U,U,S)(pr,0,b'p');gl('LinkProgram',None,U)(pr)
        ok=I();gl('GetProgramiv',None,U,U,C.POINTER(I))(pr,0x8B82,C.byref(ok))
        if not ok.value:
            buf=C.create_string_buffer(32768);gl('GetProgramInfoLog',None,U,I,C.POINTER(I),P)(pr,len(buf),None,buf);raise RuntimeError(buf.value.decode())
        return pr
    def texture(self,unit,a,linear=False,mip=False,repeat=False):
        a=np.ascontiguousarray(a,np.uint8);h,w,_=a.shape;t=U()
        gl('GenTextures',None,I,C.POINTER(U))(1,C.byref(t));gl('ActiveTexture',None,U)(0x84C0+unit);gl('BindTexture',None,U,U)(0x0DE1,t)
        for k,v in [(0x2801,0x2703 if mip else 0x2601 if linear else 0x2600),(0x2800,0x2601 if linear else 0x2600),(0x2802,0x2901 if repeat else 0x812F),(0x2803,0x812F)]:
            gl('TexParameteri',None,U,U,I)(0x0DE1,k,v)
        gl('TexImage2D',None,U,I,I,I,I,I,U,U,P)(0x0DE1,0,0x1908,w,h,0,0x1908,0x1401,P(a.ctypes.data))
        if mip:gl('GenerateMipmap',None,U)(0x0DE1)
        assert G.glGetError()==0
    def draw(self,pr,params):
        gl('UseProgram',None,U)(pr)
        for k,v in params.items():
            loc=gl('GetUniformLocation',I,U,S)(pr,k.encode())
            if loc<0:continue
            if k in ['uBase','uAt','uTab','uHL','uPK','uAt2','uTab2','uOB']:gl('Uniform1i',None,I,I)(loc,v)
            else:
                x=v if isinstance(v,(tuple,list)) else [v];gl('Uniform'+str(len(x))+'f',None,I,*([F]*len(x)))(loc,*x)
        gl('ClearColor',None,F,F,F,F)(0,0,0,0);gl('Clear',None,U)(0x4000);gl('DrawArrays',None,U,I,I)(5,0,4)
        data=np.empty((self.n,self.n,4),np.uint8)
        gl('ReadPixels',None,I,I,I,I,U,U,P)(0,0,self.n,self.n,0x1908,0x1401,P(data.ctypes.data))
        assert G.glGetError()==0
        return data[::-1].copy()
    def close(self):
        egl('MakeCurrent',U,P,P,P,P)(self.d,None,None,None);egl('DestroyContext',U,P,P)(self.d,self.ctx);egl('DestroySurface',U,P,P)(self.d,self.s);egl('Terminate',U,P)(self.d)
def decode(root):
    # Same base merge as M12 CPU path, but Pillow libwebp rather than ImageBitmap.
    f=root/'img/fv4';blob=(f/'base.webp').read_bytes();meta=json.loads((f/'blocks.json').read_text())['pk']['base'];halves=[]
    for i in [0,1]:
        a,b,c,d=meta['b'+str(i)];rb=np.asarray(Image.open(io.BytesIO(blob[a:a+b])).convert('RGBA')).copy()
        gray=np.asarray(Image.open(io.BytesIO(blob[c:c+d])).convert('RGB'))[:,:,0]
        rb[:,:,1]=np.where(rb[:,:,1]>127,255,np.minimum(gray,254));rb[:,:,3]=0;halves.append(rb)
    base=np.concatenate(halves,axis=1);assert base.shape==(2048,4096,4)
    h=np.asarray(Image.open(root/'img/hl6-2048-packed-experiment.webp').convert('RGBA')).copy()
    assert h.shape==(1024,2048,4)
    return base,h
def main():
    directory=Path(sys.argv[1]);out=Path(sys.argv[2]);out.mkdir(parents=True,exist_ok=True)
    s0=shader_src(directory/'control/js/fields.js');s1=shader_src(directory/'night-light/js/fields.js');s2=shader_src(directory/'night-balanced/js/fields.js')
    assert s0['VS']==s1['VS'] and s0['FS'].replace('col*=1.-vec3(.57,.48,.31)*night;','col*=1.-vec3(.53,.45,.30)*night;')==s1['FS']
    assert s1['FS'].replace('mix(uLtP.z*.09,1.,night)','mix(uLtP.z*.09,1.065,night)')==s2['FS'] and s0['VS']==s2['VS']
    r=Render(768);print(r.renderer,r.version,flush=True)
    p=[r.compile(s['VS'],s['FS']) for s in [s0,s1,s2]];base,hl=decode(directory/'control')
    r.texture(0,base,repeat=True);r.texture(3,hl,linear=True,mip=True,repeat=True)
    for u in [1,2,4,5,6,7]:r.texture(u,np.zeros((1,1,4),np.uint8))
    def smooth(a,b,x):t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
    rows=[];city={};cityPairs=[]
    for skin in ['b','g']:
      for name,lon,lat,k,lit,lights in [('america',-75.7,33,1,1,1),('europe',16,47,1,1,1),('asia',105,28,1,1,1),('pacific',-165,-8,1,1,1),('ice',-42,73,1,1,1),('splash',16,47,1,.4,1),('europe-off',16,47,1,1,0),('america-off',-75.7,33,1,1,0),('asia-off',105,28,1,1,0),('ice-off',-42,73,1,1,0),('near',16,47,1.9,1,1),('zoom',7.72,45.98,4,1,1)]:
        n=r.n;cx=cy=n/2;rad=n*.43*k;lo=math.radians(lon);la=math.radians(lat)
        # Controlled standalone base-only scene; atlas and own LUT left inactive.
        params={'uBase':0,'uAt':1,'uTab':2,'uHL':3,'uPK':4,'uAt2':5,'uTab2':6,'uOB':7,
            'uC':[cx,cy],'uO':[0,0],'uR':rad,'uRot':[math.cos(lo),math.sin(lo),math.cos(la),math.sin(la)],
            'uH':n,'uS':1,'uK':k,'uCv':1,'uLit':lit,'uOcean':int(skin=='g'),'uGlow':[.3,.31,.35] if skin=='g' else [.102,.34,.56525],
            'uSel':-9,'uIgn':[-9,-9,-9,-9],'uIce':[-9,-9],'uPk':[0,0,1,0],'uHw':1,
            'uBro':1-smooth(7,11,k),'uNt':1-smooth(1.55,2.4,k),'uLt':lights,'uLtP':[1,1.4,.45,.7],
            'uBk':smooth(1.35,2.6,k),'uCo':.5+.5*smooth(1.4,3,k),'uSm':[1,0,1,0],
            'uAc':[.6,.4,1],'uAcD':[.3,.2,.6],'uAcL':[.8,.7,1],'uAcE':[.9,.8,1],'uAcS':[.4,.3,.7],'uFl':1}
        a,b,c=[r.draw(pr,params) for pr in p]
        mask=a[:,:,3]>250;assert mask.sum()>1000 and a[:,:,:3].max()>30
        yy,xx=np.mgrid[0:n,0:n];qx=(xx+.5-cx)/rad;qy=-(yy+.5-cy)/rad;z=np.sqrt(np.maximum(0,1-qx*qx-qy*qy));term=.32*z+.947*(qy*.72-qx*.69)
        day=mask&(term>.33);night=mask&(term<-.20)
        def luma(x):return x[:,:,0]*.299+x[:,:,1]*.587+x[:,:,2]*.114
        yl=luma(a)
        for tag,img in [('night-light',b),('night-balanced',c)]:
            delta=img[:,:,:3].astype(np.int16)-a[:,:,:3].astype(np.int16)
            assert np.array_equal(a[:,:,3],img[:,:,3])
            if k>=2.4:assert np.array_equal(a,img)
            else:assert np.any(delta) and delta.min()>=-1,(skin,name,tag,delta.min())
            assert np.array_equal(a[day],img[day]),(skin,name,tag)
            dv=luma(img)-yl
            row=dict(variant=tag,skin=skin,scene=name,pose=[lon,lat,k],lit=lit,cityLights=bool(lights),hash=[sha(a.tobytes()),sha(img.tobytes())],changed=int(np.any(delta!=0,axis=2).sum()),alphaExact=True,dayExact=True,meanNightLumaDelta=round(float(dv[night].mean()),4) if night.any() else None,maxChannelDelta=int(delta.max()),unchangedZoom=bool(np.array_equal(a,img)),dimensions=[n,n],newClippedChannels=int(((img[:,:,:3]==255)&(a[:,:,:3]<255)).sum()))
            rows.append(row)
        name0=name.removesuffix('-off')
        if name0 in ['europe','america','asia','ice']:
            city[(skin,name)]=[yl,luma(b),luma(c),night]
        if name.endswith('-off'):
            on0,on1,on2,night0=city.pop((skin,name0));off0,off1,off2,_=city.pop((skin,name))
            signal0=on0-off0;mask=night0&(signal0>4)
            assert mask.any(),(skin,name)
            for tag,on,off in [('night-light',on1,off1),('night-balanced',on2,off2)]:
                sig=on-off
                cityPairs.append({'variant':tag,'skin':skin,'scene':name0,'pixels':int(mask.sum()),'meanSignalBase':float(signal0[mask].mean()),'meanSignalCandidate':float(sig[mask].mean()),'meanRelativeContrastBase':float((signal0[mask]/(off0[mask]+1)).mean()),'meanRelativeContrastCandidate':float((sig[mask]/(off[mask]+1)).mean())})
        if name in ['america','europe','near','zoom']:
            for tag,img in [('control',a),('night-light',b),('night-balanced',c)]:
                Image.fromarray(img,'RGBA').save(out/f'lighting-{skin}-{name}-{tag}.png')
    result={'status':'standalone-Mesa-software-shader-not-browser-not-acceptance','renderer':r.renderer,'version':r.version,'compiledLinked':3,'originalAssetHashes':{'base':sha(base.tobytes()),'packedHeight':sha(hl.tobytes())},'sourceDiffOnlyNightConstants':True,'rows':rows,'citySignalPairs':cityPairs}
    (out/'shader.json').write_text(json.dumps(result,indent=2));r.close();print(json.dumps({'count':len(rows),'changed':sum(x['changed']>0 for x in rows),'dayExact':sum(x['dayExact'] for x in rows),'maxChannelDelta':max(x['maxChannelDelta'] for x in rows)},indent=2))
if __name__=='__main__':main()
