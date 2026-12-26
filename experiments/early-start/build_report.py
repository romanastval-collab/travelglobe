"""Generate a self-contained M3 startup chart from actual probe data.
Reuse the verified M2 mobile layout; add the decode marker and M3 comparisons.
"""
from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
def read(name):return json.loads((HERE/name).read_text())
cold=read('compare-hidden-results.json');early=read('compare-early-results.json');cache=read('cache-results.json')
def row(k,r,group,name):
    m=dict(r['marks']);m['qa-decode-ready']=max(m['w-m3-decode-0'],m['w-m3-decode-1']) if all(k in m for k in ('w-m3-decode-0','w-m3-decode-1')) else m['w-fd']
    return {'name':name,'group':group,'marks':m,'fcp':r.get('fcp'),'hashes':bool(r.get('baseHash') and r.get('heightHash')),'timeout':'w-intro-surface-timeout' in m,'overview':False,'hold':False}
rows=[]
for i in (1,2):
    rows += [row(f'm2-cold-{i}',cold[f'm2-cold-{i}'],'cold',f'M2 · контроль {i}'),
             row(f'm3-cold-{i}',cold[f'm3-cold-{i}'],'cold',f'M3 · ранний старт + GPU {i}')]
for i in (1,2):
    rows += [row(f'm2-cold-{i}',early[f'm2-cold-{i}'],'early',f'M2 · контроль {i}'),
             row(f'm3-cold-{i}',early[f'm3-cold-{i}'],'early',f'M3 · только ранний декод {i}')]
labels={'cold':'Холодный старт','repeat':'Повторный старт','offline':'Офлайн','install-only-offline':'Установка → первый запуск офлайн'}
rows += [row(k,cache[k],'cache',v) for k,v in labels.items()]
source=(ROOT/'experiments'/'overview'/'startup-timeline.html').read_text()
a=re.search(r'const data=.*?;\nconst group=',source,re.S);assert a
source=source[:a.start()]+'const data='+json.dumps(rows,ensure_ascii=False).replace('</','<\\/')+';\nconst group='+source[a.end():]
source=source.replace('<title>Travel Lights · график запуска</title>','<title>Travel Lights · запуск M3</title>')
source=source.replace('World Visual Engine</div><h1>Готовность глобуса','World Visual Engine M3</div><h1>Готовность глобуса')
source=source.replace('Сравнение вариантов · холодный','M2 → M3 · холодные запуски').replace('Полная карта · сеть и офлайн','M3 · сеть и офлайн').replace('</option></select></label><label>Начало отсчёта','</option><option value="early">Только ранний декод · контроль</option></select></label><label>Начало отсчёта')
source=source.replace('--base:#8caff5;','--decode:#9ea9bb;--base:#8caff5;')
source=source.replace('<div class="legend"><span>','<div class="legend"><span><i style="background:var(--decode)"></i>Декодирование</span><span>',1)
source=source.replace("const types=[['base'","const types=[['decode','Декод','qa-decode-ready'],['base'")
source=source.replace('.dot[data-type="height"]{top:29px}', '.dot[data-type="decode"]{top:1px}.dot[data-type="height"]{top:29px}')
source=source.replace('Во второй серии FCP не фиксировался; используется старт движка.','Все три серии содержат FCP. Ранняя распаковка без оптимизации GPU не ускорила полную готовность. Два контрольных M3 запуска уложились в 3 с, но серия кэша показала задержки. Нет подтверждения на iPhone.')
# Actual measured decode marker; no invented FPS data.
dest=HERE/'startup-timeline.html';dest.write_text(source,encoding='utf-8');print(dest)
