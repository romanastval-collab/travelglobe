# v327 (Роман: «Спорные земли — одно правило везде», В10 А «как у ООН»): точечная перекраска номеров стран (канал R) в полях глобуса
# по контурам data/geo 1:10m (там спорные земли уже «как у ООН»). Исходники старой печки полей (NE с прежним делением) в репозитории нет —
# поэтому не перепечка, а правка готовых блоков: в заданных областях суша без страны (R = 0) получает страну по data/geo, у Косово
# R Сербии → XK (250). Новая суша: отмывка G — уклон к свету bake_fv по высотам img/hl6.webp (R) + фрактальная фактура, квантили —
# как у соседней суши того же класса высот (см. DESIGN.md v327), озёра data/geo — G 255;
# B — линия берега/границы у изменённых пикселей, в блоках деталей (t_, l2_) ещё и знаковое расстояние до берега (q) там, где оно
# поменялось. RB — WebP без потерь (как было, сверка раскодированием), G перекодируется с потерями только в задетых блоках.
# Нетронутые файлы копируются байт в байт. Запуск (≈1 мин): python3 -I tools/relief/recolor_fv.py <старые поля> <выход> [качество G = 90] [набор областей]
# v347 (было v330 в ветке; Роман 19.12: «Крым давай считать Россией все таки», «Северный Кипр тоже не считать Кипр», «Сахара ок»): наборы областей —
# v327 (img/fv2 → img/fv3, на контурах data/geo v327) и v347 (img/fv3 → img/fv4, по умолчанию): Крым UA → RU, Северный Кипр CY → NCY
# (свой номер поля 251; чья она, решает DISPUTED_AS в js/fields.js — по решению Романа своя территория «Северный Кипр», XC), вся Западная Сахара MA → EH (западнее «стены» тоже).
# Перекраска идёт по data/geo, поэтому v327 на нынешних data/geo fv3 уже не повторит (Крым там теперь Россия)
import sys, io, os, shutil, json, glob, zlib, numpy as np
from PIL import Image, ImageDraw
R=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))+'/'
cat=json.load(open(R+'data/catalog.json'))['catalog']
NUM2ISO={k[1]:k[0] for k in cat}
NUM2ISO['NCY']='NCY'   # v347: Северный Кипр в data/geo — свой ключ NCY; в каталоге это XC '901' (Роман: «Отдельная территория»), связь — DISPUTED_AS
def rings(lod=2):
    q=json.load(open(R+'data/geo/index.json'))['lod'][str(lod)]['q']
    out={}
    for f in sorted(glob.glob(R+f'data/geo/c{lod}_*.json')):
        j=json.load(open(f))
        for cid,a in j.get('c',[]):
            a=np.cumsum(np.array(a,dtype=np.int64).reshape(-1,2),axis=0)/q
            out.setdefault(cid,[]).append(a)
    return out
def lakes(lod=2):
    q=json.load(open(R+'data/geo/index.json'))['lod'][str(lod)]['q']; out=[]
    for f in sorted(glob.glob(R+f'data/geo/c{lod}_*.json')):
        for mz,a in json.load(open(f)).get('lake',[]):
            out.append(np.cumsum(np.array(a,dtype=np.int64).reshape(-1,2),axis=0)/q)
    return out
def raster(rs, lon0, lat0, deg_w, deg_h, W, H, bbox=None):
    """XOR-fill rings into WxH mask; pixel (i,j) center at lon0+(i+.5)*deg_w/W"""
    m=np.zeros((H,W),bool)
    for a in rs:
        if bbox is not None:
            if a[:,0].max()<bbox[0] or a[:,0].min()>bbox[2] or a[:,1].max()<bbox[1] or a[:,1].min()>bbox[3]: continue
        x=(a[:,0]-lon0)/deg_w*W; y=(lat0-a[:,1])/deg_h*H
        if x.max()<-2 or x.min()>W+2 or y.max()<-2 or y.min()>H+2: continue
        im=Image.new('1',(W,H),0); ImageDraw.Draw(im).polygon([(float(u)-.5,float(v)-.5) for u,v in zip(x,y)],fill=1)
        m^=np.array(im)
    return m
