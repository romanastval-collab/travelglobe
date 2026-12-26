"""Real integrated preview, fixture only; exact GPU readback, cold/offline/fallback."""
from pathlib import Path
import sys,os,asyncio,json,hashlib,http.server,threading,functools
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M7-PREVIEW.txt').is_file()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
from playwright.async_api import async_playwright
REF=json.loads((ROOT/'experiments/overview/browser-results.json').read_text())['baseline']
OUT=ROOT/'.baseline-out'/'m7';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
MODE=os.getenv('MODE','all')
async def main():
 results={}
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
  async def context(sw='block',fixture=True):
   c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers=sw,is_mobile=True,has_touch=True)
   if fixture:await c.add_init_script(INIT)
   await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
   pg=await c.new_page();err=[];http=[];pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
   return c,pg,err,http
  async def check(c,pg,err,http,label,q,early=False,fallback=False,sw=False):
   print('START',label,flush=True)
   await pg.goto(BASE+q,wait_until='domcontentloaded',timeout=90000)
   await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
   r=await pg.evaluate("""()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-')).map(e=>[e.name,Math.round(e.startTime)])),scratch:!!_fields.tScr,earth:!!_dbg.earth,at1:!!_fields.at1,at2:!!_fields.at2,variant:window.__m4SkyProbe?.state().variant,stats:document.querySelector('#stats')?.innerText,resources:performance.getEntriesByType('resource').filter(e=>/hl6-2048|ice6|borders-lo/.test(e.name)).map(e=>({path:e.name.split('/').pop(),start:Math.round(e.startTime),end:Math.round(e.responseEnd),transfer:e.transferSize}))})""")
   h=await pg.evaluate(READBACK)
   for k in ('base','height'):r[k+'Hash']=hashlib.sha256(h[k].encode()).hexdigest()
   for k in ('sw','ready','ice','glErrors','canvas'):r[k]=h[k]
   r['errors']=err[:];r['httpErrors']=http[:]
   results[label]=r;(OUT/'probe-results.json').write_text(json.dumps(results,indent=2))
   assert r['baseHash']==REF['baseHash'] and r['heightHash']==REF['heightHash'] and r['ready'] and r['ice'] and r['canvas']=='globe' and not r['glErrors'] and not err and not http,r
   assert not r['scratch'] and not r['earth'] and not r['at1'] and not r['at2'],r
   assert ('w-m3-hl-take' in r['marks'])==(early and not fallback),r
   if sw:assert r['sw'],r
   if fallback:assert any(x['path']=='ice6.webp' for x in r['resources']),r
   print('RESULT',label,json.dumps({k:r.get(k) for k in ('fcp','sw','scratch','earth','at1','at2','stats')}|{k:r['marks'].get(k) for k in ('w-fields','w-hl','w-end','w-m3-hl-post','w-m3-hl-take')}),flush=True)
   return r
  try:
   if MODE in ('all','compare'):
    for idx,early in enumerate([False,True,True,False]):
     c,pg,err,http=await context();await check(c,pg,err,http,f"{'early' if early else 'control'}-{idx+1}",'?demo=1&m4visual=1'+('&m7early=1' if early else ''),early);await c.close()
   if MODE in ('all','fallback'):
    c,pg,err,http=await context()
    await c.route('**/img/hl6-2048-packed-experiment.webp',lambda r:r.abort())
    await check(c,pg,err,http,'missing-packed','?demo=1&m7early=1',True,True);await c.close()
   if MODE in ('all','offline'):
    c,pg,err,http=await context('allow');await pg.goto(BASE+'tests/fixtures/trips_main.json');await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}");await until(pg,'navigator.serviceWorker.controller',timeout=120000);await c.set_offline(True)
    await check(c,pg,err,http,'install-only-offline','?demo=1&m7early=1&m6visual=C',True,sw=True);await c.close()
   if MODE in ('all','empty'):
    c,pg,err,http=await context(fixture=False)
    await pg.goto(BASE+'?m7snow=1',wait_until='domcontentloaded',timeout=90000)
    await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash')",timeout=120000)
    stats=await pg.locator('#stats').inner_text();assert 'Travel Lights' in stats,stats
    css=await pg.evaluate("""()=>({font:getComputedStyle(document.querySelector('#stats .n')).fontSize,skin:_fields.skinNow,gl:_fields.gl.getError(),title:document.querySelector('#stats').innerText})""")
    assert not css['gl'] and not err and not http,css
    results['latest-main-empty-ui']=css;(OUT/'probe-results.json').write_text(json.dumps(results,indent=2));print('EMPTY',css,flush=True);await c.close()
  finally:await b.close()
if __name__=='__main__':
 try:asyncio.run(main())
 finally:srv.shutdown()
