"""Bounded real context-loss probe; captures the last observable state even on renderer failure."""
import asyncio,os,sys,json,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
from PIL import Image,ImageChops,ImageStat
import io
import hashlib
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1'
Q+=os.getenv('EXTRA','')
OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'restore-visual.json')))
state={'status':'started','events':[],'samples':[],'console':[],'errors':[]}
def save():OUT.write_text(json.dumps(state,indent=2))
async def bounded(p,expr,s=10):return await asyncio.wait_for(p.evaluate(expr),s)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path='/tmp/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
  try:
   c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True)
   await c.add_init_script(INIT+""";document.addEventListener('webglcontextlost',e=>console.log('M12C EVENT LOST '+e.target.id),true);document.addEventListener('webglcontextrestored',e=>console.log('M12C EVENT RESTORED '+e.target.id),true)""")
   pg=await c.new_page()
   def log(msg):
    line=msg.text
    if 'M12C EVENT' in line or msg.type in ['warning','error']:
     state['console'].append(line[:500]);save()
     if 'M12C EVENT' in line:print(line,flush=True)
   pg.on('console',log);pg.on('pageerror',lambda e:state['errors'].append(str(e)))
   await pg.goto(BASE+Q,wait_until='domcontentloaded',timeout=60000)
   snap="""()=>{const f=window._fields,g=window._dbg?.globe;return {ok:f?.ok,ready:f?.ready,lost:f?.lost,ice:f?.iceOn,height:!!f?.tHL,epoch:f?.initEpoch,restored:f?.restoredN||0,jobs:f?.jobs?.map(j=>j.type),gen:f?.gen,baseGen:f?.baseGen,splash:!!document.querySelector('#splash'),dirty:g?.dirty,frames:g?._nR,glLost:f?.gl?.isContextLost(),marks:performance.getEntriesByType('mark').filter(m=>['w-fstart','w-fields','w-hl','w-fhalf0','w-fhalf1'].includes(m.name)).map(m=>[m.name,Math.round(m.startTime)])}}"""
   async def poll(predicate,seconds,label):
    start=time.monotonic()
    while time.monotonic()-start<seconds:
     s=await bounded(pg,snap);state['samples'].append({'phase':label,'t':round(time.monotonic()-start,2),**s});save()
     if predicate(s):return s
     await asyncio.sleep(.5)
    raise TimeoutError(label)
   ready=lambda s:s['ready'] and s['height'] and s['ice'] and not s['splash'] and all(x==s['gen'] for x in s['baseGen'])
   await poll(ready,35,'initial')
   # Use actual browser compositor screenshot; unlike direct GPU texture
   # readback, this is the experience the user sees. Freeze camera only.
   async def shot():
    await bounded(pg,"()=>{const g=_dbg.globe;_dbg.ui.touched=true;g.lon0=15;g.lat0=40;g.k=1.3;g.dirty=true;return true}")
    await asyncio.sleep(2)
    await bounded(pg,"()=>{const g=_dbg.globe,f=_fields;return {fg:g._FG,ice:f.iceOn,err:f.gl.getError(),zoom:g.k}}")
    # Browser compositor, not gl.readPixels on restored large texture.
    box=await pg.locator('#globe').bounding_box()
    png=await asyncio.wait_for(pg.screenshot(clip=box,animations='disabled',timeout=15000),18)
    return Image.open(io.BytesIO(png)).convert('RGB')
   before=await shot();state['beforeHash']=hashlib.sha256(before.tobytes()).hexdigest();save()
   state['events'].append('initial full frame');save()
   print('INITIAL',state['samples'][-1],flush=True)
   await bounded(pg,"()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');__lc.loseContext()}")
   await poll(lambda s:s['lost'] and s['glLost'],10,'lost')
   print('LOST',flush=True)
   await asyncio.sleep(1)
   await bounded(pg,"()=>{__lc.restoreContext();return 'requested'}");state['events'].append('restore requested');save()
   print('RESTORE REQUESTED',flush=True)
   await poll(lambda s:ready(s) and s['restored']>0,35,'restore')
   state['contextReady']=True;save()
   after=await shot()
   state['afterHash']=hashlib.sha256(after.tobytes()).hexdigest()
   diff=ImageChops.difference(before,after);state['meanAbsRGB']=sum(ImageStat.Stat(diff).mean)/3
   state['lastGL']=await bounded(pg,"()=>{const f=_fields,g=_dbg.globe;return {err:f.gl.getError(),fg:g._FG,frames:g._nR,lost:f.gl.isContextLost(),ready:f.ready,relief:!!f.tHL}}")
   state['status']='visual pass' if state['meanAbsRGB']<1.5 and state['lastGL']['err']==0 and state['lastGL']['fg'] and not state['errors'] else 'visual mismatch';save();print('RESULT',state['status'],state.get('meanAbsRGB'),flush=True)
  except Exception as e:
   state['status']='failed or timed out';state['failure']=repr(e);save();print('FAIL',repr(e),flush=True)
  finally:
   try:await asyncio.wait_for(b.close(),5)
   except Exception:pass
try:asyncio.run(main())
finally:srv.shutdown();save()
