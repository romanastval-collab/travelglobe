"""Real browser handoff A/C with a deliberately delayed readiness predicate.
The delay is test-only, not a measured asset load; actual Fields is unchanged.
"""
import asyncio, json, os, importlib.util, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m5=module('m5probe',ROOT/'experiments/m5/probe.py');m3=m5.m3
patch=module('m6visual',Path(__file__).with_name('visual_patch.py'))
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK
OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
INIT=m3.INIT+""";(()=>{window.__m6Animations=[];window.__m6Samples=[];const a=Element.prototype.animate;Element.prototype.animate=function(frames,opts){if(this.id==='globe'||this.id==='fields'||this.id==='earth'||this.classList.contains('m6-handoff-veil'))__m6Animations.push({id:this.id||this.className,t:Math.round(performance.now()),duration:opts?.duration});return a.call(this,frames,opts)};let saw=false;const frame=()=>{const sp=document.querySelector('#splash'),v=document.querySelector('.m6-handoff-veil'),g=document.querySelector('#globe'),s=document.querySelector('#sheet'),f=document.querySelector('#fields');if(sp){saw=true;const m=performance.getEntriesByName('w-intro-surface-visible')[0];if(m&&g&&s&&f)__m6Samples.push({t:Math.round(performance.now()-m.startTime),veil:v?+getComputedStyle(v).opacity:null,globe:+getComputedStyle(g).opacity,fields:+getComputedStyle(f).opacity,sheet:+getComputedStyle(s).opacity,visible:getComputedStyle(g).visibility});}if(sp||!saw)requestAnimationFrame(frame)};requestAnimationFrame(frame)})()"""
async def main():
 o=m5.overlay(True);s,mime=o['/js/app.js'];s=patch.handoff(s);a="  const surfOk = () => !passMode() || !fields().ok || fields().ready;";assert s.count(a)==1
 s=s.replace(a,"  const m6DelayUntil=Math.max(performance.now()+2100,(performance.getEntriesByName('first-contentful-paint')[0]?.startTime??performance.now())+3500);\n  const surfOk = () => performance.now()>=m6DelayUntil && (!passMode() || !fields().ok || fields().ready);");o['/js/app.js']=(s,mime);m3.OVERLAY=o
 result={}
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
  try:
   for variant in ('A','C'):
    c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True);await c.add_init_script(INIT);await c.route(lambda u:not u.startswith(m3.BASE),lambda r:r.abort());pg=await c.new_page();err=[];pg.on('pageerror',lambda e:err.append(str(e)));print('START',variant,flush=True)
    await pg.goto(m3.BASE+'?m6visual='+variant,wait_until='domcontentloaded',timeout=90000);await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
    r=await pg.evaluate("""()=>({marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-')).map(e=>[e.name,Math.round(e.startTime)])),animations:window.__m6Animations,samples:window.__m6Samples.slice(0,120),veil:!!document.querySelector('.m6-handoff-veil'),wait:document.documentElement.classList.contains('still-wait-surface'),globe:getComputedStyle(document.querySelector('#globe')).visibility,controls:getComputedStyle(document.querySelector('#sheet')).pointerEvents})""");h=await pg.evaluate(READBACK);r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest();r['pageErrors']=err
    assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'] and not err and not h['glErrors'] and not r['veil'] and not r['wait'] and r['globe']=='visible',r
    assert ('w-m6-composite-reveal' in r['marks'])==(variant=='C'),r
    assert len(r['animations'])==(1 if variant=='C' else 3),r
    assert r['marks']['w-end']-r['marks']['w-intro-surface-visible']>=390,r
    result[variant]=r;(OUT/'handoff-browser-results.json').write_text(json.dumps(result,indent=2));print('RESULT',variant,'animations',r['animations'],'samples',len(r['samples']),'surface',r['marks']['w-intro-surface-visible'],'end',r['marks']['w-end'],flush=True);await c.close()
  finally:await b.close()
if __name__=='__main__':asyncio.run(main())