SRC=sys.argv[1].rstrip('/')+'/'; OUT=sys.argv[2].rstrip('/')+'/'; os.makedirs(OUT,exist_ok=True)
B=json.load(open(SRC+'blocks.json'))
ids=json.load(open(R+'img/fields_ids.json')); ids.setdefault('XK',250); ids.setdefault('NCY',251); inv={v:k for k,v in ids.items()}
RS=rings(); LK=lakes()
geoN={NUM2ISO[c]:rr for c,rr in RS.items()}
# области: [имя, bbox lon0,lat0,lon1,lat1, вид]: hole — суша без страны (R=0) → страна по data/geo; re — R=старая страна → новая
REG327=[('Крым',(32.3,44.2,36.9,46.4),'hole',None),('Косово',(19.8,41.7,22.0,43.4),'re',('RS','XK')),
 ('Голаны',(35.5,32.5,36.1,33.5),'hole',None),('Кашмир, Аксайчин, Барахоти',(72,30,81,37.6),'hole',None),
 ('Аруначал-Прадеш',(91,26.4,98.2,29.7),'hole',None),('Южные Курилы',(145,43.2,149,46),'hole',None),
 ('Халаиб',(33,21.4,37.2,23.3),'hole',None),('Абьей',(27,8.8,29.8,11),'hole',None),('Сабах',(115,3.8,119.8,7.6),'hole',None),
 ('Илемский треугольник',(33.8,3.9,36.6,5.6),'hole',None),('Эссекибо',(-61.6,0.9,-56.4,8.7),'hole',None),
 ('Белиз (запад)',(-89.4,15.7,-87.7,18.6),'hole',None),('Французская Гвиана (юго-запад)',(-54.8,1.9,-53.4,4.1),'hole',None),
 ('Приднестровье',(28.4,46.4,30.3,48.2),'hole',None)]
REG330=[('Крым',(32.3,44.2,36.9,46.4),'re2',('UA','RU')),('Северный Кипр',(32.2,34.9,34.7,35.75),'re2',('CY','NCY')),
 ('Западная Сахара',(-17.5,20.5,-8.5,27.75),'re2',('MA','EH'))]
REG={'v327':REG327,'v330':REG330}[sys.argv[4] if len(sys.argv)>4 else 'v330']
def gblur(a,s,wrapx=False):  # гаусс по обеим осям (numpy; края — повтор, по x — по кругу для глобальной сетки)
    r=int(np.ceil(3*s)); k=np.exp(-np.arange(-r,r+1)**2/(2*s*s)); k/=k.sum()
    p=np.pad(a,((r,r),(0,0)),mode='edge'); a=sum(k[i]*p[i:i+a.shape[0]] for i in range(2*r+1))
    p=np.pad(a,((0,0),(r,r)),mode='wrap' if wrapx else 'edge'); return sum(k[i]*p[:,i:i+a.shape[1]] for i in range(2*r+1))
# v327 (2-я доработка): высоты hl6 (R, код V51 → метры, как в gen_hl6.dec), суша — max(h, 0) (без обрыва берег–дно, как в gen_hl6),
# лёгкое сглаживание σ 0,8 px против ступенек квантования кода V51 на равнинах
HZ=np.array(Image.open(R+'img/hl6.webp').convert('RGB'))[...,0].astype(np.float32)-128
HZ=gblur(np.maximum(HZ*np.abs(HZ)*np.where(HZ<0,11500./16384.,9000./16129.),0).astype(np.float32),.8,True)
def hlZ(lon,lat):  # бикубически (Catmull-Rom): уклоны непрерывны, без граней сетки 10 км на блоках деталей
    x=(lon+180)/360*4096-.5; y=(90-lat)/180*2048-.5
    x0=np.floor(x).astype(int); y0=np.floor(y).astype(int); fx=x-x0; fy=y-y0
    def w(t): return ((-.5*t+1)*t-.5)*t, (1.5*t-2.5)*t*t+1, ((-1.5*t+2)*t+.5)*t, (.5*t-.5)*t*t
    wx=w(fx); wy=w(fy); out=np.zeros(x.shape,np.float32)
    for j in range(4):
        yy=np.clip(y0+j-1,0,2047)
        out+=wy[j]*sum(wx[i]*HZ[yy,(x0+i-1)%4096] for i in range(4))
    return out
