"""Actual production Fields.init / restore / pump, original GPU textures, tiny canvas.
No full app or splash/animation timing inference. Test-only synthetic nonempty LUT and exact hidden gate; compare GPU pixel samples.
"""
import asyncio,sys,os,json,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve();OUT=Path(os.getenv('OUT',str(Path(__file__).with_name('rig-results.json'))))
REQ=[];CRITICAL={'/img/fv4/base.webp','/img/fv4/blocks.json','/img/fields_ids.json','/img/hl6-2048-packed-experiment.webp'}
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=self.path.split('?')[0];REQ.append(path)
  if path=='/m12j-rig':
   b=b'<!doctype html><canvas id="fields" width="16" height="16"></canvas><script src="/js/fields-early-m3.js"></script>'
   self.send_response(200);self.send_header('Content-Type','text/html');self.send_header('Content-Length',str(len(b)));self.send_header('Cache-Control','no-store');self.end_headers();self.wfile.write(b);return
  return super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/m12j-rig?m7early=1&m12coldnative=1&m12relief=1&m12frecovery=1&m12grecovery=1&m12hprofile=1&m12hretain=1&m12hlifecycle=1&m11pump=1'
out={'status':'started','cases':{}}
def save():OUT.write_text(json.dumps(out,indent=2))
INIT="""async({inject,life})=>{
 const {Fields}=await import('/js/fields.js'),canvas=document.getElementById('fields');
 const hooks=[],times=[],oldCompile=WebGLRenderingContext.prototype.compileShader;
 let ext=null,first=true;
 canvas.addEventListener('webglcontextlost',e=>{hooks.push({event:'lost',t:performance.now(),prevented:e.defaultPrevented});if(inject&&hooks.length===1)setTimeout(()=>ext.restoreContext(),700)});
 canvas.addEventListener('webglcontextrestored',()=>hooks.push({event:'restored',t:performance.now()}));
 if(inject)WebGLRenderingContext.prototype.compileShader=function(...a){
   const r=oldCompile.apply(this,a);
   if(first){first=false;ext=this.getExtension('WEBGL_lose_context');if(!ext)throw Error('no loss extension');times.push('loss-inside-compile');ext.loseContext()}
   return r;
 };
 let f;
 try{f=new Fields()}finally{WebGLRenderingContext.prototype.compileShader=oldCompile;}
 const original=f.readyP,styles=new Map([['US','visited'],['FR','wish'],['JP','transit']]);
 const gate={canRender:()=>!!(f.ready&&f.tHL)},g={styles,selected:'US',plans:0,isoOf:x=>x,canvas,_m12FrameGate:gate};
 canvas.style.visibility='hidden';document.documentElement.classList.add('still-wait-surface');
 if(f.m12iKick)f.m12iArm(g,gate);
 window.rig={f,canvas,hooks,times,original,styles,ext:null,stop:false,loopError:null};
 // Use exactly the production LUT and queue pump, no animation or full app.
 function tick(){try{
   if(f.ok&&!f.lost&&!f.m12hLost&&!f.gl.isContextLost()){
     if(f.m12iKick){if(f.m12iGate!==gate||f.m12iArmEpoch!==f.initEpoch)f.m12iArm(g,gate);}
     else{if(f.ids&&!f.lutKey)f.setLut(g,styles,'US',0,x=>x,null);if(f.jobs.length&&f.lutKey)f.pump(null,true);}
   }
 }catch(e){rig.loopError=String(e);}
 if(!rig.stop)setTimeout(tick,10);}
 tick();return {ok:f.ok,epoch:f.initEpoch,lifecycle:f.m12hLifecycle,retain:f.m12hRetain};
}"""
SNAP="""async()=>{const {f,hooks,times,original}=rig;let retained=null;
 if(f.m12hSources?.has('height')){const b=await Promise.race([f.m12hSources.get('height'),Promise.resolve('pending')]);if(b instanceof Blob)retained={size:b.size,type:b.type};}
 return{ready:f.ready,ok:f.ok,lost:!!f.lost,hardLost:!!f.m12hLost,glLost:f.gl?.isContextLost(),height:!!f.tHL,ice:!!f.iceOn,epoch:f.initEpoch,restored:f.restoredN||0,lostN:f.lostN||0,retired:f.m12gRetired||0,gen:f.gen,baseGen:f.baseGen,jobs:f.jobs.length,workerPending:f.wkQ?.size||0,metadataRetained:!!f.m12hSources?.has('metadata'),retained,readySame:f.readyP===original,hooks,times,loopError:rig.loopError,
 marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-m12h-')||x.name.startsWith('w-m12i-')||x.name==='w-m11-boot-task'||['w-fstart','w-m9-shaders-start','w-m9-shaders-end','w-fd','w-fields','w-hl','w-hl-decoded','w-hl-uploaded'].includes(x.name)).map(x=>[x.name,Math.round(x.startTime)])};}"""
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   for name,inject,life in [('control',False,False),('candidate',False,True),('loss-during-compile',True,True)]:
    if os.getenv('CASES') and name not in os.getenv('CASES').split(','):continue
    c=await b.new_context(viewport={'width':160,'height':320},service_workers='block');pg=await c.new_page();row=out['cases'][name]={'errors':[],'console':[],'samples':[],'stages':[]};save();before=len(REQ)
    pg.on('pageerror',lambda e:row['errors'].append(str(e)))
    pg.on('console',lambda m:row['console'].append(m.text[:300]) if m.type in ('warning','error') else None)
    async def ev(s,arg=None,limit=30):return await asyncio.wait_for(pg.evaluate(s,arg),limit)
    async def poll(fn,phase,limit=55):
     t=time.monotonic()
     while time.monotonic()-t<limit:
      v=await ev(SNAP,limit=20);row['samples'].append({'phase':phase,**v});save()
      if fn(v):return v
      if v.get('loopError'):raise RuntimeError(v['loopError'])
      await asyncio.sleep(.25)
     raise TimeoutError(phase)
    ready=lambda v:v['ready'] and v['ok'] and v['height'] and v['ice'] and not v['glLost'] and v['baseGen']==[v['gen'],v['gen']] and v['jobs']==0
    try:
     await pg.goto(base+('&m12ikick=1&m12ifast=1&m12jverify=1' if life else ''),wait_until='domcontentloaded')
     row['init']=await ev(INIT,{'inject':inject,'life':life},limit=35);save()
     r=await poll(lambda v:ready(v) and (not inject or v['restored']>=1),'initial');row['stages'].append({'stage':'initial',**r});save()
     print('READY',name,r['epoch'],r['restored'],r['retained'],flush=True)
     # Read just three 4x4 regions per actual GPU texture in one call, no global readback.
     sample="""()=>{const f=rig.f,gl=f.gl,fb=gl.createFramebuffer(),out={};
       try{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);for(const [n,t,w,h] of [['base',f.tBase,4096,2048],['height',f.tHL,2048,1024]]){
       gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
       if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('incomplete '+n);out[n]=[];
       for(const [x,y] of [[0,0],[w/2,h/2],[w-4,h-4]]){const a=new Uint8Array(64);gl.readPixels(x,y,4,4,gl.RGBA,gl.UNSIGNED_BYTE,a);out[n].push([...a]);}
       }out.error=gl.getError();return out;}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);}}"""
     try:row['initialPixels']=await ev(sample,limit=18)
     except Exception as e:row['pixelFailure']=repr(e)
     save()
     if life:
      assert any(x[0]=='w-m12i-lut' for x in r['marks']),r
      assert any(x[0]=='w-m11-boot-task' for x in r['marks']),r
      assert r['retained'] and r['retained']['size']==1773862 and r['metadataRetained'],r
      if inject:assert r['readySame'] and 'loss-inside-compile' in r['times'] and r['restored']>=1
      if not inject:
       # No service worker and no network at all. Recreating a context must
       # use the retained compressed source and metadata. No request allowed.
       await c.set_offline(True);cnt=len(REQ)
       for i in range(1,3):
        old=r['restored']
        await ev("()=>{rig.ext=rig.f.gl.getExtension('WEBGL_lose_context');rig.ext.loseContext();return true}",limit=20)
        lost=await poll(lambda v:v['glLost'] and v['hardLost'],f'lost-{i}',10)
        row['stages'].append({'stage':f'lost-{i}',**lost});save()
        await asyncio.sleep(.65)
        await ev("()=>{rig.ext.restoreContext();return true}",limit=20)
        r=await poll(lambda v:ready(v) and v['restored']>old,f'restored-{i}')
        row['stages'].append({'stage':f'restored-{i}',**r});save();print('OFFLINE RESTORED',i,r['epoch'],flush=True)
        if 'initialPixels' in row:
         try:
          pix=await ev(sample,limit=18);row.setdefault('restoredPixels',[]).append({'exact':pix==row['initialPixels'],'error':pix['error']});save()
         except Exception as e:row.setdefault('pixelFailures',[]).append(repr(e))
       row['offlineCriticalRequests']=[q for q in REQ[cnt:] if q in CRITICAL];assert not row['offlineCriticalRequests']
     row['status']='PASS';row['requests']={q:REQ[before:].count(q) for q in sorted(CRITICAL)}
    except Exception as e:row['status']='FAILED';row['failure']=repr(e);print('FAIL',name,repr(e),flush=True)
    finally:
     save();await c.close()
   out['status']='complete';save()
  finally:await b.close()
try:asyncio.run(run())
finally:save();srv.shutdown()
