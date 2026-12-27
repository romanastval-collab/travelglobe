#!/usr/bin/env python3
"""Visual model from real archived M12k captures and existing CSS curves.
Intermediate frames are composited estimates, not live browser screenshots or
hardware timings. No invented globe, paths, stars from image generators."""
import argparse,hashlib,io,json,math,re,zipfile
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont
from splash_candidates import MANIFEST,REL,transform,sha
BG=np.array([4,5,8],dtype=np.float32)
COLORS={'control':'A · текущая','silk':'B · Шёлк','horizon':'C · Горизонт'}
# Original durations from still388 + rim395, fixed for all variants.
CURVES={
 'control':{'base':(.36,.02,.4,1),'veil':(.38,0,.36,1),'glints':(.42,0,.58,1),'word':(.42,0,.35,1),'ui':(.26,.01,.3,1),'stops':[.18,.57,.97,1.41],'a':[1,.95,.62,0]},
 'silk':{'base':(.28,.04,.42,1),'veil':(.30,.02,.41,1),'glints':(.30,.04,.40,1),'word':(.30,.02,.32,1),'ui':(.30,.02,.36,1),'stops':[.18,.55,.96,1.41],'a':[1,.87,.45,0]},
 'horizon':{'base':(.43,.02,.30,1),'veil':(.38,.02,.29,1),'glints':(.23,.04,.31,1),'word':(.36,.02,.35,1),'ui':(.24,.02,.32,1),'stops':[.23,.60,.99,1.41],'a':[1,.97,.70,0]}}
def bezier(x,c):
    if x<=0:return 0.
    if x>=1:return 1.
    x1,y1,x2,y2=c;lo,hi=0.,1.
    def p(t,a,b):return 3*(1-t)**2*t*a+3*(1-t)*t*t*b+t**3
    for _ in range(32):
      t=(lo+hi)/2
      if p(t,x1,x2)<x:lo=t
      else:hi=t
    return p((lo+hi)/2,y1,y2)
def ramp(t,delay,duration,c):return bezier((t-delay)/duration,c)
def curves(t,variant):
    c=CURVES[variant]
    return {'base':1-ramp(t,1800,975,c['base']),'veil':1-ramp(t,1980,1120,c['veil']),'glints':ramp(t,1300,900,c['glints']),'word':1-ramp(t,1500,700,c['word']),'ui':ramp(t,3100,400,c['ui'])}
def archive(path):
    with zipfile.ZipFile(path) as z:
      root=next(n[:-len('/splash.png')] for n in z.namelist() if n.startswith('run-2/M14b-control-') and n.endswith('/splash.png'))
      report=json.loads(z.read(root+'/report.json'))
      files={k:z.read(root+'/'+v) for k,v in {'first':'splash.png','final':'scenes/01-black-overview.png'}.items()}
      cap=next(x for x in report['scenes']['captures'] if x['file']=='scenes/01-black-overview.png')
      assert cap['sha256']==sha(files['final']) and cap['state']['step']==1 and cap['state']['buffer']==[1179,2556] and cap['state']['ready'] is True
      images={k:Image.open(io.BytesIO(v)).convert('RGB') for k,v in files.items()}
      assert all(x.size==(1179,2556) for x in images.values())
      return images,{'archiveRoot':root,'hashes':{k:sha(v) for k,v in files.items()},'finalState':{k:cap['state'][k] for k in ('pose','step','ready','buffer','sky')}}
