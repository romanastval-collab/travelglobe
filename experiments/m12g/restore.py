"""Real application WebGL: test actual main-program uniform state and two context-loss cycles.
No large synchronous texture readbacks, which previously blocked even control on SwiftShader.
"""
import asyncio,os,sys,json,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1'
OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'browser-gpu-results.json')))
state={'status':'started','events':[],'samples':[],'errors':[],'console':[]}
def save():OUT.write_text(json.dumps(state,indent=2))
async def run():
 async with async_playwright() as p:
  args=['--no-sandbox','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  if os.getenv('GPU','swiftshader')=='swiftshader':args+=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
  b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
  try:
   c=await b.new_context(viewport={'width':160,'height':320},device_scale_factor=1,reduced_motion='reduce',service_workers='block',is_mobile=True,has_touch=True)
   await c.add_init_script(INIT+""";document.addEventListener('webglcontextlost',e=>console.log('M12F LOST '+e.target.id),true);document.addEventListener('webglcontextrestored',e=>console.log('M12F RESTORED '+e.target.id),true)""")
   pg=await c.new_page()
   def log(m):
    if 'M12F ' in m.text or m.type in ['warning','error']:
     state['console'].append(m.text[:300]);save()
   pg.on('console',log);pg.on('pageerror',lambda e:state['errors'].append(str(e)))
   await pg.goto(BASE+Q,wait_until='domcontentloaded',timeout=60000)
   async def ev(s,limit=20):return await asyncio.wait_for(pg.evaluate(s),limit)
   snap="""()=>{const f=window._fields,g=window._dbg?.globe;return{ready:f?.ready,ok:f?.ok,lost:f?.lost,glLost:f?.gl?.isContextLost(),height:!!f?.tHL,ice:f?.iceOn,epoch:f?.initEpoch,restored:f?.restoredN||0,token:f?.m12fDetailToken||0,loading:f?.loading,loading2:f?.loading2,discarded:f?.m12fDiscarded||0,retired:f?.m12gRetired||0,workerPending:f?.wkQ?.size||0,guard:f?.m12fRecovery,gen:f?.gen,baseGen:f?.baseGen,frames:g?._nR,fg:g?._FG,splash:!!document.querySelector('#splash'),jobs:f?.jobs?.map(j=>j.type),marks:performance.getEntriesByType('mark').filter(e=>['w-fstart','w-fields','w-hl'].includes(e.name)).map(e=>[e.name,Math.round(e.startTime)])}}"""
   async def poll(fn,label,seconds=35):
    t=time.monotonic()
    while time.monotonic()-t<seconds:
     v=await ev(snap);state['samples'].append({'phase':label,'elapsed':round(time.monotonic()-t,2),**v});save()
     if fn(v):return v
     await asyncio.sleep(.35)
    raise TimeoutError(label)
   ready=lambda v: v['ready'] and v['ok'] and v['height'] and v['ice'] and not v['splash'] and not v['glLost'] and v['baseGen']==[v['gen'],v['gen']]
   initial=await poll(ready,'initial')
   state['initialRenderer']=await ev("()=>{const gl=_fields.gl;return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER)}")
   # Test first real render after context restoration and avoid late diagnostic reads.
   await ev("()=>{_dbg.ui.touched=true;if(window._stepProbe)_stepProbe.done=true;return true}")

   cycles=int(os.getenv('CYCLES','2'))
   async def restore_pixel():
    return await ev("""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl;g.lon0=15;g.lat0=45;g.k=1;g.mapMode=false;g.curv=1;g.moving=false;g.interacting=false;f.setStep(1);f.hlT0=-1e9;f.lit=1;g.frame();f.draw(g.ctx,g);const b=new Uint8Array(16*16*4);let x=Math.floor(gl.drawingBufferWidth/2)-8,y=Math.floor(gl.drawingBufferHeight/2)-8;gl.readPixels(x,y,16,16,gl.RGBA,gl.UNSIGNED_BYTE,b);return{nonzero:b.some(v=>v!==0),error:gl.getError(),hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')}}""",20)
   if os.getenv('RESTORE_SAMPLE')=='1':
    state['beforeRestoreSample']=await restore_pixel();save()
   for i in range(1,cycles+1):
    state['events'].append({'trigger':i,**await ev("""async()=>{const f=_fields;window.__m12fLC=f.gl.getExtension('WEBGL_lose_context');if(!__m12fLC)throw Error('no loss extension');const ids=f.wkQ?.size||0;
      // A real worker request queued using the original exact compressed WebP.
      // Trigger loss in this same task, before its result can be handled.
      const buf=await f.bins.get('base'); if(buf){f.bitmaps(()=>[{buf:buf.slice(0,104538),w:2048,h:2048}]).then(out=>{for(const part of out)for(const im of part)im.close();window.__m12gTestOutcome='resolved'},e=>window.__m12gTestOutcome=e.m12gStale?'stale':String(e));}
      const pending=f.wkQ?.size||0;__m12fLC.loseContext();return {ids,pending};}""")});save()
    lost=await poll(lambda v:v['lost'] and v['glLost'],f'lost-{i}',12)
    assert lost['loading']==0 and lost['loading2']==0 and not lost['jobs']
    state['events'].append({'lost':i,'token':lost['token'],'retired':lost['retired'],'outcome':await ev("()=>window.__m12gTestOutcome||null")});save()
    await asyncio.sleep(.7)
    await ev("()=>{setTimeout(()=>__m12fLC.restoreContext(),0);return true}")
    re=await poll(lambda v:ready(v) and v['restored']>=i,f'restored-{i}',45)
    await ev("()=>{_dbg.globe.dirty=true;return true}")
    rendered=await poll(lambda v:ready(v) and v['fg'] and v['frames']>re['frames'],f'frame-{i}',20)
    err=await ev("()=>({error:_fields.gl.getError(),lost:_fields.gl.isContextLost(),fg:_dbg.globe._FG})")
    assert err['error']==0 and not err['lost'] and err['fg'],err
    state['events'].append({'restored':i,'epoch':rendered['epoch'],'frames':rendered['frames'],'gl':err});save()
    print('RESTORED',i,rendered['epoch'],err,flush=True)
   state['lifecyclePass']=cycles>0;state['cyclesRequested']=cycles;save()
   if os.getenv('RESTORE_SAMPLE')=='1':
    try:
     state['afterRestoreSample']=await restore_pixel()
     state['restoreSampleExact']=state['afterRestoreSample']['nonzero'] and state['beforeRestoreSample']['hash']==state['afterRestoreSample']['hash'] and state['afterRestoreSample']['error']==0
    except Exception as e:state['restoreSampleFailure']=repr(e)
    save()
    if os.getenv('RESTORE_ONLY')=='1':
     state['status']='single lifecycle pass; sample '+('exact' if state.get('restoreSampleExact') else 'not verified');save();return
   # Test whole actual draw path, not a synthetic GL program. Capture issued
   # uniforms keyed by real main program locations and compare state on each draw.
   # Same geometry, shader, texture, viewport; freeze streaming only for this paired test.
   state['uniformTest']=await ev("""()=>{
    const f=_fields,g=_dbg.globe,gl=f.gl,loc=new Map(Object.entries(f.u).filter(([,v])=>v!=null).map(([k,v])=>[v,k]));
    const saved={k:g.k,lon0:g.lon0,lat0:g.lat0,mapMode:g.mapMode,curv:g.curv,dpr:g.dpr,moving:g.moving,interacting:g.interacting,step:f.step};
    const oldStream=f.stream,oldPump=f.pump,old=f.m12fUniforms,methods={},rows=[];
    let values={},submitted=0;
    for(const m of ['uniform1f','uniform2f','uniform3f','uniform3fv','uniform4f']){
      methods[m]=gl[m];gl[m]=function(l,...args){
        if(loc.has(l)){let a=m==='uniform3fv'?Array.from(args[0]):args;values[loc.get(l)]=a.map(Math.fround);submitted++;}
        return methods[m].call(this,l,...args);
      };
    }
    const poses=[
      [15,45,1,false],[16,45,1,false],[-75,25,1,false],[150,-10,1,false],
      [15,45,1.5,false],[15,45,4,false],[15,45,12,false],[15,0,1,true],
      [20,0,1,true],[15,45,1,false]
    ];
    try{
      f.stream=()=>{};f.pump=()=>{};f.hlT0=-1e9;f.lit=1;g.moving=false;g.interacting=false;
      for(const flag of [false,true]){
        f.m12fUniforms=flag;f.m12fUniformCache.clear();values={};submitted=0;const run=[];
        for(const [lon,lat,k,map] of poses){
          g.lon0=lon;g.lat0=lat;g.k=k;g.mapMode=map;g.curv=map?0:1;g.frame();
          const before=submitted,t=performance.now();const ok=f.draw(g.ctx,g);
          run.push({lon,lat,k,map,ok,calls:submitted-before,ms:performance.now()-t,state:JSON.stringify(Object.fromEntries(Object.entries(values).sort(([a],[b])=>a.localeCompare(b))))});
        }
        rows.push(run);
      }
      return {rows,exact:rows[0].every((r,i)=>r.ok&&rows[1][i].ok&&r.state===rows[1][i].state),
        baseCalls:rows[0].reduce((a,r)=>a+r.calls,0),candidateCalls:rows[1].reduce((a,r)=>a+r.calls,0),gl:gl.getError()};
    }finally{
      for(const [m,fn] of Object.entries(methods))gl[m]=fn;
      f.stream=oldStream;f.pump=oldPump;f.m12fUniforms=old;f.m12fUniformCache.clear();Object.assign(g,saved);g.frame();g.dirty=true;
    }
   }""",65)
   assert state['uniformTest']['exact'] and state['uniformTest']['gl']==0 and state['uniformTest']['candidateCalls']<state['uniformTest']['baseCalls'],state['uniformTest']
   state['status']='lifecycle and uniform-state pass' if cycles else 'uniform-state pass';save()
   print('UNIFORM',state['uniformTest']['baseCalls'],state['uniformTest']['candidateCalls'],flush=True)
   # Bounded low-size default framebuffer sample, after lifecycle results saved.
   # Not a texture hash and not required for the lifecycle result.
   try:
    state['sample']=await ev("""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl;g.k=1;g.mapMode=false;g.curv=1;g.lon0=15;g.lat0=45;g.frame();const out=[];
      for(const flag of [false,true]){f.m12fUniforms=flag;f.m12fUniformCache.clear();f.draw(g.ctx,g);const b=new Uint8Array(16*16*4);gl.readPixels(Math.floor(gl.drawingBufferWidth/2)-8,Math.floor(gl.drawingBufferHeight/2)-8,16,16,gl.RGBA,gl.UNSIGNED_BYTE,b);out.push({nonzero:b.some(x=>x!==0),error:gl.getError(),hash:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('')})}
      return{out,exact:out[0].nonzero&&out[0].hash===out[1].hash&&out.every(x=>x.error===0)}}""",18)
   except Exception as e:state['sampleFailure']=repr(e)
   save()
  except Exception as e:
   state['failure']=repr(e);state['status']='partial or failed';save();print('FAIL',repr(e),flush=True)
  finally:
   try:await asyncio.wait_for(b.close(),5)
   except Exception:pass
try:asyncio.run(run())
finally:srv.shutdown();save()