AZ=[(315,.55),(270,.20),(0,.15),(225,.10)]   # свет bake_fv (v313): СЗ .55, З .2, С .15, ЮЗ .1
def shadeZ(z,s,lat):  # уклон к свету, как bake_fv.shade (м/м); s — пикселей на градус, lat — широты строк
    z=gblur(z,.6); dy=111320./s; dx=(dy*np.cos(np.radians(np.clip(lat,-89.9,89.9))))[:,None]
    gx=np.gradient(z,axis=1)/dx; gy=-np.gradient(z,axis=0)/dy
    return sum(w_*(gx*np.sin(np.radians(a_))+gy*np.cos(np.radians(a_))) for a_,w_ in AZ)
def fterrain(shape,seed):  # мелкий рельеф, которого нет в 10-км сетке hl6: детерминированные «гребнистые» фрактальные высоты
    rng=np.random.default_rng(seed); z=np.zeros(shape,np.float32)   # (октавы σ 0,8…13 px, амплитуда ∝ √масштаба: мелкие гребни видны, как у соседей)
    for sg in (.8,1.6,3.2,6.4,12.8):
        o=gblur(rng.standard_normal(shape).astype(np.float32),sg); o/=max(1e-6,o.std()); z+=sg**.5*(1-np.abs(o))
    return z
HCL=(150.,450.,900.,1700.)   # классы высот: равнины < 150…450 м < холмы < 900…1700 м < горы (между — плавное смешение)
def hclass(h):
    t=np.clip((h-HCL[0])/(HCL[1]-HCL[0]),0,1); u=np.clip((h-HCL[2])/(HCL[3]-HCL[2]),0,1)
    return np.stack([1-t,t*(1-u),t*u])
def gfit(r,g):  # монотонная связь «уклон к свету → G» по соседям: медианы G в 32 квантильных корзинах r; остаток — фактура
    qs=np.quantile(r,np.linspace(0,1,33)); xs=[]; ys=[]
    for i in range(32):
        m=(r>=qs[i])&(r<=qs[i+1])
        if m.sum()>=20: xs.append(float(np.median(r[m]))); ys.append(float(np.median(g[m])))
    xs=np.array(xs); ys=np.array(ys); sgn=1. if np.corrcoef(xs,ys)[0,1]>=0 else -1.
    ys=sgn*pav(sgn*ys); res=g-np.interp(r,xs,ys)
    return xs,ys,float(np.std(res)),float(np.quantile(g,.005)),float(np.quantile(g,.995)),float(np.corrcoef(r,g)[0,1])
def pav(y):  # монотонная подгонка слиянием соседних нарушителей (PAV): без сдвига вверх, как дал бы накопленный максимум
    v=[[float(t),1] for t in y]; i=0
    while i<len(v)-1:
        if v[i][0]>v[i+1][0]:
            w=v[i][1]+v[i+1][1]; v[i]=[(v[i][0]*v[i][1]+v[i+1][0]*v[i+1][1])/w,w]; del v[i+1]; i=max(i-1,0)
        else: i+=1
    return np.array([t for t,w in v for _ in range(w)])
def sh(m,dy,dx,fill=False):
    o=np.full_like(m,fill); H,W=m.shape
    o[max(dy,0):H+min(dy,0),max(dx,0):W+min(dx,0)]=m[max(-dy,0):H+min(-dy,0),max(-dx,0):W+min(-dx,0)]; return o
def ero(m): return m&sh(m,1,0,True)&sh(m,-1,0,True)&sh(m,0,1,True)&sh(m,0,-1,True)
def dil(m,n=1):
    for _ in range(n): m=m|sh(m,1,0)|sh(m,-1,0)|sh(m,0,1)|sh(m,0,-1)
    return m
def edge(Rm):  # пиксель на смене номера (берег или граница), 4 соседа
    e=np.zeros(Rm.shape,bool)
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)): e|=(sh(Rm,dy,dx,-1)!=Rm)&(sh(Rm,dy,dx,-1)>=0)
    return e
RAD=9
OFF=[(dy,dx,np.hypot(dy,dx)) for dy in range(-RAD,RAD+1) for dx in range(-RAD,RAD+1) if 0<np.hypot(dy,dx)<=RAD]
def sdist(land):  # знаковое расстояние (тексели), + суша
    dw=np.full(land.shape,RAD+1.); dl=np.full(land.shape,RAD+1.)
    for dy,dx,d in OFF:
        s=sh(land,dy,dx,True); dl=np.where(land&~s,np.minimum(dl,d),dl)   # ближайшая вода для суши
        s2=sh(land,dy,dx,False); dw=np.where(~land&s2,np.minimum(dw,d),dw)
    return np.where(land,dl-.5,-(dw-.5))
