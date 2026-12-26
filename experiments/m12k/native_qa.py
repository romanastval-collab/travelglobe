#!/usr/bin/env python3
"""Travel Lights M12k paired QA, local synthetic fixture only.
Mac: python3 -m pip install playwright; python3 native_qa.py ./preview --chrome '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' --pairs 3 --cache
Default native mode does NOT request SwiftShader. --software is diagnostic only.
Output is JSON; no claim about physical iPhone, display presentation, or GPU energy.
"""
import argparse,asyncio,functools,http.server,json,os,platform,statistics,threading,time
from pathlib import Path
from urllib.parse import urlparse
from playwright.async_api import async_playwright
ap=argparse.ArgumentParser();ap.add_argument('preview',type=Path);ap.add_argument('--chrome');ap.add_argument('--software',action='store_true');ap.add_argument('--headless',action='store_true');ap.add_argument('--small',action='store_true');ap.add_argument('--motion-ms',type=int,default=5000);ap.add_argument('--pairs',type=int,default=3);ap.add_argument('--cold-only',action='store_true');ap.add_argument('--relief-wake',action='store_true',help='also test independent exact-zero relief fade wake on candidate');ap.add_argument('--poses',action='store_true',help='three fixed actual globe framebuffer hashes after startup timing');ap.add_argument('--cache',action='store_true',help='real SW registered on trustworthy HTTP loopback after cold startup, then warm/offline restart');ap.add_argument('--out',type=Path,default=Path('M12k-QA-results.json'));args=ap.parse_args();P=args.preview.resolve();assert (P/'M12K-PREVIEW.txt').is_file();assert 1<=args.pairs<=8 and 1800<=args.motion_ms<=10000
CRITICAL={'/img/fv4/base.webp','/img/fv4/blocks.json','/img/fields_ids.json','/img/hl6-2048-packed-experiment.webp'}
requests=[]
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=urlparse(self.path).path
  if path in CRITICAL:requests.append(path)
  return super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1&m12funiform=1&m12frecovery=1&m12fsky=1&m12grecovery=1&m12gstream=1&m12gsky=1&m12hprofile=1&m12hretain=1&m12hlifecycle=1&m12jprofile=1&m12jverify=1&m12ktrace=1'
