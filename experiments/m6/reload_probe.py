"""M6: browser trace for same-tab navigation; exact timings and GPU hashes.
Local fixture, never a production origin. No changes to application state.
MODE=diagnose starts with installed SW; MODE=control uses no SW.
MODE=teardown tests an explicit pagehide context-release candidate.
"""
import asyncio, json, os, importlib.util, hashlib, time, collections
from pathlib import Path
ROOT=Path(__file__).resolve().parents[2]
def module(name,path):
 s=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(s);s.loader.exec_module(m);return m
m5=module('m5probe',ROOT/'experiments/m5/probe.py');m3=m5.m3
from playwright.async_api import async_playwright
from fields_memory401_browser import READBACK,install
OUT=ROOT/'.baseline-out'/'m6';OUT.mkdir(parents=True,exist_ok=True)
MODE=os.getenv('MODE','diagnose');DPR=int(os.getenv('DPR','1'));TRACE=os.getenv('TRACE','1')=='1'
LIFECYCLE="""(()=>{performance.mark('m6-init-script');
addEventListener('pagehide',e=>performance.mark('m6-pagehide-'+e.persisted));
addEventListener('pageshow',e=>performance.mark('m6-pageshow-'+e.persisted));
document.addEventListener('visibilitychange',()=>performance.mark('m6-visibility-'+document.visibilityState));
})()"""
TIMING="""()=>{const n=performance.getEntriesByType('navigation')[0];return {nav:n.toJSON(),marks:Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)])),fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,ready:_fields.ready,ice:_fields.iceOn,gen:_fields.gen,baseGen:_fields.baseGen,contexts:window.__m5Contexts,gl:_fields.gl.getError(),sw:!!navigator.serviceWorker.controller,canvas:document.elementFromPoint(_dbg.globe.cx,_dbg.globe.cy)?.id,resources:performance.getEntriesByType('resource').filter(e=>/base.webp|hl6-2048-packed|fields-early-m3.js|fields-worker.js/.test(e.name)).map(e=>({url:e.name.split('/').pop(),start:e.startTime,end:e.responseEnd,transfer:e.transferSize}))}}"""
CATS='toplevel,loading,navigation,blink.user_timing,devtools.timeline,renderer.scheduler,gpu,viz,latencyInfo,disabled-by-default-devtools.timeline'
async def trace_start(b):
 c=await b.new_browser_cdp_session();f=asyncio.get_running_loop().create_future();c.on('Tracing.tracingComplete',lambda x:f.set_result(x))
 await c.send('Tracing.start',{'categories':CATS,'transferMode':'ReturnAsStream','options':'record-as-much-as-possible'});return c,f
async def trace_end(c,f,label):
 await c.send('Tracing.end');res=await asyncio.wait_for(f,60);handle=res['stream'];data=[]
 while True:
  r=await c.send('IO.read',{'handle':handle,'size':1<<20});data.append(r.get('data',''));assert not r.get('base64Encoded'),r.keys()
  if r['eof']:break
 await c.send('IO.close',{'handle':handle});await c.detach();path=OUT/f'{MODE}-{label}.trace.json';path.write_text(''.join(data));return summarize_trace(path)
def summarize_trace(path):
 events=json.loads(path.read_text())['traceEvents'];names={e['pid']:e.get('args',{}).get('name') for e in events if e['name']=='process_name'};threads={(e['pid'],e['tid']):e.get('args',{}).get('name') for e in events if e['name']=='thread_name'}
 markers=[e for e in events if (e['name'].startswith('m6-') or e['name'] in ('w-m3-early','w-app','w-fields','w-hl','w-end','navigationStart','firstContentfulPaint')) and e.get('ts')]
 # Chromium emits marks more than once. Keep raw observed microseconds and names.
 origin=min((e['ts'] for e in markers if e['name']=='navigationStart'),default=min(e['ts'] for e in markers))
 marks=[{'name':e['name'],'ms':round((e['ts']-origin)/1000,2),'pid':e['pid'],'thread':threads.get((e['pid'],e['tid']))} for e in markers]
 lo=min(e['ts'] for e in markers);hi=max(e['ts'] for e in markers)
 tasks=[e for e in events if e.get('ph')=='X' and e.get('dur',0)>=30000 and e.get('ts',0)<hi and e['ts']+e['dur']>lo]
 def item(e):return {'name':e['name'],'cat':e.get('cat'),'t':round((e['ts']-origin)/1000,1),'ms':round(e['dur']/1000,1),'pid':e['pid'],'process':names.get(e['pid']),'thread':threads.get((e['pid'],e['tid'])),'details':str(e.get('args',{}))[:400]}
 # Largest thread-duration samples; nested tasks overlap, not additive.
 return {'bytes':path.stat().st_size,'count':len(events),'markers':marks,'slowTasks':[item(e) for e in sorted(tasks,key=lambda e:e['dur'],reverse=True)[:45]],'navEvents':[{'name':e['name'],'t':round((e['ts']-origin)/1000,1),'proc':names.get(e['pid']),'thread':threads.get((e['pid'],e['tid']))} for e in events if e.get('ts',0)>=lo-1e6 and e.get('ts',0)<=hi and any(k in e['name'] for k in ('CommitNavigation','ReadyToCommit','DidCommit','Unload','BeforeUnload','NavigationRequest','OnResponseStarted','ParseHTML'))][:100]}
