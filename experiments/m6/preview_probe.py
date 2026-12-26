"""Verify actual exported M6 app and exact regular-fetch fallback.
Use a new preview dir, never production origin or real user data.
"""
import asyncio, json, os, sys, pathlib, importlib.util, http.server, threading, functools, hashlib
ROOT=pathlib.Path(__file__).resolve().parents[2];PREVIEW=pathlib.Path(sys.argv[1]).resolve();assert (PREVIEW/'M6-PREVIEW.txt').is_file(),PREVIEW
spec=importlib.util.spec_from_file_location('m5probe',ROOT/'experiments/m5/probe.py');m5=importlib.util.module_from_spec(spec);spec.loader.exec_module(m5);m3=m5.m3
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
async def main():
 results={}
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
  try:
   for variant,fallback in [('A',False),('C',True)]:
    c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True);await c.add_init_script(m3.INIT);await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort());count=0
    if fallback:
     async def fail_once(route):
      nonlocal count
      count+=1
      if count==1:await route.abort()
      else:await route.continue_()
     await c.route('**/data/borders-lo.json',fail_once)
    pg=await c.new_page();err=[];http=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
    print('START',variant,fallback,flush=True);await pg.goto(BASE+'?demo=1&m6visual='+variant+'&m4visual=1',wait_until='domcontentloaded',timeout=90000);await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
    r=await pg.evaluate("""()=>({marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-')).map(e=>[e.name,Math.round(e.startTime)])),variant:__m4SkyProbe.state().variant,earth:!!_dbg.earth,geoClaim:!!performance.getEntriesByName('w-m6-geo-claimed').length,versions:[document.querySelector('meta[name=theme-color]')?.content],ready:_fields.ready,ice:_fields.iceOn})""");h=await pg.evaluate(READBACK);r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest();r['fallbackAttempts']=count;r['pageErrors']=err;r['httpErrors']=http
    assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'] and r['ready'] and r['ice'] and r['variant']==variant and not r['earth'] and r['geoClaim'] and not err and not http and not h['glErrors'],r
    if fallback:assert count==2,count
    results[variant]=r;(OUT/'preview-results.json').write_text(json.dumps(results,indent=2));print('RESULT',variant,'exact',r['baseHash'][:12],r['heightHash'][:12],'attempts',count,flush=True);await c.close()
  finally:await b.close()
if __name__=='__main__':
 try:asyncio.run(main())
 finally:srv.shutdown()
