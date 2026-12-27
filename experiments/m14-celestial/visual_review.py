#!/usr/bin/env python3
"""Compact self-contained human review, never pixel proof (raw JSON has hashes)."""
import base64,io,sys,json,html
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]);out=Path(sys.argv[2])
def img(name,kind='lossless'):
    p=root/(name+'.png');im=Image.open(p)
    b=io.BytesIO()
    if kind=='lossless':im.save(b,'WEBP',lossless=True,method=4)
    else:im.save(b,'WEBP',quality=92,method=4)
    return 'data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
def pair(title,note,a,b,cls='',loss='lossless'):
    return '<section><h2>'+html.escape(title)+'</h2><p>'+html.escape(note)+'</p><div class="pair '+cls+'">'+''.join('<figure><figcaption>'+label+'</figcaption><img alt="'+label+'" src="'+img(name,loss)+'"></figure>' for label,name in [('M12k',a),('Кандидат',b)])+'</div></section>'
head='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Travel Lights · M14 — небо, кометы, свет</title><style>
:root{color-scheme:dark;font:16px/1.5 system-ui;background:#0b0e13;color:#e8eef9}*{box-sizing:border-box}body{max-width:1000px;margin:0 auto;padding:24px}h1{font-size:clamp(25px,5vw,40px);line-height:1.13;margin:0 0 8px}h2{font-size:22px;margin:0 0 8px}p{color:#aab8ca;margin:6px 0 14px}section{border-top:1px solid #263142;padding:24px 0}figure{margin:0;min-width:0}figcaption{font-size:13px;font-weight:650;letter-spacing:.03em;margin:0 0 6px;color:#c5d5e7}.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.pair img{width:100%;display:block;background:#050609;border-radius:12px;object-fit:contain}.pair.star img{max-height:55vh;object-fit:cover;object-position:top}.pair.halo img{aspect-ratio:1/1;object-fit:cover;object-position:50% 42%}.pair.comet img{height:160px;object-fit:contain}.callout{border-left:3px solid #668ddb;background:#141a26;border-radius:8px;padding:12px 16px}.reference{max-width:240px;border-radius:12px}strong{color:#f3f5ff}.fine{font-size:13px;color:#9da9b9}a{color:#9fc6ff}@media(max-width:500px){body{padding:16px}.pair{gap:7px}.pair.comet img{height:100px}}
</style><main><h1>Travel Lights<br>M14 · небо, кометы, свет</h1><p>27 декабря 2026 · визуальный обзор независимых вариантов</p><div class="callout"><strong>Не скриншоты полного приложения.</strong> Изолированный рендер настоящего GLSL-шейдера с исходными текстурами и Canvas-растры реального кода. Это сравнение внешнего вида, не FPS, память или аппаратная приёмка. M12k остаётся активным.</div>'''
parts=[head]
for skin,label in [('g','Чёрный'),('b','Синий')]:
    parts.append(pair('Ночное освещение · '+label,'Европа. Мягко читается рельеф в тени, существующие огни городов сохраняют и усиливают контраст. Дневная часть и крупный зум совпали в программных проверках.',f'lighting-{skin}-europe-control',f'lighting-{skin}-europe-night-balanced',loss='preview'))
parts.append(pair('Атмосфера · Синий','Одинаковая геометрия, семь стопов, один существующий ореол и одна линия. Профиль подобран по упрощённой модели светового пути оболочки. Ореол показан отдельно от Земли.','halo-control-b','halo-halo-shell-b','halo'))
parts.append(pair('Атмосфера · Чёрный','Сохраняется исходный оттенок палитры; меняется лишь плавность falloff.','halo-control-g','halo-halo-shell-g','halo'))
parts.append(pair('Звёздное поле','Одинаковые позиции, размеры, количество и глубина движения. Вариант D — немного выразительнее яркие звёзды и отделение тёплого/холодного света.','stars-control','stars-sky-depth','star'))
for n,label in enumerate(['верхняя дуга','левая дуга','правая дуга']):
    parts.append(pair('Комета · '+label,'Фаза 45%, одинаковый размер холста и траектория. Хвост существующей ленты мягче поддерживает яркость до затухания.',f'comet-control-{n}',f'comet-comet-tail-{n}','comet'))
parts.append('<section><h2>Blender · отдельный 3D-референс</h2><p>Ортографическая сфера и свет слева сверху; не новая модель глобуса и не ассет приложения.</p><img class="reference" alt="Референс формы и света" src="'+img('blender-light-reference','preview')+'"></section><p class="fine">Изображения для просмотра перекодированы в WebP. Источники и точные контрольные суммы записаны в программных результатах. Полная проверка Mac и iPhone остаётся обязательной.</p></main></html>')
out.write_text(''.join(parts));print(out,out.stat().st_size)