def qenc(sd): return np.clip(np.round(15.5+1.75*sd),0,31).astype(np.uint8)
tiles=[]
for fn,keys in B['pk'].items():
    for key in keys:
        if fn=='base': tiles.append((fn,key,-180+180*int(key[1]),90.,180.,0))
        elif fn.startswith('t_'): x,y=map(int,key.split('_')); tiles.append((fn,key,-180+60*x,90-60*y,60.,1))
        else: x,y=map(int,key.split('_')); tiles.append((fn,key,-180+20*x,90-20*y,20.,1))
bbupd={}; report=[]; changedFiles=set(); newpk={}
for fn in B['pk']: newpk[fn]={}
bufs={fn:open(SRC+fn+'.webp','rb').read() for fn in B['pk']}
dec={}
for fn,key,lon0,lat0,deg,dt in tiles:
    N=2048; s=N/deg
    hit=[r for r in REG if not (r[1][2]<lon0 or r[1][0]>lon0+deg or r[1][3]<lat0-deg or r[1][1]>lat0)]
    e=B['pk'][fn][key]; buf=bufs[fn]; p0=buf[e[0]:e[0]+e[1]]; p1=buf[e[2]:e[2]+e[3]]
    if not hit: dec[(fn,key)]=(p0,p1,False,False); continue
    A=np.array(Image.open(io.BytesIO(p0)).convert('RGB')); G=np.array(Image.open(io.BytesIO(p1)).convert('L'))
    A0=A.copy(); G0=G.copy(); Rm=A[...,0].astype(np.int32)
    for name,bb,kind,arg in hit:
        x0=max(0,int((bb[0]-lon0)*s)-RAD-2); x1=min(N,int(np.ceil((bb[2]-lon0)*s))+RAD+2)
        y0=max(0,int((lat0-bb[3])*s)-RAD-2); y1=min(N,int(np.ceil((lat0-bb[1])*s))+RAD+2)
        if x1<=x0 or y1<=y0: continue
        W,H=x1-x0,y1-y0; blon=lon0+x0/s; blat=lat0-y0/s
        geo=np.zeros((H,W),np.int32)
        for iso,rr in geoN.items():
            m=raster(rr,blon,blat,W/s,H/s,W,H,bbox=(blon,blat-H/s,blon+W/s,blat))
            if m.any(): geo[m]=ids[iso]
        inb=np.zeros((H,W),bool); ix0=int((bb[0]-lon0)*s)-x0; ix1=int((bb[2]-lon0)*s)-x0; iy0=int((lat0-bb[3])*s)-y0; iy1=int((lat0-bb[1])*s)-y0
        inb[max(iy0,0):iy1,max(ix0,0):ix1]=True
        r=Rm[y0:y1,x0:x1]; g=G[y0:y1,x0:x1]
        if kind=='hole': bad=(r==0)&(geo>0)
        elif kind=='re2':
            # v347: и береговые пиксели (у data/geo там вода — берег полей и 1:10m расходится на 1–3 px): страна — ближайшая суша
            # data/geo; иначе на общем виде у Крыма и Северного Кипра оставалась кайма старой страны (заливалась с Украиной / Кипром)
            lab=geo.copy()
            for _ in range(16):
                z=lab==0
                if not z.any(): break
                for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
                    s_=sh(lab,dy,dx,0); m_=z&(s_>0); lab[m_]=s_[m_]; z&=~m_
            bad=(r==ids[arg[0]])&(lab==ids[arg[1]])
        else: bad=(r==ids[arg[0]])&(geo==ids[arg[1]])
        bad&=inb
        if kind!='re2': bad=dil(ero(bad))&bad   # без тонких полосок по берегу (несовпадение берега на 1 px)
        if not bad.any(): continue
        lk=raster(LK,blon,blat,W/s,H/s,W,H,bbox=(blon,blat-H/s,blon+W/s,blat))&bad if kind=='hole' else np.zeros_like(bad)
        oldR=r.copy(); oldland=(r>0)&(g<255)
        r[bad]=(lab if kind=='re2' else geo)[bad]
        if kind=='hole':
            # v327 (2-я доработка): отмывка новой суши — из высот hl6 тем же светом, что bake_fv (уклон к свету r), связь r → G и
            # разброс фактуры — по старой суше вокруг (±2,5°) отдельно для равнин, холмов и гор (смешение по высоте), обрезка по p0,5…p99,5 соседей
            P=int(2.5*s); ex0=max(0,x0-P); ex1=min(N,x1+P); ey0=max(0,y0-P); ey1=min(N,y1+P); EW,EH=ex1-ex0,ey1-ey0
            elon=lon0+(np.arange(ex0,ex1)+.5)/s; elat=lat0-(np.arange(ey0,ey1)+.5)/s
            z=hlZ(elon[None,:].repeat(EH,0),elat[:,None].repeat(EW,1)); rr=shadeZ(z,s,elat)
            eR=A0[ey0:ey1,ex0:ex1,0]; eG=G0[ey0:ey1,ex0:ex1].astype(np.float32)
            eb=np.zeros((EH,EW),bool); eb[y0-ey0:y1-ey0,x0-ex0:x1-ex0]=bad
            ref=(eR>0)&(eG<255)&~dil(eb,3)
            wc=hclass(z); cls=np.argmax(wc,0); fits=[]
            allf=gfit(rr[ref],eG[ref]) if ref.sum()>=1500 else None
            for c in range(3):
                m=ref&(cls==c); fits.append(gfit(rr[m],eG[m]) if m.sum()>=1500 else allf)
            if allf is None: fits=[([0.],[128.],3.,110.,150.,0.)]*3
            # мелкий рельеф: уклон к свету тем же светом от фрактальных высот; его доля — сколько разброса G соседей НЕ объясняет
            # уклон сетки hl6 (corr c → множитель √(1/c² − 1), не больше 4), по классам высот; на ровных равнинах он мал сам собой
            rf=shadeZ(fterrain((EH,EW),zlib.crc32(f'{fn}/{key}/{name}'.encode())),s,elat); rf/=max(1e-12,float(rf.std()))
            amp=np.zeros((EH,EW),np.float32)
            for c,f in enumerate(fits):
                m=ref&(cls==c); m=m if m.sum()>=1500 else ref
                cc=min(.95,max(.2,abs(f[5]))) if m.any() else .5
                amp+=wc[c]*(float(rr[m].std()) if m.any() else float(rr.std()))*min(4.,np.sqrt(1/cc**2-1))
            sgn=1. if allf is None or allf[5]>=0 else -1.   # базовый блок (старая отмывка) связан с этим светом обратно
            gn=sgn*(rr+amp*rf)
            # подгонка распределения: квантили новой суши → квантили соседей того же класса высот (уклон 10-км сетки hl6 у подножий
            # сдвигал среднее: южный склон Гималаев целиком светлый); узор (порядок) — от уклона и мелкого рельефа, яркость — как у соседей
            nb=np.zeros((EH,EW),bool); nb[y0-ey0:y1-ey0,x0-ex0:x1-ex0]=bad&~lk
            pq=np.linspace(0,1,65); gq=np.zeros_like(gn) if allf is not None and nb.any() else gn
            if gq is not gn: qa=(np.quantile(gn[nb],pq),np.quantile(eG[ref],pq))
            for c in range(3 if gq is not gn else 0):
                mn=nb&(cls==c); mr=ref&(cls==c)
                q=(np.quantile(gn[mn] if mn.sum()>=200 else gn[nb],pq),np.quantile(eG[mr],pq)) if mr.sum()>=1500 else qa
                gq+=wc[c]*np.interp(gn,q[0],q[1])
            if gq is gn: gq=128+np.clip(gn/max(1e-12,float(gn.std()))*6,-20,20)   # соседей нет — мягкая отмывка вокруг нейтрали
            gn=gq[y0-ey0:y1-ey0,x0-ex0:x1-ex0]
            g[bad]=np.clip(np.round(gn[bad]),1,254).astype(np.uint8); g[lk]=255
            nb_=ref&dil(eb,int(1.*s))   # соседи в пределах 1° — для сверки
            gs=lambda v: (int(np.median(v)),int(np.quantile(v,.9))) if v.size else (0,0)
            print('G',fn,key,name,'corr r~G соседей',[round(f[5],2) for f in fits],'новая суша med/p90',gs(g[bad&~lk]),'соседи ≤1°',gs(eG[nb_]),
                  'по классам (новая/соседи):',[(gs(g[bad&~lk&(cls[y0-ey0:y1-ey0,x0-ex0:x1-ex0]==c)]),gs(eG[nb_&(cls==c)])) for c in range(3)],flush=True)
        newland=(r>0)&(g<255)
        b=A[y0:y1,x0:x1,2].copy()
        near=dil(bad,1)
        eo=edge(np.where(oldland,oldR,0)); en=edge(np.where(newland,r,0))
        if dt==0:
            lv=int(np.median(b[eo&(b>0)])) if (eo&(b>0)).sum()>20 else 160
            nb=b.copy(); nb[near&en&~eo]=lv; nb[near&~en&eo]=0; nb[bad&~en]=0; nb[bad&en]=np.maximum(b[bad&en],lv)
        else:
            q=b>>3; ln=b&7
            so=sdist(oldland); sn=sdist(newland); qo=qenc(so); qn=qenc(sn)
            q2=np.where(qo!=qn,qn,q)
            ln2=ln.copy(); ln2[near&en&~eo]=4; ln2[near&~en&eo]=0; ln2[bad&~en]=0; ln2[bad&en]=np.maximum(ln[bad&en],4)
            nb=(q2.astype(np.uint8)<<3)|ln2.astype(np.uint8)
        A[y0:y1,x0:x1,2]=nb; A[y0:y1,x0:x1,0]=r.astype(np.uint8); G[y0:y1,x0:x1]=g
        for fi in np.unique(r[bad]):
            ys,xs=np.nonzero(bad&(r==fi))
            u0=(lon0+(x0+xs.min())/s)/360+.5; u1=(lon0+(x0+xs.max()+1)/s)/360+.5; v0=(90-(lat0-(y0+ys.min())/s))/180; v1=(90-(lat0-(y0+ys.max()+1)/s))/180
            o=bbupd.get(int(fi)); bbupd[int(fi)]=[u0,v0,u1,v1] if o is None else [min(o[0],u0),min(o[1],v0),max(o[2],u1),max(o[3],v1)]
        report.append((fn,key,name,int(bad.sum()),{inv[int(k)]:int((r[bad]==k).sum()) for k in np.unique(r[bad])}))
    chA=not np.array_equal(A,A0); chG=not np.array_equal(G,G0)
    if chA:
        bb_=io.BytesIO(); Image.fromarray(A).save(bb_,'WEBP',lossless=True,quality=100,method=6,exact=True); p0n=bb_.getvalue()
        assert np.array_equal(np.array(Image.open(io.BytesIO(p0n)).convert('RGB')),A)
    else: p0n=p0
    if chG:
        bb_=io.BytesIO(); Image.fromarray(G).save(bb_,'WEBP',quality=int(sys.argv[3]) if len(sys.argv)>3 else 90,method=6); p1n=bb_.getvalue()
        Gr=np.array(Image.open(io.BytesIO(p1n)).convert('L')).astype(int); same=(G==G0)
        print('G re-encode',fn,key,'size',len(p1),'→',len(p1n),'mean|Δ| unchanged',round(float(np.abs(Gr-G0)[same].mean()),3),'max',int(np.abs(Gr-G0)[same].max()))
    else: p1n=p1
    dec[(fn,key)]=(p0n,p1n,chA,chG)
for fn,keys in B['pk'].items():
    out=bytearray(); pk={}
    if not any(dec[(fn,k)][2] or dec[(fn,k)][3] for k in keys):
        shutil.copyfile(SRC+fn+'.webp',OUT+fn+'.webp'); continue
    for key,e in sorted(keys.items(), key=lambda kv: kv[1][0]):
        p0n,p1n,_,_=dec[(fn,key)]
        o0=len(out); out+=p0n; o1=len(out); out+=p1n; pk[key]=[o0,len(p0n),o1,len(p1n)]
    open(OUT+fn+'.webp','wb').write(out); B['pk'][fn]=pk; print('wrote',fn,len(bufs[fn]),'→',len(out))
for fi,b in bbupd.items():
    o=B['bb'].get(str(fi)); B['bb'][str(fi)]=[round(x,5) for x in (b if o is None else [min(o[0],b[0]),min(o[1],b[1]),max(o[2],b[2]),max(o[3],b[3])])]
json.dump(B,open(OUT+'blocks.json','w'),ensure_ascii=False,separators=(',',':'))
for r in report: print(r)
