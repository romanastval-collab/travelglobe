"""Portable Russian visual review from actual fixture screenshots, no generated mock-ups."""
import base64,html,json,sys
from pathlib import Path
src=Path(sys.argv[1]);out=Path(sys.argv[2]);results=json.loads((src/'visual-results.json').read_text())
def photo(name,caption):
    p=src/(name+'.png')
    if not p.exists():return ''
    return f'<figure><img alt="{html.escape(caption)}" src="data:image/png;base64,{base64.b64encode(p.read_bytes()).decode()}"><figcaption>{html.escape(caption)}</figcaption></figure>'
pairs=[]
for label,stem in [('Европа и атмосфера','dark-overview'),('Тихий океан и звёздное небо','dark-pacific'),('Приближение Альп','dark-alps'),('Светлая тема','light-overview'),('Комета 1','comet-0'),('Комета 2','comet-1'),('Комета 3','comet-2')]:
    a=photo(stem+'-C','C · M9 контроль');b=photo(stem+'-D','D · M10 эксперимент')
    if a and b:pairs.append(f'<section><h2>{label}</h2><div class="pair">{a}{b}</div></section>')
marks=results.get('dark',{}).get('handoff',{}).get('marks',{})
comets=results.get('dark',{}).get('comets',{})
metrics=''
for n,v in comets.items():
    if 'C' in v and 'D' in v:
        a=v['C']['0.45']['counts'];b=v['D']['0.45']['counts']
        metrics+=f'<tr><td>Комета {int(n)+1}</td><td>{a["hypot"]} → {b["hypot"]}</td><td>{a["pow"]} → {b["pow"]}</td></tr>'
table=f'<table><thead><tr><th>Траектория</th><th>Math.hypot</th><th>Math.pow</th></tr></thead><tbody>{metrics}</tbody></table>' if metrics else '<p>Измерение операций на всех траекториях ещё не завершено.</p>'
content=f'''<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Travel Lights · M10</title><style>
*{{box-sizing:border-box}}body{{margin:0;background:#10141c;color:#e8edf4;font:16px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}}main{{max-width:1000px;margin:auto;padding:28px 16px 70px}}h1{{font-size:clamp(28px,6vw,48px);letter-spacing:-.04em;margin:0}}h2{{font-size:21px;margin:0 0 16px}}p{{color:#bcc8d8;max-width:800px}}section{{border-top:1px solid #293445;padding:25px 0;margin-top:12px}}.pair{{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;justify-content:center;max-width:810px}}figure{{margin:0;min-width:0}}figure img{{display:block;width:100%;max-width:393px;height:auto;border-radius:12px;border:1px solid #354050}}figcaption{{color:#c1cada;font-size:13px;margin:8px 0}}.single{{max-width:393px}}table{{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}}td,th{{text-align:left;border-bottom:1px solid #293445;padding:8px}}small{{color:#a7bacd}}a{{color:#afd2ff}}</style></head>
<body><main><small>Travel Lights / графика · эксперимент M10</small><h1>Визуальная проверка C / D</h1><p>Реальные кадры приложения на тестовых данных. Chrome SwiftShader, экран 393 × 852. Вариант D не включён по умолчанию. Снимки последовательные: отдельные детали могут отличаться из-за прогрессивной загрузки или фазы анимации.</p>
{''.join(pairs)}
<section><h2>Заставка D</h2><p>Одно существующее перекрытие, уточнённая длительность позднего перехода. Базовые 3,5 секунды не изменены. В тесте не осталось перекрытия после перехода.</p><div class="single">{photo('dark-splash-D','M10 · запуск приложения')}</div></section>
<section><h2>Графические операции кометы</h2>{table}<p>Количество звёзд, сегментов хвоста и слоёв не увеличено. Новый вариант остаётся экспериментальным: тесты на физическом GPU и полный регресс ещё необходимы. Сравнение глубокого приближения не завершено. Светлая тема отключена в текущем приложении и не включалась.</p></section>
<section><h2>Готовность загрузки (медианы, мс)</h2><table><thead><tr><th>Сценарий</th><th>Текстура C → M10</th><th>Рельеф C → M10</th></tr></thead><tbody><tr><td>Холодный</td><td>4209 → 4008</td><td>4692 → 4092</td></tr><tr><td>Первый после установки</td><td>4664 → 4513</td><td>5140 → 4628</td></tr><tr><td>Повторный</td><td>10498 → 10784</td><td>10671 → 10874</td></tr><tr><td>Офлайн</td><td>1695 → 2248</td><td>1764 → 2282</td></tr></tbody></table><p>Новый загрузчик в сочетании с ранним рельефом, отдельно от D. Из-за нестабильности и ухудшения офлайн-запуска выпуск заблокирован. Main не изменён.</p></section>
</main></body></html>'''
out.write_text(content)
print(out, len(pairs),'pairs',out.stat().st_size,'bytes')
