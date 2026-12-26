"""CDP precise coverage: isolate non-critical JS executed before globe handoff.
Diagnostic with instrumentation, not a startup performance benchmark."""
import asyncio,sys,json,os,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1'
OUT=Path(__file__).with_name('coverage-results.json')
r={'status':'started','diagnostic':'precise coverage overhead; not performance timing; UTF-16 code units, not network bytes'}
def save():OUT.write_text(json.dumps(r,indent=2))
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
  try:
   c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True);await c.add_init_script(INIT)
   page=await c.new_page();cdp=await c.new_cdp_session(page)
   await cdp.send('Profiler.enable');await cdp.send('Profiler.startPreciseCoverage',{'callCount':True,'detailed':True})
   await page.goto(BASE+Q,wait_until='domcontentloaded',timeout=60000)
   deadline=time.monotonic()+40
   while time.monotonic()<deadline:
    s=await asyncio.wait_for(page.evaluate("()=>({ready:!!_fields?.ready,hl:!!_fields?.tHL,splash:!!document.querySelector('#splash')})"),10)
    if s['ready'] and s['hl'] and not s['splash']:break
    await asyncio.sleep(.15)
   else:raise TimeoutError('handoff')
   cov=(await cdp.send('Profiler.takePreciseCoverage'))['result']
   await cdp.send('Profiler.stopPreciseCoverage')
   mods=[]
   for x in cov:
    if not x['url'].startswith(BASE+'js/'):continue
    file=x['url'].split('/')[-1];src=(PREVIEW/'js'/file).read_text();size=len(src.encode('utf-16-le'))//2
    ranges=[];names=[]
    for f in x['functions']:
     rr=f['ranges'][0]
     if not rr['count'] and f['functionName']:
      a,z=rr['startOffset'],rr['endOffset'];ranges.append((a,z));names.append({'name':f['functionName'],'units':z-a})
    spans=[]
    for a,z in sorted(ranges):
     if spans and a<=spans[-1][1]:spans[-1][1]=max(spans[-1][1],z)
     else:spans.append([a,z])
    unused=sum(z-a for a,z in spans)
    mods.append({'module':file,'units':size,'uninvokedFunctionUnitsLowerBound':unused,'pct':round(100*unused/size,1),'largestUninvoked':sorted(names,key=lambda z:z['units'],reverse=True)[:15]})
   r['modules']=sorted(mods,key=lambda v:v['uninvokedFunctionUnitsLowerBound'],reverse=True);r['status']='complete';save()
   print(json.dumps(r['modules'][:3]),flush=True)
  except Exception as e:r['status']='failed';r['error']=repr(e);save();print(repr(e),flush=True)
  finally:
   try:await asyncio.wait_for(b.close(),5)
   except Exception:pass
try:asyncio.run(main())
finally:srv.shutdown()
