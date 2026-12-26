"""Generate a portable visual startup timeline from measured M5 JSON."""
from pathlib import Path
import json,re
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
rows=[]
def row(r,group,name):
    m=dict(r['marks']);m['qa-fcp']=r['fcp'];m['qa-decode-ready']=max(m['w-m3-decode-0'],m['w-m3-decode-1'])
    return {'name':name,'group':group,'marks':m,'fcp':r['fcp'],'hashes':bool(r['baseHash'] and r['heightHash']),'timeout':'w-intro-surface-timeout' in m,'contexts':len(r['state']['contexts']),'earthMask':r['state']['earthMask'],'satelliteMs':r['state']['stages']['earth'],'renderMs':r['state']['stages']['render-sheet'],'ringsMs':r['state']['stages']['rings'],'syncMs':r['state']['stages']['sync'],'scratch':r['state']['scratch']}
def add(file,group,names):
    for key,r in json.loads((HERE/file).read_text()).items():rows.append(row(r,group,names.get(key,key)))
add('compare-results.json','cold',{'m4-cold-1':'M4 · контроль 1','m4-cold-2':'M4 · контроль 2','m5-cold-1':'M5 · кандидат 1','m5-cold-2':'M5 · кандидат 2'})
add('cache-results.json','cache',{'cold':'Холодный старт','repeat':'Повторный старт','offline':'Офлайн'})
add('install-offline-results.json','cache',{'install-only-offline':'Установка → первый запуск офлайн'})
if (HERE/'cache-diagnostic-results.json').exists():add('cache-diagnostic-results.json','diagnostic',{'cold':'Холодный старт','same-tab-repeat':'Повтор в той же вкладке','fresh-tab-repeat':'Повтор в новой вкладке'})
if (HERE/'reload-no-readback-results.json').exists():add('reload-no-readback-results.json','no-readback',{'cold-no-readback':'Холодный старт без GPU readback','same-tab-repeat':'Повтор в той же вкладке'})
s=(ROOT/'experiments/m4/startup-timeline.html').read_text()
s=re.sub(r'const data=.*?;\nconst group=',lambda _: 'const data='+json.dumps(rows,ensure_ascii=False).replace('</','<\\/')+';\nconst group=',s,flags=re.S)
s=s.replace('запуск M4','запуск M5').replace('World Visual Engine M4','World Visual Engine M5').replace('M3 → M4 · холодные запуски','M4 → M5 · холодные запуски').replace('M4 · сеть и офлайн','M5 · сеть и офлайн')
if (HERE/'cache-diagnostic-results.json').exists():s=s.replace('M5 · сеть и офлайн</option>','M5 · сеть и офлайн</option><option value="diagnostic">M5 · диагностика перезапуска</option>')
if (HERE/'reload-no-readback-results.json').exists():s=s.replace('M5 · диагностика перезапуска</option>','M5 · диагностика перезапуска</option><option value="no-readback">M5 · без readback перед повтором</option>')
s=s.replace('Пунктир 3 с — цель полной готовности','3 с от навигации — цель').replace('3,5 с — ориентир заставки','3,5 с от FCP — ориентир заставки')
s=s.replace("const types=[['decode'", "const types=[['first','FCP','qa-fcp'],['decode'")
s=s.replace('--decode:#9ea9bb','--first:#eaf1f4;--decode:#9ea9bb').replace('.dot[data-type="decode"]','.dot[data-type="first"]{top:28px}.dot[data-type="decode"]')
s=s.replace('<div class="legend">','<div class="legend"><span><i style="background:var(--first)"></i>Первый кадр</span>')
s=s.replace("if(isFcp||isNav){for(const [v,label] of [[3000,'3 с'],[3500,'3,5 с']])", "if(isFcp||isNav){for(const [v,label] of (isNav?[[3000,'3 с']]:[[3500,'3,5 с']]))")
s=s.replace("(x.hashes?'Точный GPU readback':'Без readback')+' · повторных запеканий: '+x.bakes", "(x.hashes?'Точный GPU readback':'Без readback')+' · WebGL: '+x.contexts")
s=s.replace("x.scratch?'8 МиБ рабочий буфер сохранён':'Рабочий буфер 8 МиБ освобождён'", "(x.earthMask?'Спутниковая маска: создана':'Спутниковая маска: отложена')+' · этап Earth: '+x.satelliteMs+' мс · кольца: '+x.ringsMs+' мс · синхронизация: '+x.syncMs+' мс · шторка: '+x.renderMs+' мс'")
start=s.index('<p class="muted foot">');end=s.index('</main>',start)
s=s[:start]+'''<p class="muted foot">393 × 852 CSS px, DPR 1, Chromium / SwiftShader, localhost, тестовые данные. Полная готовность измеряется от навигации, а не только от FCP. Контроль M4/M5 — попарные прогоны, а не стабильный бенчмарк iPhone. Повторный запуск и первый запуск офлайн не выполняют цель 3 с в части измерений. Текстуры прочитаны обратно из GPU и сверены с контрольными хешами.</p><h2 style="font-size:17px">Память до открытия карточки</h2><p class="muted">M5 не создаёт второй WebGL-контекст, 2048 × 1024 RGBA canvas и такую же RGBA-текстуру маски. Это около 16 МиБ номинальной ёмкости двух буферов; не измеренный RSS и не пиковая память устройства. После открытия карточки спутниковый движок нужен; его изображение совпало с M4.</p>'''+s[end:]
(HERE/'startup-timeline.html').write_text(s,encoding='utf-8')