class Model:
    def __init__(self,images,w=393):
      self.w=w;self.h=round(w*2556/1179);self.images={k:im.resize((w,self.h),Image.Resampling.LANCZOS) for k,im in images.items()}
      self.first=np.asarray(self.images['first']).astype(np.float32);self.final=np.asarray(self.images['final']).astype(np.float32)
      # Logo mask extracted from the actual first frame. Preserve its exact raster;
      # only approximate its opacity when fading in the visual model.
      mask=np.clip((self.first[:,:,0]-BG[0])/(242-BG[0]),0,1)
      self.logo=mask[:,:,None]
      self.logoRGB=np.array([242,244,248],dtype=np.float32)
      # Only UI zones: backdrop estimated from neighboring dark sky for the
      # TOPO/BOTTOM UI reveal. No masking anywhere in the globe or terrain.
      self.sky=self.final.copy();top=round(self.h*.105);bottom=round(self.h*.895)
      self.sky[:top,:,:]=np.median(self.final[top:top+8,:,:],axis=0)[None,:,:]
      self.sky[bottom:,:,:]=np.median(self.final[bottom-8:bottom,:,:],axis=0)[None,:,:]
      # Geometry read from the visible reference screenshot (approximate)
      # and source rim395 CSS offsets. At pixel model sizes only.
      Y,X=np.mgrid[0:self.h,0:w].astype(np.float32)
      r=.443*w;cx=.5*w;cy=.5*self.h
      self.radius=np.sqrt((X-(cx+.09*r))**2+(Y-(cy+.38*r))**2)/r
      self.glint=np.zeros((self.h,w),np.float32)
      for (x,y) in [(7,21),(87,18),(5,51),(95,53),(21,59),(78,59),(30,8),(69,9)]:
        rr=((X-w*x/100)**2+(Y-self.h*y/100)**2)/(w/393)**2
        # Original 2.5 px core with 4px shadow; a documented approximate
        # radial raster of its untimed CSS glint, not live star measurements.
        self.glint=np.maximum(self.glint,.50*np.exp(-rr/1.3)+.21*np.exp(-rr/9.))
    def frame(self,t,variant):
      if t==0:return self.images['first'].copy()
      if t>=3500:return self.images['final'].copy()
      d=curves(t,variant);c=CURVES[variant]
      # Operator order: real final scene + interpolated UI -> full scrim ->
      # existing radial scrim -> original logo -> eight existing intro glints.
      pic=self.sky*(1-d['ui'])+self.final*d['ui']
      opacity=d['base']+(1-d['base'])*d['veil']*np.interp(self.radius,c['stops'],c['a'])
      pic=pic*(1-opacity[:,:,None])+BG*opacity[:,:,None]
      wa=self.logo*d['word'];pic=pic*(1-wa)+self.logoRGB*wa
      # Stars use same eight positions and are progressively replaced by the
      # final reference sky. The actual guide star remains in the final image.
      ga=(self.glint*d['glints']*(1-d['ui']))[:,:,None]
      pic=pic*(1-ga)+np.array([238,246,255],dtype=np.float32)*ga
      return Image.fromarray(np.uint8(np.clip(pic+.5,0,255)))
def font(sz,b=False):
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans'+('-Bold' if b else '')+'.ttf',sz)
def centered(draw,x,y,s,f,fill):
    draw.text((x,y),s,font=f,anchor='mt',fill=fill)
def board(model,out):
    # Three actual shared model phases; the first and final are archived photos.
    times=[0,2000,2350,3500]
    W=1320;tilew=284;tileh=round(tilew*2556/1179);gap=18;left=96;top=164;rowgap=52
    H=top+3*(tileh+rowgap)+82
    sheet=Image.new('RGB',(W,H),'#11141c');d=ImageDraw.Draw(sheet)
    d.text((48,35),'Travel Lights · заставка',font=font(48,True),fill='#f3f5fa')
    d.text((49,100),'Одинаковые слои · штатный таймлайн 3,5 с · модель равных фаз',font=font(23),fill='#aab4c8')
    for col,t in enumerate(times):
      centered(d,left+col*(tilew+gap)+tilew/2,135,('Первый кадр' if t==0 else 'Полный глобус' if t==3500 else f'{t/1000:.2f} с'),font(21,True),'#dde4f4')
    for i,variant in enumerate(COLORS):
      y=top+i*(tileh+rowgap)
      d.text((14,y+250),{'control':'A','silk':'B','horizon':'C'}[variant],font=font(42,True),fill='#e8f0ff')
      d.text((left,y+tileh+8),COLORS[variant],font=font(22,True),fill='#a1c9ff' if variant=='silk' else '#d3d9e8')
      for col,t in enumerate(times):
        x=left+col*(tilew+gap);im=model.frame(t,variant).resize((tilew,tileh),Image.Resampling.LANCZOS)
        sheet.paste(im,(x,y));d.rectangle((x,y,x+tilew-1,y+tileh-1),outline='#333b49',width=1)
    d.text((49,H-45),'Промежуточные кадры — модель CSS из реальных кадров Mac, не новые аппаратные снимки.',font=font(18),fill='#aab4c8')
    sheet.save(out/'Travel-Lights-Splash-Comparison.png',optimize=True)
