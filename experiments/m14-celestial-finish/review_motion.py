#!/usr/bin/env python3
"""Add animated actual Canvas rasters, real CSS glint rules in a review-only
layout, and actual GLSL stills. No user UI, no performance claim."""
import sys,json,base64,io,re,html
from pathlib import Path
from PIL import Image,ImageSequence
root=Path(sys.argv[1]);fixture=Path(sys.argv[2]);out=Path(sys.argv[3])
W,H=1179,2556;D=3
V=['prior','finish']
MAP={'prior':('sky-premium','halo-premium','night-premium','comet-premium'),'finish':('sky-hierarchy','halo-pearl','night-frost-guard','comet-silk-cache')}
def load(n):return Image.open(root/(n+'.png')).convert('RGBA')
def data(b):return 'data:image/webp;base64,'+base64.b64encode(b).decode()
def still(im):
    b=io.BytesIO();im.convert('RGB').save(b,'WEBP',lossless=True,method=4);return data(b.getvalue())
def background(v,skin,pose):
    st,ha,ni,_=MAP[v];im=Image.new('RGBA',(W,H),'#090b13')
    im.alpha_composite(load('review-stars-'+st).resize((W,H),Image.Resampling.BILINEAR))
    im.alpha_composite(load(f'review-halo-{skin}-{ha}'))
    im.alpha_composite(load(f'review-earth-{skin}-{pose}-{ni}'),(0,round((H-W)/2)))
    return im
def sequence(v,skin,pose,n):
    _,_,_,co=MAP[v]
    bg=background(v,skin,pose).resize((393,852),Image.Resampling.LANCZOS)
    files=sorted(root.glob(f'motion-{co}-{n}-*.png'))
    assert len(files)==[73,68,63][n],len(files)
    meta=json.loads((root/f'motion-{co}-{n}.json').read_text())
    x,y,w,h=[int(meta[k][:-2]) for k in ['left','top','width','height']]
    frames=[];durations=[]
    for i,f in enumerate(files):
        b=bg.copy();im=Image.open(f).convert('RGBA').resize((w,h),Image.Resampling.BILINEAR)
        b.alpha_composite(im,(x,y));frames.append(b.convert('RGB'))
        durations.append(round((i+1)*1000/12)-round(i*1000/12))
    frames.append(bg.convert('RGB'));durations.append(700)
    buffer=io.BytesIO()
    frames[0].save(buffer,'WEBP',save_all=True,append_images=frames[1:],duration=durations,loop=0,lossless=True,method=4,minimize_size=True)
    bs=buffer.getvalue();(root/f'animation-{v}-{n}.webp').write_bytes(bs)
    pic=Image.open(io.BytesIO(bs));assert getattr(pic,'n_frames',0)>10 and pic.size==(393,852)
    return data(bs),pic.n_frames
# Use actual CSS rules from pinned M12k, scale only px values for the
# 393-CSS-pixel reference viewport in the preview's responsive container.
# Actual CSS remains untouched. Not a browser screenshot from QA.
css0=(fixture/'css/app.css').read_text().splitlines()
css0='\n'.join(css0[2640:2664])
assert '.lights{pointer-events:none' in css0 and 'nth-child(8)' in css0
css1=(fixture/'css/sky396.css').read_text()
css2=(fixture/'css/sky401.css').read_text()
css2=css2[css2.index('.lights.home.b i b'):];css2=css2.replace('@media(prefers-reduced-motion:reduce){.sky397.sky397-stars{animation:none}}','')
css=re.sub(r'(-?\d+(?:\.\d+)?)px',lambda m:f'{float(m[1])*100/393:.7f}cqw',css0+'\n'+css1+'\n'+css2)
css+='''
.finish-stage{position:relative;container-type:inline-size;overflow:hidden;border-radius:12px;aspect-ratio:393/852;background:#090b13}
.finish-stage>img{display:block;width:100%;height:100%;object-fit:contain}
.finish-stage .lights{position:absolute;inset:0;z-index:2;pointer-events:none}
.finish-stage .lights i{display:block}
.finish-stage .lights i[hidden]{display:none}
.finish-stage .lights b{display:block}
@media(prefers-reduced-motion:reduce){.finish-stage .lights{display:none}}
'''
def glints(v):
    st=MAP[v][0];ls=json.loads((root/f'review-glints-{st}.json').read_text())
    pts=[[7,21],[87,18],[5,51],[95,53],[21,59],[78,59],[30,8],[69,9]]
    items=[]
    for i,k in enumerate(ls):
        a,b=map(float,re.match(r'translate3d\(([-.\deE+]+)px,([-.\deE+]+)px,0\)',k['transform']).groups())
        x=pts[i][0]+a/393*100;y=pts[i][1]+b/852*100
        items.append(f'<i {"hidden" if k["hidden"] else ""} style="left:calc({x:.9f}% - .3180662cqw);top:calc({y:.9f}% - .3180662cqw);opacity:{k["opacity"]:.8f}"><b></b></i>')
    return '<div class="lights b home" aria-hidden="true">'+''.join(items)+'</div>'
