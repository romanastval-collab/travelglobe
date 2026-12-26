"""Actual local Chromium app. A/B/A/B fixed quality, frame timings and exact buffers.
Measured storage is WebGL texture payload, not process/driver memory.
"""
import asyncio,os,sys,json,hashlib,statistics,math,http.server,threading,functools
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M8-PREVIEW.txt').is_file()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
from playwright.async_api import async_playwright
REF=json.loads((ROOT/'experiments/overview/browser-results.json').read_text())['baseline']
OUT=ROOT/'.baseline-out'/'m8';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)));threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
MODE=os.getenv('MODE','perf');DPR=int(os.getenv('DPR','1'));DRIVER=os.getenv('DRIVER','direct');GPU=os.getenv('GPU','swiftshader');DURATION=int(os.getenv('FRAME_DURATION_MS','1800'))
INSTRUMENT=Path(__file__).with_name('instrument.js').read_text()
def timing(dt):
 if not dt:return {'n':0}
 a=sorted(dt);n=len(a);return {'n':n,'p50':round(statistics.median(a),2),'p95':round(a[math.ceil(.95*n)-1],2),'peak':round(a[-1],2),'over25':sum(x>25 for x in a),'over50':sum(x>50 for x in a)}
async def main():
 results={}
 async with async_playwright() as p:
  launch={'headless':True,'args':['--no-sandbox']}
  if GPU=='swiftshader':launch['args']+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
  if os.getenv('CHROME_PATH'):launch['executable_path']=os.environ['CHROME_PATH']
  elif GPU=='swiftshader':launch['executable_path']='/tmp/chromium'
  b=await p.chromium.launch(**launch)
  async def context(sw='block'):
   c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers=sw,is_mobile=True,has_touch=True)
   await c.add_init_script(INIT+';\n'+INSTRUMENT)
   await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
   pg=await c.new_page();err=[];http=[]
   pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
   return c,pg,err,http
  def save(): (OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(results,indent=2))
  async def launch(pg,label,query='',readback=True):
   print('START',label,flush=True)
   await pg.goto(BASE+'?demo=1&m4visual=1&m6visual=C'+query,wait_until='domcontentloaded',timeout=90000)
   await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
   r=await pg.evaluate("""()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,marks:Object.fromEntries(performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-')).map(e=>[e.name,Math.round(e.startTime)])),stats:{...__m8Stats},frames:__visualFrames.slice(),sw:!!navigator.serviceWorker.controller,step:_fields.step,gl:_fields.gl.getError(),geo:performance.getEntriesByType('resource').filter(e=>/hl6-2048|data\\/borders-lo/.test(e.name)).map(e=>({path:e.name.split('/').pop(),transfer:e.transferSize}))})""")
   times=r.pop('frames');r['splash']=timing([y-x for x,y in zip(times,times[1:]) if x>=r['fcp'] and y<=r['marks']['w-end']])
   if readback:
    h=await pg.evaluate(READBACK)
    for k in ('base','height'):r[k+'Hash']=hashlib.sha256(h[k].encode()).hexdigest();assert r[k+'Hash']==REF[k+'Hash'],h
    assert h['ready'] and h['ice'] and h['canvas']=='globe' and not h['glErrors'],h
   assert not r['gl'],r
   results[label]=r;save();print('LAUNCH',label,json.dumps({k:r['marks'].get(k) for k in ('w-fields','w-hl','w-end')}|{'step':r['step'],'peakMiB':round(r['stats']['peakBytes']/1048576,2),'splash':r['splash']}),flush=True)
   return r
  try:
   if MODE=='perf':
    c,pg,err,http=await context()
    await launch(pg,'startup')
    results['device']=await pg.evaluate("""()=>{const gl=_fields.gl,e=gl.getExtension('WEBGL_debug_renderer_info');return {renderer:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),ua:navigator.userAgent,dpr:devicePixelRatio,width:innerWidth,height:innerHeight}} """)
    results['device'].update({'driver':DRIVER,'gpuMode':GPU,'durationMs':DURATION});save()
    # Fixed resolution independent of existing adaptive session probe. Both A and B same DPR and step.
    await pg.evaluate("""()=>{_dbg.ui.touched=true;_stepProbe.done=true;_fields.setStep(1);const g=_dbg.globe;g.k=1;g.lon0=15;g.lat0=45;g.interacting=false;g.dirty=true;__m4SkyProbe.reset('C',true)}""")
    await pg.wait_for_timeout(500)
    # Exact same background, actual sky canvas, and tile tables for fixed poses.
    # Headless hardware independently hashes raw buffers, not encoded screenshots.
    eq=await pg.evaluate("""async()=>{
      const g=_dbg.globe,f=_fields,hash=async a=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',a))).map(x=>x.toString(16).padStart(2,'0')).join(''),pix=cv=>cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data,rows=[];
      const diff=(a,b)=>{let sum=0,max=0,changed=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);sum+=d;max=Math.max(max,d);if(d)changed++}return {mean:sum/a.length,max,changed,bytes:a.length}};
      // Chromium may switch a canvas from accelerated to software after repeated
      // readback. Warm the readback path and retain A/A controls, never pretend a
      // backend-induced difference is a candidate regression.
      const capture=(candidate,lon,lat,k)=>{
        window.__m8Perf=candidate;g.lon0=lon;g.lat0=lat;g.k=k;g.interacting=false;
        __m4SkyProbe.reset('C',true);if(g._bgc)g._bgc.key='';g.dirty=true;g.render();
        const bg=g._bgc.cv,sky=document.querySelector('canvas.sky397-stars');
        return {bg:pix(bg),sky:pix(sky),gl:f.gl.getError(),step:f.step,geometry:[g.cx,g.cy,g.R,g.k,g.lon0,g.lat0]};
      };
      for(let i=0;i<3;i++)capture(false,15,45,1);
      for(const [lon,lat,k] of [[15,45,1],[-75,25,1.12],[15,45,1.25]]){
        let both=[capture(false,lon,lat,k),capture(true,lon,lat,k),capture(false,lon,lat,k)];
        const a=both[0],b=both[1],c=both[2],d={};for(const layer of ['bg','sky'])d[layer]={AB:diff(a[layer],b[layer]),AA:diff(a[layer],c[layer]),BC:diff(b[layer],c[layer])};
        rows.push({pose:[lon,lat,k],A:a,B:b,AA:c,diff:d});
      } for(const row of rows)for(const mode of ['A','B','AA']){const r=row[mode];r.bg=await hash(r.bg);r.sky=await hash(r.sky);}return rows;
    }""")
    results['exactBuffers']=eq
    for e in eq:
     assert e['A']['geometry']==e['B']['geometry']==e['AA']['geometry'] and not any(e[x]['gl'] for x in ('A','B','AA')),e
     for layer,d in e['diff'].items():
      assert d['AB']['mean']<=max(d['AA']['mean'],.01) or d['BC']['mean']<=max(d['AA']['mean'],.01),e
    print('PIXEL',json.dumps([{'pose':e['pose'],'diff':e['diff']} for e in eq]),flush=True);save()
    # Repeated real renderer animation at equal visual quality and deterministic pose sequence.
    # Force actual render in rAF to count frame intervals, avoid additional test-side sync/readbacks.
    for scenario,k0,k1 in [('orbit',1,1),('zoom-halo',1,1.36),('zoom-tiles',1.45,3.8)]:
     results[scenario]=[]
     for candidate in [False,True,True,False]:
      print('START',scenario,candidate,flush=True)
      r=await pg.evaluate("""async ({candidate,k0,k1,scenario,driver,duration})=>{
       const g=_dbg.globe,f=_fields;
       _dbg.ui.touched=true;_stepProbe.done=true;f.setStep(1);window.__m8Perf=candidate;
       g.interacting=true;g.moving=true;g.lon0=15;g.lat0=45;g.k=k0;__m4SkyProbe.reset('C',true);g.dirty=true;g.render();
       await new Promise(r=>setTimeout(r,350));__m8Reset();
       const samples=[],js=[],renders0=g._nR||0;let start=null,prev=null,draws=0,lastRender=g._nR;
       await new Promise(resolve=>{const frame=t=>{
         if(start===null)start=t;
         if(prev!==null)samples.push(t-prev);prev=t;
         const p=Math.min(1,(t-start)/duration);
         g.k=k0+(k1-k0)*Math.sin(Math.PI*p);
         g.lon0=15+(scenario==='orbit'?90:12)*p;g.lat0=45+3*Math.sin(p*Math.PI);g.dirty=true;
         if(driver==='direct'){const t0=performance.now();g.render();js.push(performance.now()-t0);draws++;}else if(g._nR!==lastRender){lastRender=g._nR;js.push(g._msR||0);draws++;}
         if(p<1)requestAnimationFrame(frame);else resolve();
       };requestAnimationFrame(frame)});
       g.interacting=false;g.moving=false;g.dirty=true;
       return {samples,js,candidate,draws,loopDraws:(g._nR||0)-renders0,step:f.step,stats:{...__m8Stats},gl:f.gl.getError(),at1:!!f.at1,at2:!!f.at2,canvas:[f.c.width,f.c.height],zoom:g.k}
      }""",{'candidate':candidate,'k0':k0,'k1':k1,'scenario':scenario,'driver':DRIVER,'duration':DURATION})
      r['frames']=timing(r.pop('samples'));r['jsRender']=timing(r.pop('js'));assert r['step']==1 and not r['gl'],r
      results[scenario].append(r);save()
      print('PERF',scenario,candidate,json.dumps({k:r[k] for k in ('frames','jsRender','draws','loopDraws','step')}|{'tableDefines':r['stats']['tableDefines'],'tableUpdates':r['stats']['tableUpdates'],'bgResets':r['stats']['bgResets'],'peakMiB':round(r['stats']['peakBytes']/1048576,2)}),flush=True)
      await pg.wait_for_timeout(700)
    assert not err and not http,(err,http);await c.close()
   elif MODE=='cache':
    c,pg,err,http=await context('allow')
    await pg.goto(BASE+'tests/fixtures/trips_main.json');await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}");await until(pg,'navigator.serviceWorker.controller',timeout=120000)
    first=await launch(pg,'installed-first','&m8perf=1&m7early=1&m8ocean=1',False);assert first['sw']
    repeat=await launch(pg,'same-tab-repeat','&m8perf=1&m7early=1&m8ocean=1');assert repeat['sw']
    await pg.close();pg=await c.new_page();pg.on('pageerror',lambda e:err.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
    await c.set_offline(True)
    offline=await launch(pg,'fresh-offline','&m8perf=1&m7early=1&m8ocean=1');assert offline['sw'] and all(x['transfer']==0 for x in offline['geo']),offline
    assert not err and not http,(err,http);await c.close()
   elif MODE=='memory':
    c,pg,err,http=await context()
    await launch(pg,'startup','&m8perf=1&m8ocean=1')
    r=await pg.evaluate("""()=>{
     const f=_fields,g=_dbg.globe;_dbg.ui.touched=true;_stepProbe.done=true;
     const pose=(lon,lat,k)=>{g.lon0=lon;g.lat0=lat;g.k=k;g.interacting=false;g.moving=false;g.frame()};
     pose(-145,-35,6.5);window.__m8Ocean=true;
     const before=__m8Stats.textureBytes;f.stream(g);
     const oceanB={at2:!!f.at2,bytes:__m8Stats.textureBytes,blocks:f.blocks2.size,pose:[g.lon0,g.lat0,g.k]};
     window.__m8Ocean=false;f.stream(g);
     const oceanA={at2:!!f.at2,bytes:__m8Stats.textureBytes,blocks:f.blocks2.size,pose:[g.lon0,g.lat0,g.k]};
     pose(15,45,1);f.dropL2();
     const dropped=!f.at2;window.__m8Ocean=true;pose(15,45,6.5);f.stream(g);
     const landB={at2:!!f.at2,bytes:__m8Stats.textureBytes,blocks:f.blocks2.size,pose:[g.lon0,g.lat0,g.k]};
     pose(15,45,1);g.dirty=true;g.render();
     return {before,oceanA,oceanB,dropped,landB,gl:f.gl.getError(),saved:oceanA.bytes-oceanB.bytes};
    }""")
    results['selective-prewarm']=r;save();print('MEMORY',r,flush=True)
    assert not r['oceanB']['at2'] and r['oceanA']['at2'] and r['saved']==4096*4096*4-4 and r['dropped'] and r['landB']['at2'] and r['landB']['blocks']==0 and not r['gl'],r
    # Compare GPU tile-table texture bytes to the actual CPU arrays after each draw.
    table=await pg.evaluate("""()=>{const f=_fields,g=_dbg.globe,gl=f.gl,rows=[];for(const k of [1,2.1,1.1]){g.k=k;g.dirty=true;g.render();const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);const eq=[];for(const [tex,w,h,tab] of [[f.tTab,6,3,f.tab],[f.tTab2,18,9,f.tab2]]){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('table FBO');const b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);eq.push(b.every((v,i)=>v===tab[i]))}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);rows.push({k,eq,error:gl.getError()})}g.k=1;g.dirty=true;return rows}""")
    assert all(all(x['eq']) and not x['error'] for x in table),table;results['exact-tables']=table;save();print('TABLES',table,flush=True)
    # Force WebGL restoration using the app's original context-lost handler.
    # Peak storage instrumentation after context loss is not valid, do not report it.
    await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('extension missing');__lc.loseContext();}")
    await until(pg,"_fields.lost",timeout=20000);await pg.evaluate("()=>__lc.restoreContext()")
    await until(pg,"_fields.ready&&_fields.tHL&&_fields.iceOn&&_fields.restoredN>0&&_fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
    h=await pg.evaluate(READBACK);rest={k:hashlib.sha256(h[k].encode()).hexdigest() for k in ('base','height')};rest['errors']=h['glErrors']
    assert rest['base']==REF['baseHash'] and rest['height']==REF['heightHash'] and not rest['errors'],rest
    results['context-restore']=rest;save();print('RESTORE',rest,flush=True);assert not err and not http,(err,http);await c.close()
   else:raise ValueError(MODE)
  finally:await b.close()
  save()
if __name__=='__main__':
 try:asyncio.run(main())
 finally:srv.shutdown()