DATA=json.loads((P/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''(()=>{try{if(!localStorage.getItem('moy-globus-data-v1'))localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);}catch{};
window.__m12kRAF=[];const cb=t=>{if(window.__m12kRAF.length<150000)window.__m12kRAF.push(t);requestAnimationFrame(cb)};requestAnimationFrame(cb);
window.__m12kLoss=[];for(const type of ['webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{if(e.target.id==='fields')window.__m12kLoss.push({type,t:performance.now()})},true);
})();'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
SNAP='''()=>{const f=window._fields,g=window._dbg?.globe,marks=performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>({name:x.name,t:x.startTime,detail:x.detail})),gl=f?.gl,info=gl?.getExtension('WEBGL_debug_renderer_info');return {marks,raf:window.__m12kRAF.slice(),renderer:gl?(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):null,ready:!!f?.ready,full:!!(f?.tHL&&f?.iceOn&&f.baseGen.every(x=>x===f.gen)),step:f?.step,epoch:f?.initEpoch,gen:f?.gen,baseGen:f?.baseGen,frames:g?._nR,buffer:[f?.c.width,f?.c.height],size:[g?.w,g?.h,g?.dpr],controlled:!!navigator.serviceWorker?.controller,losses:window.__m12kLoss,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,resources:performance.getEntriesByType('resource').filter(x=>/base.webp|packed-experiment.webp|fields_ids.json|blocks.json/.test(x.name)).map(x=>({name:x.name,transferSize:x.transferSize,start:x.startTime,end:x.responseEnd,workerStart:x.workerStart})),heap:performance.memory?.usedJSHeapSize??null}}'''
# No screenshot/readback in startup timing. Actual full GL submission from trace.
READY="""()=>{const f=window._fields,g=window._dbg?.globe;return !!(f?.ok&&f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.m12hLost&&g?._FG&&!document.querySelector('#splash')&&performance.getEntriesByName('w-end').length&&performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch))}"""
MOTION='''async()=>{const g=_dbg.globe,f=_fields;const before={lon:g.lon0,lat:g.lat0,k:g.k,touched:_dbg.ui.touched};_dbg.ui.touched=true;const out=[];
 for(const name of ['rotation','zoom']){const ts=[],draw=[],steps=[],start=performance.now(),n0=g._nR||0;let previous=n0;g.interacting=true;
 await new Promise(resolve=>{function tick(t){ts.push(t);if((g._nR||0)!==previous){previous=g._nR;draw.push(g._msR);steps.push(f.step)}const dt=Math.max(0,t-start);g.lon0=before.lon+dt*.03;g.k=name==='zoom'?1+Math.min(1.5,dt/1800*1.5):1;g.dirty=true;if(dt<1800)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});
 out.push({name,ts,draw,steps,rendered:(g._nR||0)-n0,finalStep:f.step});g.interacting=false;g.lon0=before.lon;g.lat0=before.lat;g.k=before.k;g.dirty=true;await new Promise(r=>setTimeout(r,350));}
 _dbg.ui.touched=before.touched;return out}'''
# Read samples only outside timed path; same actual textures. Restore FB binding.
PIXELS='''()=>{const f=_fields,gl=f.gl,old=gl.getParameter(gl.FRAMEBUFFER_BINDING),fb=gl.createFramebuffer(),out={};try{gl.bindFramebuffer(gl.FRAMEBUFFER,fb);for(const [n,t,w,h] of [['base',f.tBase,4096,2048],['height',f.tHL,2048,1024]]){gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('incomplete '+n);out[n]=[];for(const [x,y] of [[0,0],[w/2,h/2],[w-4,h-4]]){const a=new Uint8Array(64);gl.readPixels(x,y,4,4,gl.RGBA,gl.UNSIGNED_BYTE,a);out[n].push([...a])}}out.error=gl.getError();return out}finally{gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.deleteFramebuffer(fb)}}'''
# Optional full field-framebuffer hashes, outside timed sections. Preserve
# camera/step and never modify quality settings; not a composite sky screenshot.
POSES="""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl,old={lon:g.lon0,lat:g.lat0,k:g.k,moving:g.moving,interacting:g.interacting,touched:_dbg.ui.touched};_dbg.ui.touched=true;const out=[];
 try{for(const [lon,lat] of [[15,45],[-75,25],[150,-10]]){g.k=1;g.lon0=lon;g.lat0=lat;g.moving=false;g.interacting=false;g.dirty=true;g.render();const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);out.push({lon,lat,w,h,step:f.step,nonzero:b.some(x=>x!==0),error:gl.getError(),bytes:crypto.subtle.digest('SHA-256',b)});}for(const r of out)r.hash=Array.from(new Uint8Array(await r.bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');return out.map(({bytes,...r})=>r)}finally{g.lon0=old.lon;g.lat0=old.lat;g.k=old.k;g.moving=old.moving;g.interacting=old.interacting;_dbg.ui.touched=old.touched;g.dirty=true}}"""
def stats(ts):
 d=sorted(y-x for x,y in zip(ts,ts[1:]));n=len(d)
 if not n:return {'n':0}
 import math
 return {'n':n,'fps':round(1000*n/sum(d),2),'median':round(statistics.median(d),2),'p95':round(d[math.ceil(n*.95)-1],2),'p99':round(d[math.ceil(n*.99)-1],2),'max':round(d[-1],2),'over50':sum(t>50 for t in d)}
report={'status':'running','environment':{'platform':platform.platform(),'native_requested':not args.software,'headless':args.headless or args.software,'motion_ms':args.motion_ms,'candidate_relief_wake':args.relief_wake,'is_physical_iphone':False,'cache_test':args.cache,'cache_install':'real localhost SW, explicitly registered after cold timing' if args.cache else None},'rows':[]}
def save():args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(report,indent=2))
def first(s,name):return next((m for m in s['marks'] if m['name']==name),None)
async def evaluate(pg,expr,seconds=35):return await asyncio.wait_for(pg.evaluate(expr),seconds)
async def startup(pg,url,label,row):
 start=len(requests);await pg.goto(url,wait_until='commit',timeout=30000)
 # Wait once; capture the marks and RAF timestamps recorded in the page.
 await pg.wait_for_function(READY,timeout=65000,polling=200)
 s=await evaluate(pg,SNAP,25);s['label']=label;s['serverCritical']=requests[start:];m=first(s,'w-m12k-full-submitted');clock=first(s,'w-m12-splash-clock');end=first(s,'w-end');s['baseMs']=first(s,'w-fields')['t'];s['reliefMs']=first(s,'w-hl')['t'];s['fullSubmitMs']=m['t'];s['plannedEnd']=clock['detail']['plannedEnd'] if clock else None;s['beforeNominal']=s['plannedEnd'] is not None and m['t']<=s['plannedEnd'];s['splashStats']=stats([x for x in s.pop('raf') if (s['fcp'] or 0)<=x<=end['t']]);row['startup'].append(s);save();print(row['name'],label,round(s['baseMs']),round(s['reliefMs']),round(s['fullSubmitMs']),s['renderer'],flush=True)
 return s
async def restore(pg,c,row):
 beforepix=await evaluate(pg,PIXELS);await c.set_offline(True)
 try:
  for i in range(2):
   s0=len(requests);r0=len(row['criticalRequests']);old=await evaluate(pg,'()=>_fields.initEpoch');row['restore'].append({'cycle':i+1,'oldEpoch':old});r=row['restore'][-1]
   # Schedule the loss and restore within the page; don't hold the CDP call
   # open during an expensive driver loss dispatch. Record actual trigger time.
   await evaluate(pg,"""()=>{window.__m12kExt=_fields.gl.getExtension('WEBGL_lose_context');if(!window.__m12kExt)throw Error('WEBGL_lose_context unavailable');window.__m12kTrigger=null;window.__m12kRestoreError=null;const c=_fields.c;c.addEventListener('webglcontextlost',()=>setTimeout(()=>{try{window.__m12kExt.restoreContext()}catch(e){window.__m12kRestoreError=String(e)}},700),{once:true});setTimeout(()=>{window.__m12kTrigger=performance.now();try{window.__m12kExt.loseContext()}catch(e){window.__m12kRestoreError=String(e)}},0);return true}""")
   await pg.wait_for_function(f'()=>window.__m12kRestoreError||(_fields.initEpoch>{old}&&({READY})())',timeout=90000,polling=200)
   trigger=await evaluate(pg,'()=>({t:window.__m12kTrigger,error:window.__m12kRestoreError})');r['trigger']=trigger['t'];assert not trigger['error'],trigger
   s=await evaluate(pg,SNAP);pix=await evaluate(pg,PIXELS);r.update({'epoch':s['epoch'],'lostRestoredEvents':s['losses'][-2:],'fullSubmitted':next(m for m in s['marks'][::-1] if m['name']=='w-m12k-full-submitted' and m['detail']['epoch']==s['epoch']),'pixelsEqual':pix==beforepix,'glError':pix['error'],'serverCritical':requests[s0:],'pageCritical':row['criticalRequests'][r0:]});save();print('restore',row['name'],i+1,r['pixelsEqual'],flush=True)
 finally:await c.set_offline(False)
async def main():
 async with async_playwright() as p:
  flags=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'];
  if platform.system()=='Linux':flags+=['--no-sandbox']
  if args.software:flags+=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
  for pair in range(args.pairs):
   # Alternate order, separate browser process + context for each cold visit.
   for variant in (['control','candidate'] if pair%2==0 else ['candidate','control']):
    row={'name':f'{variant}-{pair+1}','variant':variant,'startup':[],'motion':[],'restore':[],'errors':[],'criticalRequests':[],'status':'running'};report['rows'].append(row);save()
    b=await p.chromium.launch(executable_path=args.chrome,headless=args.headless or args.software,args=flags)
    try:
     c=await b.new_context(viewport={'width':160,'height':320} if args.small else {'width':393,'height':852},device_scale_factor=1 if args.small else 3,is_mobile=True,has_touch=True,reduced_motion='no-preference',service_workers='allow' if args.cache else 'block',ignore_https_errors=False)
     await c.add_init_script(INIT);pg=await c.new_page();pg.on('pageerror',lambda e:row['errors'].append(str(e)));pg.on('request',lambda r:row['criticalRequests'].append(urlparse(r.url).path) if urlparse(r.url).path in CRITICAL else None)
     url=base+Q+('&m12kbuffer=1'+('&m12kreliefwake=1' if args.relief_wake else '') if variant=='candidate' else '')
     cold=await startup(pg,url,'cold',row)
     if args.cache:
      # Production auto-registration is HTTPS-only. On trusted loopback
      # install the exact unchanged SW after the cold timing, as on previous QA.
      await evaluate(pg,"async()=>{const r=await navigator.serviceWorker.register('/sw.js');return r.scope}",25)
      await pg.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=90000,polling=400)
     row['pixels']=await evaluate(pg,PIXELS);save()
     if args.poses:
      row['poses']=await evaluate(pg,POSES,65);save();print('poses',row['name'],len(row['poses']),flush=True)
     if not args.cold_only:
      await asyncio.sleep(.5)
      for m in await evaluate(pg,MOTION.replace('1800',str(args.motion_ms)),65):
       ts=m.pop('ts');m['frameStats']=stats(ts);m['renderedFPS']=round(1000*m['rendered']/(ts[-1]-ts[0]),2) if len(ts)>1 else None;row['motion'].append(m)
      save();print('motion',row['name'],[(m['name'],m['frameStats']['n'],m.get('renderedFPS')) for m in row['motion']],flush=True)
      await startup(pg,url,'warm',row)
      if args.cache:
       await c.set_offline(True)
       try:await startup(pg,url,'offline',row)
       finally:await c.set_offline(False)
      if pair==args.pairs-1:await restore(pg,c,row)
     row['status']='complete' if not row['errors'] else 'page-error'
    except Exception as e:row['status']='failed';row['failure']=repr(e);print(row['name'],'FAIL',repr(e),flush=True)
    finally:save();await b.close()
 report['status']='complete';save()
try:asyncio.run(main())
finally:save();srv.shutdown();srv.server_close()