parts=['<section id="motion-review"><h2>Кометы и небо · доводка в движении</h2><p>27 декабря · предыдущий оптический вариант и новый. Все три траектории, та же длительность, без интерфейса и пользовательских данных. Сфера — исходный GLSL с оригинальными текстурами в 1179², композиция 1179×2556; анимации ниже — уменьшенные копии реальных Canvas кадров для просмотра, 12 кадров/с только в файле обзора, не FPS приложения. В дополнение поверх обзора отображаются настоящие CSS-правила бликов и их исходные позиции из JS-модели (масштабированные под ширину картинки); точный вид на устройстве требует браузерного QA. 2 100 попарных кадров новой формы и кэшированной формы совпали побайтно; это виртуальные временные шаги, а не аппаратный замер.</p><style>'+css+'</style></section>']
for n,skin,pose,label in [(0,'g','america','Верхняя траектория'),(1,'b','europe','Левая траектория'),(2,'g','europe','Правая траектория')]:
    figs=[]
    for v,l in [('prior','Предыдущий вариант'),('finish','Новый вариант')]:
        url,nf=sequence(v,skin,pose,n);figs.append(f'<figure><figcaption>{l}</figcaption><div class="finish-stage"><img alt="{label} · {l}" src="{url}">{glints(v)}</div></figure>')
    parts.append('<section><h2>'+label+'</h2><p>Одинаковая камера, геометрия, временная шкала и цвета комет. Мягкое продолжение хвоста без увеличения его длины. Путеводная звезда сохранена.</p><div class="pair">'+''.join(figs)+'</div></section>')
# Show static exact crop for halo and the actual failure/recovery of Frost.
def pair(title,note,a,b):
    return '<section><h2>'+title+'</h2><p>'+note+'</p><div class="pair">'+''.join(f'<figure><figcaption>{l}</figcaption><img src="{still(im)}" alt="{l}"></figure>' for l,im in [('Предыдущий',a),('Новый',b)])+'</div></section>'
bg=[background(v,'b','europe') for v in V]
parts.append(pair('Атмосфера · более жемчужная кромка','Кроп одинакового масштаба. Прежняя alpha и объём свечения, более нейтральный цвет вблизи края, без дополнительного слоя.',*[x.crop((25,650,510,1080)) for x in bg]))
# The stress data is synthetic, intentionally not taken from a user profile.
a=load('lighting-stress-b-frost-night-premium');b=load('lighting-stress-b-frost-night-frost-guard')
parts.append(pair('Освещение · защита «Инея»','Проверка GLSL с искусственно назначенными битами стран на исходной текстуре. Предыдущий вариант в расширенном наборе давал 605 вновь отсечённых каналов RGB, новая защита — 0. На «Инее» восстановлено исходное освещение M12k; остальные палитры сохраняют прежнее улучшение. Новые uniform-условия всё ещё требуют замера GPU.',a,b))
old=out.read_text() if out.exists() else '''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Travel Lights · M14 Motion</title><style>:root{color-scheme:dark;font:16px/1.5 system-ui;background:#0b0e13;color:#e8eef9}body{max-width:1000px;margin:auto;padding:20px}section{border-top:1px solid #263142;padding:20px 0}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}figure{margin:0;min-width:0}figure img{width:100%;display:block;border-radius:12px}figcaption{font-size:13px;font-weight:650;margin-bottom:6px}p{color:#aab8ca}</style><main><h1>Travel Lights · M14</h1><section id="premium-review"><p>Предыдущие оптические параметры включены в сравнение.</p></section></main></html>'''
assert old.count('id="premium-review"')==1 and 'id="motion-review"' not in old
i=old.index('<section id="premium-review">')
out.write_text(old[:i]+''.join(parts)+old[i:])
print(out,out.stat().st_size)
