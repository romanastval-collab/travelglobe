"""Ordinary animated splash, same runtime/flag-off vs M12j (all use M12h; M12i opt-ins remain off). Passive browser telemetry.
No screenshot/readPixels or CDP evaluate in timed section. SwiftShader diagnostic only.
"""
import asyncio,os,sys,http.server,threading,functools,json,time
from pathlib import Path
from playwright.async_api import async_playwright
P=Path(sys.argv[1]).resolve();ROOT=Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT
OUT=Path(os.getenv('OUT',str(Path(__file__).with_name('startup-results.json'))))
out={'status':'started','rows':{}};lock=threading.Lock();ACTIVE=None
def save():
 with lock:OUT.write_text(json.dumps(out,indent=2))
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  if ACTIVE is not None and self.path.split('?')[0] in ['/img/fv4/base.webp','/img/hl6-2048-packed-experiment.webp','/img/fv4/blocks.json','/img/fields_ids.json']:
   ACTIVE['requests'].append(self.path.split('?')[0])
  return super().do_GET()
 def do_POST(self):
  if self.path!='/__m12j_startup':self.send_error(404);return
  try:
   v=json.loads(self.rfile.read(int(self.headers['Content-Length'])));ACTIVE['events'].append(v);save()
   print(ACTIVE['name'],v['type'],v.get('t'),flush=True);self.send_response(204);self.end_headers()
  except Exception:self.send_error(400)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1&m12hprofile=1&m12hretain=1&m12hlifecycle=1&m12jprofile=1'
SCRIPT=r"""(()=>{
 const frames=ts=>{let d=ts.slice(1).map((x,i)=>x-ts[i]).sort((a,b)=>a-b);return{n:d.length,p95:d.length?d[Math.ceil(d.length*.95)-1]:null,p99:d.length?d[Math.ceil(d.length*.99)-1]:null,max:d.length?d.at(-1):null,over50:d.filter(x=>x>50).length}};
 const send=(type,data)=>fetch('/__m12j_startup',{method:'POST',body:JSON.stringify({type,t:Math.round(performance.now()),...data}),keepalive:true}).catch(()=>{});
 let done=false,start=performance.now();
 function check(){
  if(done)return;const f=window._fields,g=window._dbg?.globe,marks=Object.fromEntries(performance.getEntriesByType('mark').map(x=>[x.name,Math.round(x.startTime)]));
  if(f?.ready&&f.tHL&&f.iceOn&&g?._FG&&f.baseGen.every(x=>x===f.gen)&&!document.querySelector('#splash')&&marks['w-end']){
   done=true;const fcp=performance.getEntriesByName('first-contentful-paint').at(-1)?.startTime,clock=performance.getEntriesByName('w-m12-splash-clock').at(-1)?.detail,hand=performance.getEntriesByName('w-m12-handoff').at(-1)?.detail;
   const m=performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-m3-job-')||x.name.startsWith('w-m3-pump-')||x.name.startsWith('w-m12h-')||x.name.startsWith('w-m12i-')||x.name.startsWith('w-m12j-')||x.name.startsWith('w-m3-post')||x.name.startsWith('w-m3-decode')||x.name.startsWith('w-fhalf')).map(x=>[x.name,Math.round(x.startTime)]);
   send('ready',{fcp,clock,hand,marks,m,splashFrames:frames((window.__visualFrames||[]).filter(x=>x>=(fcp||0)&&x<=marks['w-end'])),jmarks:performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-m12j-')||x.name==='w-m12b-ready-frame').map(x=>({name:x.name,t:Math.round(x.startTime),detail:x.detail})),step:f.step,baseGen:f.baseGen,gen:f.gen,fg:g._FG,visible:document.elementFromPoint(g.cx,g.cy)?.id});
   // Test-only synthetic camera motion, same production render loop, not real touch.
   const before={lon:g.lon0,lat:g.lat0,k:g.k},t0=performance.now(),n0=g._nR||0,ts=[],draw=[];let prev=n0;_dbg.ui.touched=true;g.interacting=true;
   function motion(t){ts.push(t);if((g._nR||0)!==prev){prev=g._nR;draw.push(g._msR);}
     g.lon0=before.lon+(t-t0)*.04;g.dirty=true;
     if(t-t0<1200)requestAnimationFrame(motion);else{g.interacting=false;g.lon0=before.lon;g.lat0=before.lat;g.k=before.k;g.dirty=true;send('motion',{frameStats:frames(ts),rendered:(g._nR||0)-n0,draw,step:f.step,fg:g._FG});}
   }requestAnimationFrame(motion);
  }else if(performance.now()-start<50000)setTimeout(check,100);else send('not-ready',{marks});
 }
 setTimeout(check,100);
})();"""
async def run():
 global ACTIVE
 async with async_playwright() as p:
  b=await p.chromium.launch(executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),headless=True,args=['--no-sandbox','--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
  try:
   for i,name in enumerate(os.getenv('ORDER','control,order,size,candidate').split(','),1):
    row=ACTIVE=out['rows'][f'{name}-{i}']={'name':name,'events':[],'requests':[],'errors':[]};save()
    c=await b.new_context(viewport={'width':160,'height':320},device_scale_factor=1,reduced_motion='no-preference',service_workers='block',is_mobile=True,has_touch=True)
    await c.add_init_script(INIT+';'+SCRIPT);pg=await c.new_page();pg.on('pageerror',lambda e:row['errors'].append(str(e)))
    try:
     await pg.goto(f'http://127.0.0.1:{srv.server_port}/'+Q+{'control':'','order':'&m12jorder=1','size':'&m12jsize=1&m12jverify=1','candidate':'&m12jorder=1&m12jsize=1&m12jverify=1'}[name],wait_until='commit',timeout=25000)
     t=time.monotonic()
     while time.monotonic()-t<42:
      if any(e['type'] in ('motion','not-ready') for e in row['events']):break
      await asyncio.sleep(.3)
     row['status']='complete' if any(e['type']=='motion' for e in row['events']) else 'partial';save()
    except Exception as e:row['failure']=repr(e);save()
    finally:
     try:await asyncio.wait_for(c.close(),12)
     except Exception:pass
   out['status']='complete';save()
  finally:
   try:await asyncio.wait_for(b.close(),10)
   except Exception:pass
try:asyncio.run(run())
finally:save();srv.shutdown()