async def main():
 report={};m3.OVERLAY=m5.overlay(True)
 if MODE=='teardown':
  patch=module('m6patch',Path(__file__).with_name('patch.py'));s,mime=m3.OVERLAY['/js/app.js'];m3.OVERLAY['/js/app.js']=(patch.app(s),mime)
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True,executable_path=os.environ.get('CHROME_PATH','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
  c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='block' if MODE=='control' else 'allow',is_mobile=True,has_touch=True)
  await c.add_init_script(m5.INIT+';'+LIFECYCLE);await c.route(lambda u:not u.startswith(m3.BASE),lambda r:r.abort())
  errors=[];http=[]
  async def newpage():
   pg=await c.new_page();pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(m3.BASE) else None);return pg
  async def check(pg,label,trace=False,readback=False,sw=True):
   print('START',label,flush=True);tr=await trace_start(b) if trace and TRACE else None
   cdp=await c.new_cdp_session(pg);await cdp.send('Page.enable');await cdp.send('Page.setLifecycleEventsEnabled',{'enabled':True});await cdp.send('Network.enable');ev=[];start=time.monotonic()
   for name in ['Page.frameNavigated','Page.lifecycleEvent','Page.frameStartedNavigating','Page.domContentEventFired','Network.responseReceived','Network.loadingFinished']:
    def capture(x,n=name):
     if n=='Network.responseReceived' and x.get('type')!='Document':return
     if n=='Network.loadingFinished':return
     ev.append({'event':n,'wall':round((time.monotonic()-start)*1000),'name':x.get('name'),'url':x.get('frame',{}).get('url') or x.get('response',{}).get('url'),'id':x.get('loaderId') or x.get('frame',{}).get('loaderId'),'timestamp':x.get('timestamp')})
    cdp.on(name,capture)
   await pg.goto(m3.BASE,wait_until='domcontentloaded',timeout=90000)
   await m3.until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
   r=await pg.evaluate(TIMING);r['cdp']=ev
   if tr:r['trace']=await trace_end(*tr,label)
   await cdp.detach()
   if readback:
    h=await pg.evaluate(READBACK);r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest();assert r['baseHash']==m3.REF['baseHash'] and r['heightHash']==m3.REF['heightHash'] and not h['glErrors']
   assert r['ready'] and r['ice'] and r['canvas']=='globe' and not r['gl'] and not errors and not http,(errors,http,r)
   if sw:assert r['sw'],r
   report[label]=r;(OUT/f'{MODE}-{DPR}.json').write_text(json.dumps(report,indent=2));print('RESULT',label,json.dumps({'responseEnd':round(r['nav']['responseEnd']),'init':r['marks']['m6-init-script'],'early':r['marks']['w-m3-early'],'fcp':r['fcp'],'base':r['marks']['w-fields'],'hl':r['marks']['w-hl'],'end':r['marks']['w-end'],'sw':r['sw'],'trace':bool(tr)}),flush=True)
  try:
   pg=await newpage()
   if MODE!='control':
    await pg.goto(m3.BASE+'tests/fixtures/trips_main.json');await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}");await m3.until(pg,'navigator.serviceWorker.controller',timeout=120000)
   await check(pg,'first',sw=MODE!='control');await check(pg,'same-tab',trace=True,readback=True,sw=MODE!='control')
   await pg.close();pg=await newpage();await check(pg,'fresh-tab',sw=MODE!='control',readback=True)
  finally:await b.close()
if __name__=='__main__':asyncio.run(main())