def launch_board(old,after,first,out):
    w=340;h=round(w*2556/1179);W=1160;H=h+235;im=Image.new('RGB',(W,H),'#11141c');d=ImageDraw.Draw(im)
    d.text((36,30),'Первый кадр iPhone PWA',font=font(42,True),fill='#f1f3fa')
    d.text((37,89),'Убираем скачок логотипа между системным запуском и приложением.',font=font(24),fill='#aab4c8')
    for i,(name,src) in enumerate([('До · старый iOS PNG',old),('После · новый PNG',after),('Реальный кадр M12k',first)]):
      x=40+i*380;centered(d,x+w/2,138,name,font(20,True),'#dbe6f8')
      im.paste(src.convert('RGB').resize((w,h),Image.Resampling.LANCZOS),(x,170))
      d.rectangle((x,170,x+w-1,170+h-1),outline='#303849',width=1)
    d.text((36,H-40),'Точный исходный контур Travel Lights, 88% ширины, без нового ресурса.',font=font(20),fill='#aab4c8')
    im.save(out/'Travel-Lights-Splash-PWA-Alignment.png',optimize=True)
def main(a):
    a.out.mkdir(parents=True,exist_ok=False)
    images,meta=archive(a.archive);model=Model(images,w=393);board(model,a.out)
    old=Image.open(a.source/'icons/launch-1179x2556.png');new=Image.open(a.candidates/'pwa-alignment/launch-1179x2556.png')
    launch_board(old,new,images['first'],a.out)
    # A looping matched time animation, at review-only 15 FPS. PNG endpoints
    # are actual historical shots, middle frames clearly modelled.
    frames=[]
    for t in range(0,3501,70):
      W,H=1010,735;frame=Image.new('RGB',(W,H),'#11141c');d=ImageDraw.Draw(frame)
      d.text((22,12),'Travel Lights · модель перехода',font=font(23,True),fill='#e9eef8')
      d.text((22,42),'Равный таймлайн · не замер производительности',font=font(14),fill='#aab4c8')
      for i,v in enumerate(COLORS):
        x=24+i*328;centered(d,x+145,70,COLORS[v],font(17,True),'#a1c9ff' if v=='silk' else '#e4e9f4')
        f=model.frame(t,v).resize((290,629),Image.Resampling.LANCZOS);frame.paste(f,(x,94))
      d.text((W-106,19),f'{t/1000:.2f} с',font=font(18,True),fill='#b9cdf3')
      frames.append(frame)
    frames[0].save(a.out/'Travel-Lights-Splash-Motion.gif',save_all=True,append_images=frames[1:],duration=[650]+[70]*(len(frames)-2)+[1000],loop=0,disposal=2,optimize=True)
    (a.out/'RENDER-SOURCE.json').write_text(json.dumps({'status':'approximate-visual-model-only','nativeHistoricalFrames':meta,'modelCurves':CURVES,'limitations':'Intermediate frames recomposite archived app screenshots, estimate CSS layer geometry/glints/UI backdrop. No native timing, no live browser, no new texture or globe. GIF is review artifact only.'},indent=2)+'\n')
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--archive',type=Path,required=True);p.add_argument('--source',type=Path,required=True);p.add_argument('--candidates',type=Path,required=True);p.add_argument('--out',type=Path,required=True);main(p.parse_args())
