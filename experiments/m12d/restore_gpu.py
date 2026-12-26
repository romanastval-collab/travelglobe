"""Bounded real context-loss probe; captures the last observable state even on renderer failure."""
import asyncio,os,sys,json,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
from fields_memory401_browser import READBACK
import hashlib
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1'
Q+='&m12drestore=1'+os.getenv('EXTRA','')
OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'restore-gpu.json')))
state={'status':'started','events':[],'samples':[],'console':[],'errors':[]}
def save():OUT.write_text(json.dumps(state,indent=2))
async def bounded(p,expr,s=10):return await asyncio.wait_for(p.evaluate(expr),s)
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path='/tmp/chromium',args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'])
  try:
   c=await b.new_context(viewport={'width':int(os.getenv('WIDTH','160')),'height':int(os.getenv('HEIGHT','320'))},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True,reduced_motion='reduce')
   await c.add_init_script(INIT+""";document.addEventListener('webglcontextlost',e=>console.log('M12C EVENT LOST '+e.target.id),true);document.addEventListener('webglcontextrestored',e=>console.log('M12C EVENT RESTORED '+e.target.id),true)""")
   pg=await c.new_page()
   def log(msg):
    line=msg.text
    if 'M12C EVENT' in line or 'M12D GPU' in line or msg.type in ['warning','error']:
     state['console'].append(line[:500]);save()
     if 'M12C EVENT' in line or 'M12D GPU' in line:print(line,flush=True)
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
   # Tiny exact texture sampling; explicitly trace which synchronous GL call
   # fails after restored context rather than inferring from an opaque timeout.
   sample="""()=>{const f=_fields,gl=f.gl,fb=gl.createFramebuffer(),out={};console.log('M12D GPU create fb');gl.bindFramebuffer(gl.FRAMEBUFFER,fb);for(const [name,tex,w,h] of [['base',f.tBase,4096,2048],['height',f.tHL,2048,1024]]){console.log('M12D GPU attach '+name);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('FBO '+name);console.log('M12D GPU FBO complete '+name);const bytes=new Uint8Array(4*4*4),v=[];for(let i=0;i<8;i++){if(i===0)console.log('M12D GPU before read '+name);gl.readPixels((i*571+123)%(w-4),(i*251+51)%(h-4),4,4,gl.RGBA,gl.UNSIGNED_BYTE,bytes);if(i===0)console.log('M12D GPU after read '+name);v.push(...bytes);}out[name]=v;}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);out.err=gl.getError();return out;}"""
   before=await bounded(pg,sample,20);state['beforeSample']={k:hashlib.sha256(bytes(before[k])).hexdigest() for k in ['base','height']};state['beforeGL']=before['err'];save()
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
   state['afterReadyState']=await bounded(pg,"()=>{const g=_dbg.globe,f=_fields;_dbg.ui.touched=true;return{n:g._nR,err:f.gl.getError(),lost:f.gl.isContextLost(),ready:f.ready,relief:!!f.tHL,guard:f.m12dRestore,fg:g._FG}}",10);save()
   await asyncio.sleep(.8)
   # The normal application renderer has resumed. For GL diagnosis alone,
   # pause it and test new 4x4 texture readback before testing large scene textures.
   await bounded(pg,"()=>{_dbg.globe.render=()=>{};return true}")
   state['smallFBO']=await bounded(pg,"""()=>{const gl=_fields.gl;console.log('M12D GPU small create');const t=gl.createTexture(),fb=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,4,4,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(64).fill(123));gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);const status=gl.checkFramebufferStatus(gl.FRAMEBUFFER);console.log('M12D GPU small pre-read');const px=new Uint8Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);console.log('M12D GPU small read done');gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);gl.deleteTexture(t);gl.bindTexture(gl.TEXTURE_2D,_fields.tBase);return {status,rgba:[...px],error:gl.getError()}}""",15);save()
   h=await bounded(pg,sample,20);state['hashes']={k:hashlib.sha256(bytes(h[k])).hexdigest() for k in ['base','height']};state['glErrors']=[h['err']] if h['err'] else [];state['sampleExact']=state['hashes']==state['beforeSample']
   state['status']='restored' if not state['glErrors'] and not state['errors'] and state['sampleExact'] and state['smallFBO']['rgba']==[123,123,123,123] else 'restore errors';save();print('RESULT',state['status'],state.get('hashes'),flush=True)
  except Exception as e:
   state['status']='failed or timed out';state['failure']=repr(e);save();print('FAIL',repr(e),flush=True)
  finally:
   try:await asyncio.wait_for(b.close(),5)
   except Exception:pass
try:asyncio.run(main())
finally:srv.shutdown();save()
