"""Paired cold run of exact early-geography loading on actual M5 app."""
import asyncio, json, os, importlib.util, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(n,p):
 s=importlib.util.spec_from_file_location(n,p);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m5=module('m5probe',ROOT/'experiments/m5/probe.py');m3=m5.m3;patch=module('m6earlygeo',Path(__file__).with_name('early_geo.py'))
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK
OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
MODE=os.getenv('MODE','compare');DPR=int(os.getenv('DPR','1'))
def overlay(c):
 o=m5.overlay(True)
 if c:
  for path,fn in [('/',patch.html),('/index.html',patch.html),('/js/fields-early-m3.js',patch.early),('/js/app.js',patch.app)]:
   s,mime=o[path];o[path]=(fn(s),mime)
 return o
async def main():
 out={}
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
  async def check(c,label,pg,errs,http,need_sw=False):
   print('START',label,flush=True);await pg.goto(m3.BASE,wait_until='domcontentloaded',timeout=90000);await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
   r=await pg.evaluate(m3.TIMINGS);r['geo']=await pg.evaluate(r"""()=>{const p=performance.getEntriesByType('resource').filter(e=>/data\/(catalog|borders-lo|capitals|population|area)\.json/.test(e.name));return p.map(e=>({url:e.name.split('/').pop(),start:Math.round(e.startTime),end:Math.round(e.responseEnd),transfer:e.transferSize,bytes:e.encodedBodySize}))}""");r['state']=await pg.evaluate(m5.PROFILE);r['state'].pop('rAF')
   h=await pg.evaluate(READBACK);r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest();r['sw']=h['sw'];r['ready']=h['ready'];r['ice']=h['ice'];r['glErrors']=h['glErrors'];r['pageErrors']=errs[:];r['httpErrors']=http[:]
   assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'] and not errs and not http and not h['glErrors'] and r['ready'] and r['ice'] and r['canvas']=='globe',r
   assert len(set(x['url'] for x in r['geo']))==5,r['geo']
   if c:assert 'w-m6-geo-claimed' in r['marks'] and all(len([x for x in r['geo'] if x['url']==u.split('/')[-1]])==1 for u in patch.URLS),r['geo']
   if need_sw:assert r['sw'],r
   out[label]=r;(OUT/f'early-geo-{MODE}-{DPR}.json').write_text(json.dumps(out,indent=2));m=r['marks'];print('RESULT',label,json.dumps({'fcp':r['fcp'],'json':m['w-json'],'base':m['w-fields'],'hl':m['w-hl'],'end':m['w-end'],'geo':r['geo'],'sw':r['sw']}),flush=True)
  async def context(sw):
   cx=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers=sw,is_mobile=True,has_touch=True);await cx.add_init_script(m5.INIT);await cx.route(lambda u:not u.startswith(m3.BASE),lambda r:r.abort());pg=await cx.new_page();err=[];http=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None);return cx,pg,err,http
  try:
   if MODE=='compare':
    for i in range(int(os.getenv('REPS','2'))):
     for c in ([False,True] if i%2==0 else [True,False]):
      m3.OVERLAY=overlay(c);cx,pg,err,http=await context('block');await check(c,('m6' if c else 'm5')+f'-cold-{i+1}',pg,err,http);await cx.close()
   elif MODE=='repeat':
    m3.OVERLAY=overlay(True);cx,pg,err,http=await context('allow');await pg.goto(m3.BASE+'tests/fixtures/trips_main.json');await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}");await m3.until(pg,'navigator.serviceWorker.controller',timeout=120000);await check(True,'installed-first',pg,err,http,True);await check(True,'same-tab-repeat',pg,err,http,True);await pg.close();pg=await cx.new_page();pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None);await check(True,'fresh-tab-repeat',pg,err,http,True);await cx.close()
   elif MODE=='offline':
    m3.OVERLAY=overlay(True);cx,pg,err,http=await context('allow');await pg.goto(m3.BASE+'tests/fixtures/trips_main.json');await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}");await m3.until(pg,'navigator.serviceWorker.controller',timeout=120000);await cx.set_offline(True);await check(True,'installed-offline',pg,err,http,True);await cx.close()
  finally:await b.close()
if __name__=='__main__':asyncio.run(main())
