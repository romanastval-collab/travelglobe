"""Generate startup timeline from measured M3/M4 JSON, not synthetic timings."""
from pathlib import Path
import json,re
ROOT=Path(__file__).resolve().parents[2];HERE=Path(__file__).resolve().parent
def read(n):return json.loads((HERE/n).read_text())
cold=read('compare-results.json');cache=read('cache-results.json')
rows=[]
def row(r,group,name):
    m=dict(r['marks']);m['qa-decode-ready']=max(m['w-m3-decode-0'],m['w-m3-decode-1']) if all(k in m for k in ('w-m3-decode-0','w-m3-decode-1')) else m['w-fd']
    return {'name':name,'group':group,'marks':m,'fcp':r['fcp'],'hashes':bool(r.get('baseHash') and r.get('heightHash')),'timeout':'w-intro-surface-timeout' in m,'hold':False,'bakes':r['state']['bakes'],'scratch':r['state']['scratch']}
for i in (1,2):
    rows += [row(cold[f'm3-cold-{i}'],'cold',f'M3 · контроль {i}'),row(cold[f'm4-cold-{i}'],'cold',f'M4 · кандидат {i}')]
for k,v in [('cold','Холодный старт'),('repeat','Повторный старт'),('offline','Офлайн')]:rows.append(row(cache[k],'cache',v))
if (HERE/'install-offline-results.json').exists():
    rows.append(row(read('install-offline-results.json')['install-only-offline'],'cache','Установка → первый запуск офлайн'))
source=(ROOT/'experiments'/'early-start'/'startup-timeline.html').read_text()
a=re.search(r'const data=.*?;\nconst group=',source,re.S);assert a
source=source[:a.start()]+'const data='+json.dumps(rows,ensure_ascii=False).replace('</','<\\/')+';\nconst group='+source[a.end():]
source=source.replace('запуск M3','запуск M4').replace('World Visual Engine M3','World Visual Engine M4').replace('M2 → M3 · холодные запуски','M3 → M4 · холодные запуски').replace('M3 · сеть и офлайн','M4 · сеть и офлайн').replace('<option value="early">Только ранний декод · контроль</option>','')
source=source.replace('<option value="fcp">Первый видимый кадр (FCP)</option>','<option value="nav">Начало навигации (полный запуск)</option><option value="fcp">Первый видимый кадр (FCP)</option>')
source=source.replace('origin.options[0].disabled=selected.some(x=>x.fcp==null);if(origin.options[0].disabled)origin.value=\'fields0\';','origin.options[1].disabled=selected.some(x=>x.fcp==null);if(origin.options[1].disabled&&origin.value===\'fcp\')origin.value=\'nav\';')
source=source.replace("const isFcp=origin.value==='fcp',start=x=>isFcp?x.fcp:x.marks['w-fields0'];document.querySelector('#targets').hidden=!isFcp;","const isFcp=origin.value==='fcp',isNav=origin.value==='nav',start=x=>isNav?0:isFcp?x.fcp:x.marks['w-fields0'];document.querySelector('#targets').hidden=!(isFcp||isNav);")
source=source.replace("if(isFcp){for(const [v,label]","if(isFcp||isNav){for(const [v,label]")
source=source.replace("const types=[['decode'","const types=[['decode'").replace("['full','4096','w-full-swap'],","")
source=source.replace('<span><i style="background:var(--full)"></i>Полная детализация</span>','')
source=source.replace("name.append(make('span','status',x.hold?'только обзор':x.hashes?'полный GPU readback':'без readback'));","name.append(make('span','status',(x.hashes?'Точный GPU readback':'Без readback')+' · повторных запеканий: '+x.bakes));")
source=source.replace("r.append(t,values);if(x.timeout)","r.append(t,values,make('div','note',x.scratch?'8 МиБ рабочий буфер сохранён':'Рабочий буфер 8 МиБ освобождён'));if(x.timeout)")
source=source.replace('Пунктир 3 с — цель','Пунктир 3 с — цель полной готовности').replace('3,5 с — заставка','3,5 с — ориентир заставки')
start=source.index('<p class="muted foot">');end=source.index('</main>',start)
source=source[:start]+'''<p class="muted foot">Chromium / SwiftShader, экран 393 × 852 CSS px, DPR 1. Время от навигации включает ожидание первого кадра. Время от FCP показывает задержку уже после первого видимого изображения. Обе шкалы нужны: быстрый результат после FCP не означает быстрый запуск приложения. Два контрольных M4 запуска уложились в 3 с; холодный запуск в SW-серии превысил цель. Замеры единичные и сильно зависят от загрузки хоста. Не являются прогнозом FPS или скорости физического iPhone. 8 МиБ — расчёт освобождённого RGBA-буфера, не измерение всей памяти телефона. Main не изменён.</p>
<h2 style="font-size:17px">Следующий этап</h2><p class="muted">Разделить загрузку модулей,инициализацию UI и фактическую готовность графики. Не исключать выбросы; нужен native Safari/iPhone, холодный/повторный/офлайн и отдельный график жестов.</p>
'''+source[end:]
(HERE/'startup-timeline.html').write_text(source,encoding='utf-8')
