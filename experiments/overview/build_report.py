"""Generate a self-contained, mobile-readable performance timeline (test data only)."""
from pathlib import Path
import json
ROOT=Path(__file__).resolve().parents[2]
HERE=Path(__file__).resolve().parent
result=json.loads((HERE/'browser-results.json').read_text())
cachepath=HERE/'cache-results.json'
if not cachepath.exists():cachepath=ROOT/'.baseline-out/overview-1-height-only/cache.json'
cache=json.loads(cachepath.read_text()) if cachepath.exists() else {}
labels={
 'baseline':'Исходный 4096 · контроль',
 'overview_hold':'2048 · обзор без углубления',
 'direct_progressive_packed':'2048 → 4096 · прямой переход',
 'full_base_packed_height':'4096 · готовый рельеф',
 'cold':'Холодный старт', 'warm':'Повторный старт',
 'offline':'Офлайн', 'offline-missing-packed':'Офлайн · резервная пара',
 'install-only-offline':'Установка → офлайн без первого запуска'}
def row(k,v,group):
    m=v['marks']
    return dict(name=labels[k],group=group,marks=m,fcp=v.get('fcp'),hashes=bool(v.get('baseHash') and v.get('heightHash')),timeout='w-intro-surface-timeout' in m,overview=k in ('overview_hold','direct_progressive_packed'),hold=k=='overview_hold')
