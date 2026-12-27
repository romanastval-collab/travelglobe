#!/usr/bin/env python3
"""Compare the actual Canvas and GLSL results together, without app UI.
Only review compositing, not a change to the runtime or a full app screenshot."""
import sys,json,base64,io
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]);out=Path(sys.argv[2])
W,H=1179,2556;d=3
def src(name):return Image.open(root/(name+'.png')).convert('RGBA')
def compose(v,skin,pose,n):
    # Existing star/trail CSS caps their internal canvas DPR at 2.5. Scale
    # their existing CSS rectangles to the full 3x review target. Never alter
    # the runtime DPR / buffer or downsample the globe.
    bg=Image.new('RGBA',(W,H),'#090b13')
    bg.alpha_composite(src('review-stars-'+v).resize((W,H),Image.Resampling.BILINEAR))
    bg.alpha_composite(src(f'review-halo-{skin}-{v}'))
    bg.alpha_composite(src(f'review-earth-{skin}-{pose}-{v}'),(0,round((H-W)/2)))
    name=f'review-comet-{v}-{n}';meta=json.loads((root/(name+'.json')).read_text())
    x,y,w,h=[int(meta[k][:-2])*d for k in ['left','top','width','height']]
    bg.alpha_composite(src(name).resize((w,h),Image.Resampling.BILINEAR),(x,y))
    return bg
def embed(im):
    b=io.BytesIO();im.convert('RGB').save(b,'WEBP',quality=95,method=4);return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
versions=['control','integrated-review-only']
parts=[]
def pair(title,note,images):
    return '<section><h2>'+title+'</h2><p>'+note+'</p><div class="pair">'+''.join('<figure><figcaption>'+label+'</figcaption><img alt="'+label+'" src="'+embed(im)+'"></figure>' for label,im in zip(['M12k','Оптический вариант'],images))+'</div></section>'
full={}
for skin,pose,n in [('g','america',0),('b','europe',1),('g','europe',2)]:
    images=[compose(v,skin,pose,n) for v in versions]
    for v,im in zip(versions,images):im.save(root/f'combined-{skin}-{pose}-{n}-{v}.png')
    full[(skin,pose,n)]=images
    parts.append(pair(('Чёрный' if skin=='g' else 'Синий')+' · '+('Америка' if pose=='america' else 'Европа')+' · комета '+str(n+1),'Синхронная фаза 45%, одинаковое положение и масштаб. Исходная геометрия рельефа; без подписей, CSS-бликов, маршрутов, пинов и пользовательских данных.',[im.resize((590,1278),Image.Resampling.LANCZOS) for im in images]))
for n in range(3):
    # Exact same crop around visible head/trail, from union of nonzero alpha.
    a,b=[src(f'review-comet-{v}-{n}') for v in versions]
    box=Image.fromarray(__import__('numpy').maximum(__import__('numpy').array(a.getchannel('A')),__import__('numpy').array(b.getchannel('A')))).getbbox()
    if not box:continue
    x,y,X,Y=box;box=(max(0,x-8),max(0,y-8),min(a.width,X+8),min(a.height,Y+8))
    def crop(im):
        sub=im.crop(box);bg=Image.new('RGBA',sub.size,'#090b13');bg.alpha_composite(sub);return bg.resize((sub.width*3,sub.height*3),Image.Resampling.NEAREST)
    parts.append(pair('Комета '+str(n+1)+' · увеличение 3×','Голова и хвост, одинаковый кроп исходных растров. Не новый эффект и не увеличение размера в приложении.',[crop(a),crop(b)]))
ims=full[('g','america',0)]
parts.append(pair('Атмосфера · край на дневной стороне','Кроп одного и того же участка, 1:1 из общего рендера. Мягкое рассеивание не должно превращаться в неоновый контур.',[x.crop((25,650,510,1080)) for x in ims]))
parts.append(pair('Рельеф · ночная сторона','Кроп полного 3× рендера. Дневную сторону, карту высот и исходные текстуры не меняем.',[x.crop((650,1200,1110,1740)) for x in ims]))
parts.append(pair('Небо · дальнее поле','Кроп над глобусом 1:1. Число, размер, положение и глубина звёзд прежние; повышена только иерархия яркости.',[x.crop((0,100,1179,600)) for x in ims]))
head='''<section id="premium-review"><div class="callout"><strong>Цель — 10/10 по каждой сцене, не усреднённая оценка.</strong> Новый оптический вариант объединён здесь только для просмотра. Это программная композиция Canvas и исходного GLSL с оригинальными текстурами и DPR3 для сферы, а не скриншот приложения или замер производительности. CSS-блики, маршрутные и пользовательские слои не входят. Физический A/B на Mac и iPhone обязателен. M12k остаётся активным.</div><h2>Согласованная художественная цель</h2><ul><li>Кометы — заметные, тонкие, мягко затухающие, без вспышек.</li><li>Небо — ощущение глубины, чистые цветовые акценты, без визуального шума.</li><li>Атмосфера — естественное рассеивание, без неона; тонкий край и прежние палитры.</li><li>Освещение — объём рельефа, читаемая тень при сохранении контраста городских огней и дневной стороны.</li></ul></section>'''
old=out.read_text()
assert old.count('<section><h2>Ночное освещение')==2
if 'id="premium-review"' in old:
    start=old.index('<section id="premium-review"');finish=old.index('<h2>Предыдущие независимые пробы (архив)</h2>',start)+len('<h2>Предыдущие независимые пробы (архив)</h2>');old=old[:start]+old[finish:]
marker='<section><h2>Ночное освещение'
# Retain previous review unchanged below the new section.
i=old.index(marker)
out.write_text(old[:i]+head+''.join(parts)+'<h2>Предыдущие независимые пробы (архив)</h2>'+old[i:])
print(out,out.stat().st_size)
