#!/usr/bin/env python3
"""A labeled *illustration* of the existing CSS star over the previous
source-rendered sphere compositing. CSS shadow raster is approximated by
Pillow, not a browser screenshot. No runtime or asset modification."""
from pathlib import Path
from html.parser import HTMLParser
import sys,base64,io,json,re
from PIL import Image,ImageDraw,ImageFilter,ImageFont
review,source,probe,output=map(Path,sys.argv[1:])
css=(source/'css/sky401.css').read_text()
assert 'width:2.6px;height:2.6px;background:#fff' in css and 'guide401 7.8s' in css and 'height:10px' in css and 'height:8px' in css
assert '#eff5ff99' in css and '#c7d9ff55' in css and '#a8baff22' in css and '#eff5ff78' in css
class Find(HTMLParser):
    def __init__(self):super().__init__();self.h=False;self.label='';self.img=None
    def handle_starttag(self,t,a):
        a=dict(a)
        if t=='h2':self.h=True;self.label=''
        if t=='img' and self.label=='Левая траектория' and a.get('alt')=='Левая траектория · Новый вариант':
            self.img=Image.open(io.BytesIO(base64.b64decode(a['src'].split(',',1)[1]))).convert('RGBA')
    def handle_data(self,d):
        if self.h:self.label+=d
    def handle_endtag(self,t):
        if t=='h2':self.h=False
f=Find();f.feed(review.read_text());assert f.img and f.img.size==(393,852)
im=Image.new('RGBA',(1179,2556),'#090b13');im.alpha_composite(f.img.resize(im.size,Image.Resampling.LANCZOS));D=3
row=next(r for r in json.loads(probe.read_text())['rows'] if r['variant']=='sky-safe' and r['cfg']==[393,852,3])
stars=row['normal']
def layer(cx,cy,size,spread,blur,color,alpha):
    # Small region render; physically scaled. CSS box-shadow Gaussian approx.
    n=128;mask=Image.new('L',(n,n));dr=ImageDraw.Draw(mask)
    rr=(size/2+spread)*D;dr.ellipse((64-rr,64-rr,64+rr,64+rr),fill=round(255*alpha))
    if blur:mask=mask.filter(ImageFilter.GaussianBlur(blur*D/2))
    tile=Image.new('RGBA',(n,n),color);tile.putalpha(mask)
    im.alpha_composite(tile,(round(cx-64),round(cy-64)))
sizes=[2.1,2.6,1.35,2,1.6,1.45,1.65,2.15]
for i,s in enumerate(stars):
    if s['hidden']:continue
    x,y=s['x']*D,s['y']*D
    outer=s['opacity']
    if i==1:
        # Representative bright phase (.85) of the real guide401 pulse.
        for b,sp,c,a in [(9,2,'#a8baff',0x22/255),(5,1,'#c7d9ff',0x55/255),(2,.5,'#eff5ff',0x99/255)]:
            layer(x,y,2.6,sp,b,c,outer*.85*a)
        n=41;cross=Image.new('RGBA',(n,n));dr=ImageDraw.Draw(cross);c=n//2
        for axis,length in [('v',10),('h',8)]:
            for d in range(-round(length*D/2),round(length*D/2)+1):
                a=round(0x78*.85*outer*(1-abs(d)/(length*D/2+1)))
                if axis=='v':dr.line((c-1,c+d,c+1,c+d),fill=(239,245,255,a))
                else:dr.line((c+d,c-1,c+d,c+1),fill=(239,245,255,a))
        im.alpha_composite(cross,(round(x-c),round(y-c)))
        layer(x,y,2.6,0,0,'#ffffff',outer*.85)
    else:
        phase=.58
        layer(x,y,sizes[i],.6,3,'#b4cfff',outer*phase*0x5c/255)
        layer(x,y,sizes[i],0,0,'#fff4e5' if i%3==0 else '#e6eeff',outer*phase)
# Review PNG: full scene at 50%, close-up at 3× actual device pixels.
w,h=1200,1438
canvas=Image.new('RGB',(w,h),'#0c1019');dr=ImageDraw.Draw(canvas)
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf';bold='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def F(size,b=False):return ImageFont.truetype(bold if b else font,size)
dr.text((36,27),'Путеводная звезда',font=F(36,True),fill='#f2f6ff')
dr.text((36,77),'Существующая графика Travel Lights · без изменений',font=F(20),fill='#aebed8')
scene=im.resize((590,1278),Image.Resampling.LANCZOS).convert('RGB');canvas.paste(scene,(32,126))
guide=stars[1];gx,gy=guide['x']*D,guide['y']*D
sx=32+gx*590/1179;sy=126+gy*1278/2556
dr.ellipse((sx-18,sy-18,sx+18,sy+18),outline='#a0bbf9',width=2)
dr.line((sx+19,sy,641,sy),fill='#7191c3',width=2)
right=656
dr.text((right,127),'Увеличенный фрагмент',font=F(24,True),fill='#f2f6ff')
c=84;crop=im.crop((round(gx)-c,round(gy)-c,round(gx)+c,round(gy)+c)).resize((504,504),Image.Resampling.LANCZOS).convert('RGB')
canvas.paste(crop,(right,172));dr.rounded_rectangle((right-1,171,right+504,676),radius=8,outline='#35465f',width=2)
dr.text((right,707),'Белое ядро и крестообразный блик',font=F(20,True),fill='#e8f0ff')
for i,t in enumerate(['Ядро: 2,6 CSS px','Луч: 10 × 8 CSS px','Дыхание свечения: 7,8 с','Одна доминирующая звезда']):
    dr.text((right,751+i*39),t,font=F(22),fill='#aebed8')
dr.text((right,955),'Схематичная растеризация CSS.',font=F(18),fill='#99abc6')
dr.text((right,981),'Не скриншот с Mac или iPhone.',font=F(18),fill='#99abc6')
output.parent.mkdir(parents=True,exist_ok=True);canvas.save(output,optimize=True)
assert Image.open(output).size==(w,h)
print(output,output.stat().st_size)