rows=[row(k,result[k],'cold') for k in ('baseline','overview_hold','direct_progressive_packed','full_base_packed_height')]
rows += [row(k,cache[k],'cache') for k in ('cold','warm','offline','offline-missing-packed','install-only-offline') if k in cache]
data=json.dumps(rows,ensure_ascii=False).replace('</','<\\/')
html='''<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Travel Lights · график запуска</title>
<style>
:root{color-scheme:dark;--bg:#0e1016;--panel:#171b24;--line:#303744;--text:#edf0f7;--muted:#a9b2c2;--base:#8caff5;--height:#55d5bd;--surface:#e9b46b;--end:#bea8ff;--full:#edf0f7}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:980px;margin:auto;padding:30px 20px 52px}header{margin-bottom:20px}h1{font-size:clamp(23px,5vw,36px);line-height:1.13;letter-spacing:-.03em;margin:4px 0 10px}p{margin:8px 0}.muted{color:var(--muted);font-size:13px}.eyebrow{color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.10em}
.controls{display:flex;flex-wrap:wrap;gap:12px;margin:20px 0}.controls label{display:flex;flex-direction:column;gap:5px;font-size:12px;color:var(--muted)}select{font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px 10px;max-width:100%}
.panel{padding:18px;border:1px solid var(--line);border-radius:15px;background:var(--panel)}
.legend{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:12px;margin:12px 0 18px}.legend i{width:9px;height:9px;border-radius:50%;display:inline-block;margin-right:6px}
.axis{position:relative;height:21px;margin:5px 0 0}.axis span{position:absolute;font-size:11px;color:var(--muted);transform:translateX(-50%);white-space:nowrap}.axis span:first-child{transform:none}.axis span:last-child{transform:translateX(-100%)}
.run{border-top:1px solid var(--line);padding:16px 0 17px}.run:last-child{padding-bottom:0}.name{font-weight:620;font-size:14px;display:flex;justify-content:space-between;align-items:baseline;gap:10px}.status{font-size:11px;font-weight:400;color:var(--muted);text-align:right}
.track{height:45px;margin:7px 0 5px;position:relative;background:linear-gradient(to bottom,transparent 21px,#414856 21px,#414856 23px,transparent 23px)}
.target{position:absolute;top:3px;bottom:2px;border-left:1px dashed #7e899c;opacity:.85}.target[data-label='3 с']{border-left-color:var(--height)}.target[data-label='3,5 с']{border-left-color:var(--end)}
.dot{position:absolute;top:18px;width:9px;height:9px;border-radius:50%;border:1px solid #10141b;transform:translateX(-50%);box-shadow:0 0 0 1px currentColor;background:currentColor}.dot[data-type="height"]{top:29px}.dot[data-type="surface"]{top:7px}.dot[data-type="end"]{top:18px;border-radius:2px}.dot[data-type="full"]{top:29px;transform:translateX(-50%) rotate(45deg);border-radius:2px}
.values{display:flex;gap:6px 16px;flex-wrap:wrap;color:var(--muted);font-size:12px}.values b{font-variant-numeric:tabular-nums;font-weight:600}.note{font-size:12px;color:var(--surface);margin-top:5px}.foot{margin-top:20px}.offline{padding:10px 0;color:var(--muted)}
@media(max-width:480px){main{padding:24px 12px 42px}.panel{padding:13px}.name{flex-wrap:wrap}.status{text-align:left}.values{gap:4px 12px}.legend{gap:4px 10px}}
</style></head><body><main>
<header><div class="eyebrow">Travel Lights · World Visual Engine</div><h1>Готовность глобуса</h1><p class="muted">Фактические замеры тестового движка. Заставка рассчитана на 3,5 с; цель поверхности и полного рельефа — до 3 с.</p></header>
<div class="controls"><label>Сценарии<select id="group"><option value="cold">Сравнение вариантов · холодный</option><option value="cache">Полная карта · сеть и офлайн</option></select></label><label>Начало отсчёта<select id="origin"><option value="fcp">Первый видимый кадр (FCP)</option><option value="fields0">Старт движка полей</option></select></label></div>
<section class="panel" aria-label="Временная шкала загрузки">
<div class="legend"><span><i style="background:var(--base)"></i>Основа</span><span><i style="background:var(--height)"></i>Рельеф + лёд</span><span><i style="background:var(--full)"></i>Полная детализация</span><span><i style="background:var(--surface)"></i>Показ поверхности</span><span><i style="background:var(--end)"></i>Конец заставки</span></div>
<p id="targets" class="muted" style="font-size:11px;margin:0 0 8px"><span style="color:var(--height)">Пунктир 3 с — цель</span> · <span style="color:var(--end)">3,5 с — заставка</span></p><div class="axis" id="axis"></div><div id="runs" aria-live="polite"></div></section>
<p class="muted foot">Chromium / SwiftShader, экран 393 × 852 CSS px, DPR 1. Замеры единичные и сильно зависят от загрузки хоста. Не являются прогнозом FPS или скорости физического iPhone. Во второй серии FCP не фиксировался; используется старт движка. Только эксперимент; Main и рабочий рендер не изменены.</p>
<h2 style="font-size:17px">Интерактивная производительность</h2><p class="muted">Следующий отдельный график: p95, паузы кадров, масштаб и оценка памяти при реальных жестах. В этом эксперименте эти данные не измерялись; их нельзя смешивать со временем запуска.</p>
</main><script>
const data=DATA;
const group=document.querySelector('#group'),origin=document.querySelector('#origin'),runs=document.querySelector('#runs'),axis=document.querySelector('#axis');
const types=[['base','Основа','w-fields'],['height','Рельеф','w-hl'],['full','4096','w-full-swap'],['surface','Показ','w-intro-surface-visible'],['end','Заставка','w-end']];
function sec(ms){return (ms/1000).toFixed(2)+' с'}
function make(tag,cls,txt){let e=document.createElement(tag);if(cls)e.className=cls;if(txt)e.textContent=txt;return e}
function draw(){
 const selected=data.filter(x=>x.group===group.value);if(!selected.length){runs.replaceChildren(make('p','offline','Нет завершённых замеров этой серии.'));axis.replaceChildren();return}
 origin.options[0].disabled=selected.some(x=>x.fcp==null);if(origin.options[0].disabled)origin.value='fields0';
 const isFcp=origin.value==='fcp',start=x=>isFcp?x.fcp:x.marks['w-fields0'];document.querySelector('#targets').hidden=!isFcp;
 const last=Math.max(3500,...selected.flatMap(x=>types.map(t=>(x.marks[t[2]]??start(x))-start(x))));const max=Math.ceil(last/2000)*2000,pct=t=>Math.max(0,Math.min(100,t/max*100))+'%';
 axis.replaceChildren();for(let i=0;i<=max;i+=2000){const s=make('span','',i/1000+' с');s.style.left=pct(i);axis.append(s)}
 runs.replaceChildren();for(const x of selected){
  const r=make('div','run'),name=make('div','name',x.name);
  name.append(make('span','status',x.hold?'только обзор':x.hashes?'полный GPU readback':'без readback'));
  r.append(name);const t=make('div','track');
  if(isFcp){for(const [v,label] of [[3000,'3 с'],[3500,'3,5 с']]){const l=make('div','target');l.style.left=pct(v);l.dataset.label=label;t.append(l)}}
  const values=make('div','values');
  for(const [type,label,key] of types){if(x.marks[key]==null)continue;const dt=x.marks[key]-start(x);
   const dot=make('div','dot');dot.dataset.type=type;dot.style.color='var(--'+type+')';dot.style.left=pct(dt);dot.title=label+': '+sec(dt);dot.setAttribute('aria-label',dot.title);t.append(dot);
   const v=make('span','',label+' ');const b=make('b','',sec(dt));b.style.color='var(--'+type+')';v.append(b);values.append(v);
  }r.append(t,values);if(x.timeout)r.append(make('div','note','Показ отмечен по таймауту; это не подтверждает, что текстура уже готова.'));runs.append(r);
 }
}
group.onchange=origin.onchange=draw;draw();
</script></body></html>'''.replace('const data=DATA;','const data='+data+';')
dest=ROOT/'.baseline-out/overview-report.html';dest.write_text(html,encoding='utf-8')
print(dest)
