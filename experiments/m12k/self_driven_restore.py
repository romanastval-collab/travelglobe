"""M12k full app lifecycle: self-driven test instrumentation, after first ready deny critical source requests; no CDP-driven loss call.
Avoid diagnostic GL readback in full renderer; actual texture samples in rig.py.
"""
import asyncio,os,sys,json,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve();ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
OUT=Path(os.getenv('OUT',str(Path(__file__).with_name('self-driven-restore-results.json'))))
out={'status':'started','events':[],'errors':[],'console':[],'requests':[]}
lock=threading.Lock()
def save():
 with lock:OUT.write_text(json.dumps(out,indent=2))
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ['/img/fv4/base.webp','/img/fv4/blocks.json','/img/fields_ids.json','/img/hl6-2048-packed-experiment.webp']:
   out['requests'].append({'path':path,'phase':len(out['events'])})
   if any(x['type']=='initial-ready' for x in out['events']):self.send_error(503,'critical source unavailable for recovery test');return
  return super().do_GET()
 def do_POST(self):
  if self.path!='/__m12k_report':self.send_error(404);return
  try:
   x=json.loads(self.rfile.read(int(self.headers['Content-Length'])));out['events'].append(x);save();print('EVENT',x['type'],x.get('cycle'),x.get('t'),flush=True)
   self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1&m12hretain=1&m12hlifecycle=1&m12hprofile=1&m12jverify=1&m12jprofile=1&m12kbuffer=1&m12ktrace=1'+('&m12kreliefwake=1' if os.getenv('WAKE')=='1' else '')
SCRIPT=r"""(()=>{
 let state='initial',cycle=0,ext,frameBefore=0,oldRestored=0,breakAt=0,frameTimes=[],active=true,nextDiagnostic=0;
 const snapshot=()=>{
  const f=window._fields,g=window._dbg?.globe;
  return{ready:f?.ready,ok:f?.ok,lost:!!f?.lost,hardLost:!!f?.m12hLost,height:!!f?.tHL,ice:!!f?.iceOn,gen:f?.gen,baseGen:f?.baseGen,epoch:f?.initEpoch,restored:f?.restoredN||0,fullSubmitted:performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f?.initEpoch),lostN:f?.lostN||0,retired:f?.m12gRetired||0,jobs:f?.jobs?.length,fg:g?._FG,frames:g?._nR,splash:!!document.querySelector('#splash'),renderer:document.querySelector('#fields')?.id,marks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-m12h-')||x.name.startsWith('w-m12j-')||x.name.startsWith('w-m12k-')||['w-fstart','w-m9-shaders-start','w-m9-shaders-end','w-fields','w-hl','w-hl-decoded','w-fd','w-end','w-intro-surface-visible','w-m12b-ready-frame'].includes(x.name)).map(x=>[x.name,Math.round(x.startTime),x.detail]),fcp:performance.getEntriesByName('first-contentful-paint').at(-1)?.startTime};
 };
 const send=(type,extra={})=>{try{fetch('/__m12k_report',{method:'POST',body:JSON.stringify({type,cycle,t:Math.round(performance.now()),...snapshot(),...extra}),keepalive:true}).catch(()=>{});}catch{}};
 document.addEventListener('webglcontextlost',e=>{if(e.target.id==='fields'){send('lost-event');setTimeout(()=>{send('restoring');try{ext.restoreContext()}catch(e){send('restore-error',{error:String(e)})}},700)}},true);
 document.addEventListener('webglcontextrestored',e=>{if(e.target.id==='fields')send('restored-event')},true);
 const ready=s=>s.ready&&s.ok&&s.height&&s.ice&&!s.hardLost&&s.baseGen?.every(x=>x===s.gen)&&s.fg&&s.fullSubmitted&&!s.splash&&s.jobs===0;
 function tick(){
   if(!active)return;
   const s=snapshot();
   if(state==='initial'&&ready(s)){send('initial-ready');state='settle';breakAt=performance.now()+900;}
   if(state==='settle'&&performance.now()>=breakAt){
     cycle++;frameBefore=s.frames||0;oldRestored=s.restored;state='waiting';nextDiagnostic=performance.now()+8000;send('loss-trigger');
     try{ext=_fields.gl.getExtension('WEBGL_lose_context');if(!ext)throw Error('no extension');ext.loseContext()}catch(e){send('loss-error',{error:String(e)});state='done';active=false}
   }else if(state==='waiting'&&ready(s)&&s.restored>oldRestored&&(s.frames||0)>frameBefore){
     send('fully-restored');if(cycle>=2){state='done';active=false;send('done');}else{state='settle';breakAt=performance.now()+900;}
   }
   if(state==='waiting'&&performance.now()>=nextDiagnostic){nextDiagnostic=performance.now()+8000;send('waiting-heartbeat',{now:performance.now(),hlT0:window._fields?.hlT0,dirty:window._dbg?.globe?.dirty});}
   if(active)setTimeout(tick,100);
 }
 setTimeout(tick,100);
})();"""
async def run():
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   c=await b.new_context(viewport={'width':160,'height':320},device_scale_factor=1,reduced_motion='no-preference',service_workers='block',is_mobile=True,has_touch=True)
   await c.add_init_script(INIT+';'+SCRIPT)
   pg=await c.new_page();pg.on('pageerror',lambda e:out['errors'].append(str(e)));pg.on('console',lambda m:out['console'].append(m.text[:300]) if m.type in ('warning','error') else None)
   await pg.goto(f'http://127.0.0.1:{srv.server_port}/'+Q,wait_until='commit',timeout=30000)
   t=time.monotonic()
   while time.monotonic()-t<115:
    if any(e['type']=='done' for e in out['events']):break
    await asyncio.sleep(.4)
   out['status']='complete' if any(e['type']=='done' for e in out['events']) else 'timeout / incomplete';save()
  finally:
   try:await asyncio.wait_for(b.close(),10)
   except Exception:pass
try:asyncio.run(run())
except Exception as e:out['failure']=repr(e)
finally:save();srv.shutdown()
