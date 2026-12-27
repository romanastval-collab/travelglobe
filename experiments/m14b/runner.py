#!/usr/bin/env python3
"""M14b comparator: verified M12k or isolated camera/fast derivative."""
import sys
from pathlib import Path
sys.path.append(str(Path(__file__).resolve().parent.parent/"m14"))
from patch import derive
from common import *
from playwright.async_api import async_playwright
from scene_checks import scenes
ap=argparse.ArgumentParser(description=__doc__)
ap.add_argument('--source',required=True,type=Path)
ap.add_argument('--variant',choices=['control','camera','fast'],required=True)
ap.add_argument('--chrome',default='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
ap.add_argument('--output-dir',type=Path,default=Path.home()/'Downloads')
ap.add_argument('--software',action='store_true',help='Linux software diagnostics; never native')
ap.add_argument('--scene-only',nargs='+',help='Software diagnostics only, targeted recheck (not native acceptance)')
args=ap.parse_args()
if args.scene_only and not args.software:ap.error('Targeted scenes only allowed for software diagnostics')
if not args.software and (platform.system()!='Darwin' or platform.machine()!='arm64'):ap.error('Native arm64 Mac needed')
if not Path(args.chrome).is_file():ap.error('Chrome executable missing')
args.dpr=1 if args.software else 3
args.restore_timeout=40
root=args.output_dir.resolve()/('M14b-'+args.variant+'-'+time.strftime('%Y%m%d-%H%M%S')+('-software' if args.software else ''))
root.mkdir(parents=True,exist_ok=False);args.out=root/'report.json'
work=tempfile.TemporaryDirectory(prefix='travel-lights-m14-');P=Path(work.name)/'reference'
integrity=prepare(args.source,P)
integrity['changedDerivedFiles']=derive(P,Path(__file__).resolve().parents[2],args.variant)
if args.variant=='fast':Q+='&m14fast=1'
CRITICAL={'/img/fv4/base.webp','/img/fv4/blocks.json','/img/fields_ids.json','/img/hl6-2048-packed-experiment.webp'}
requests=[]
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def do_GET(self):
  path=urlparse(self.path).path
  if path in CRITICAL:requests.append(path)
  return super().do_GET()
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(P)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
print('M12k integrity:',integrity,flush=True)
DATA=json.loads((P/'tests/fixtures/trips_main.json').read_text())['data']
INIT='''(()=>{try{if(!localStorage.getItem('moy-globus-data-v1'))localStorage.setItem('moy-globus-data-v1',%s);for(const [k,v] of [['world-theme','dark'],['world-ask-skip','1'],['world-install-hint','1']])localStorage.setItem(k,v);}catch{};
window.__m12kRAF=[];const cb=t=>{if(window.__m12kRAF.length<150000)window.__m12kRAF.push(t);requestAnimationFrame(cb)};requestAnimationFrame(cb);
window.__m14Visible=null;
const track=()=>{const body=document.body;if(!body)return;let observed=false;
 const check=()=>{if(observed||document.getElementById('splash'))return;observed=true;observer.disconnect();
  requestAnimationFrame(t1=>requestAnimationFrame(t2=>{
   const g=window._dbg?.globe,f=window._fields,c=document.getElementById('globe'),fc=document.getElementById('fields');
   const surface=fc&&getComputedStyle(fc),over=c&&getComputedStyle(c),hit=g&&document.elementFromPoint(g.cx,g.cy);
   window.__m14Visible={firstFrameOpportunityMs:t1,secondFrameOpportunityMs:t2,splashAbsent:!document.getElementById('splash'),introCleared:!body.classList.contains('intro'),buffer:f?[f.c.width,f.c.height]:null,step:f?.step,fieldVisible:!!surface&&surface.visibility==='visible'&&Number(surface.opacity)>0,globeVisible:!!over&&over.visibility==='visible'&&Number(over.opacity)>0,globeInteractive:!!over&&over.pointerEvents!=='none',hit:hit?.id||null,epoch:f?.initEpoch,full:!!(f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.lost&&!f.m12hLost)};
  }));
 };
 const observer=new MutationObserver(check);observer.observe(body,{childList:true});check();
};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',track,{once:true});else track();
window.__m12kLoss=[];window.__m12lDiagnostics=[];for(const type of ['webglcontextlost','webglcontextrestored'])document.addEventListener(type,e=>{if(e.target.id==='fields')window.__m12kLoss.push({type,t:performance.now()})},true);
})();'''%json.dumps(json.dumps(DATA,ensure_ascii=False))
SNAP='''()=>{const f=window._fields,g=window._dbg?.globe,marks=performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>({name:x.name,t:x.startTime,detail:x.detail})),gl=f?.gl,info=gl?.getExtension('WEBGL_debug_renderer_info');return {handoffVisible:window.__m14Visible,marks,raf:window.__m12kRAF.slice(),renderer:gl?(info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)):null,ready:!!f?.ready,full:!!(f?.tHL&&f?.iceOn&&f.baseGen.every(x=>x===f.gen)),step:f?.step,epoch:f?.initEpoch,gen:f?.gen,baseGen:f?.baseGen,frames:g?._nR,buffer:[f?.c.width,f?.c.height],size:[g?.w,g?.h,g?.dpr],controlled:!!navigator.serviceWorker?.controller,losses:window.__m12kLoss,fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,resources:performance.getEntriesByType('resource').filter(x=>/base.webp|packed-experiment.webp|fields_ids.json|blocks.json/.test(x.name)).map(x=>({name:x.name,transferSize:x.transferSize,start:x.startTime,end:x.responseEnd,workerStart:x.workerStart})),heap:performance.memory?.usedJSHeapSize??null,heapTotal:performance.memory?.totalJSHeapSize??null,jobs:f?.jobs?.length,blocks:[f?.blocks?.size,f?.blocks2?.size],bins:f?.bins?.size,retainedSources:f?.m12hSources?.size,restoredN:f?.restoredN,dirty:g?.dirty,again:g?._fAgain}}'''
# No screenshot/readback in startup timing. Actual full GL submission from trace.
READY="""()=>{const f=window._fields,g=window._dbg?.globe;return !!(f?.ok&&f?.ready&&f.tHL&&f.iceOn&&f.baseGen.every(x=>x===f.gen)&&!f.m12hLost&&g?._FG&&!document.querySelector('#splash')&&performance.getEntriesByName('w-end').length&&!!window.__m14Visible&&performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch))}"""
MOTION='''async()=>{const g=_dbg.globe,f=_fields;const before={lon:g.lon0,lat:g.lat0,k:g.k,touched:_dbg.ui.touched};_dbg.ui.touched=true;const out=[];
 for(const name of ['rotation','zoom']){const ts=[],drawTS=[],draw=[],steps=[],start=performance.now(),n0=g._nR||0;let previous=n0;g.interacting=true;
 await new Promise(resolve=>{function tick(t){ts.push(t);if((g._nR||0)!==previous){previous=g._nR;drawTS.push(t);draw.push(g._msR);steps.push(f.step)}const dt=Math.max(0,t-start);g.lon0=before.lon+dt*.03;g.k=name==='zoom'?1+Math.min(1.5,dt/1800*1.5):1;g.dirty=true;if(dt<1800)requestAnimationFrame(tick);else resolve()}requestAnimationFrame(tick)});
 out.push({name,ts,drawTS,draw,steps,rendered:(g._nR||0)-n0,finalStep:f.step});g.interacting=false;g.lon0=before.lon;g.lat0=before.lat;g.k=before.k;g.dirty=true;await new Promise(r=>setTimeout(r,350));}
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
report={'status':'running','integrity':integrity,'environment':{'platform':platform.platform(),'os':platform.system(),'machine':platform.machine(),'native_requested':not args.software,'headless':args.software,'dpr':args.dpr,'motion_ms':5000,'build':args.variant,'pinnedCommit':'ffe1653b01db65516d7d773c0ef3ddbf525211c4','cache':not args.software,'restore_cycles':3 if not args.software else 0},'rows':[]}
def save():args.out.parent.mkdir(parents=True,exist_ok=True);args.out.write_text(json.dumps(report,indent=2))
def first(s,name):return next((m for m in s['marks'] if m['name']==name),None)
async def evaluate(pg,expr,seconds=35):return await asyncio.wait_for(pg.evaluate(expr),seconds)
async def rss_snapshot(browser):
    """Best-effort RSS for only this isolated browser's CDP-reported pids.
    No command lines, personal processes, process identifiers or paths saved.
    RSS double-counts shared pages; not GPU-resident memory or system footprint.
    Outside the timed startup/motion/restore interval, no forced collection.
    """
    cdp=None
    try:
        cdp=await asyncio.wait_for(browser.new_browser_cdp_session(),3)
        info=await asyncio.wait_for(cdp.send('SystemInfo.getProcessInfo'),3)
        members={int(x['id']):str(x['type']) for x in info['processInfo'] if int(x['id'])>0}
        if not members:return {'available':False,'reason':'no CDP process members'}
        def read():
            proc=subprocess.run(['/bin/ps','-o','pid=','-o','rss=','-p',','.join(map(str,members))],capture_output=True,text=True,timeout=3,check=False)
            groups={};count=0
            for line in proc.stdout.splitlines():
                parts=line.split()
                if len(parts)!=2:continue
                try:pid,rss=map(int,parts)
                except ValueError:continue
                if pid not in members or rss<0:continue
                t=members[pid];groups[t]=groups.get(t,0)+rss;count+=1
            return {'available':bool(count),'rssKiBByType':groups,'rssKiBSum':sum(groups.values()),'sampledProcesses':count,'reportedProcesses':len(members),'partial':count!=len(members)}
        return await asyncio.to_thread(read)
    except Exception as e:return {'available':False,'reason':type(e).__name__}
    finally:
        if cdp:
            try:await asyncio.wait_for(cdp.detach(),2)
            except Exception:pass

async def startup(pg,url,label,row,browser):
 start=len(requests);await pg.goto(url,wait_until='commit',timeout=30000)
 # Wait once; capture the marks and RAF timestamps recorded in the page.
 await pg.wait_for_function(READY,timeout=65000,polling=200)
 s=await evaluate(pg,SNAP,25);s['label']=label;s['serverCritical']=requests[start:];m=first(s,'w-m12k-full-submitted');clock=first(s,'w-m12-splash-clock');end=first(s,'w-end');s['baseMs']=first(s,'w-fields')['t'];s['reliefMs']=first(s,'w-hl')['t'];s['fullSubmitMs']=m['t'];s['plannedEnd']=clock['detail']['plannedEnd'] if clock else None;s['beforeNominal']=s['plannedEnd'] is not None and m['t']<=s['plannedEnd'];s['splashStats']=stats([x for x in s.pop('raf') if (s['fcp'] or 0)<=x<=end['t']]);handoff=first(s,'w-m12-handoff');s['handoff']=handoff;s['actualEndMs']=end['t'];s['handoffLateByMs']=handoff.get('detail',{}).get('lateBy') if handoff else None;s['beforeHandoff']=bool(handoff and m['t']<=handoff['t'] and handoff.get('detail',{}).get('reliefFullyFaded'));s['baseSubmitMs']=first(s,'w-m12k-base-submitted')['t'];s['browserRSS']=await rss_snapshot(browser);s['fullSubmitDetail']=m['detail'];s['fromFCPFullMs']=s['fullSubmitMs']-s['fcp'] if s.get('fcp') is not None else None;s['clockToFullMs']=s['fullSubmitMs']-clock['t'] if clock else None;row['startup'].append(s);save();print(row['name'],label,round(s['baseMs']),round(s['reliefMs']),round(s['fullSubmitMs']),s['renderer'],flush=True)
 return s
# The observer never sets dirty, requests an app frame, changes the quality,
# calls gl.finish/readPixels while timing, or attempts to repair the app.
RESTORE_TRIGGER=r"""()=>{const f=_fields,g=_dbg.globe,c=f.c,gl=f.gl,ext=gl.getExtension('WEBGL_lose_context');if(!ext||gl.isContextLost())throw Error('fresh context unavailable');
 const d={trigger:null,events:[],samples:[],error:null,oldEpoch:f.initEpoch};window.__m12lCycle=d;
 const snap=()=>{const f=_fields,g=_dbg.globe;return {t:performance.now(),epoch:f.initEpoch,ok:f.ok,ready:f.ready,lost:f.lost,hardLost:!!f.m12hLost,height:!!f.tHL,ice:!!f.iceOn,gen:f.gen,baseGen:[...f.baseGen],jobs:f.jobs.length,frames:g._nR,dirty:g.dirty,again:g._fAgain,full:performance.getEntriesByName('w-m12k-full-submitted').some(x=>x.detail?.epoch===f.initEpoch),zeroWake:performance.getEntriesByName('w-m12k-relief-zero-wake').filter(x=>x.detail?.epoch===f.initEpoch).length}};
 const lost=()=>{d.events.push({type:'webglcontextlost',t:performance.now()});setTimeout(()=>{d.events.push({type:'restore-request',t:performance.now()});try{ext.restoreContext()}catch(e){d.error=String(e)}},700)};
 const restored=()=>d.events.push({type:'webglcontextrestored',t:performance.now()});
 c.addEventListener('webglcontextlost',lost,{once:true});c.addEventListener('webglcontextrestored',restored,{once:true});
 const timer=setInterval(()=>{try{if(d.samples.length<300)d.samples.push(snap())}catch(e){d.error=String(e)}},500);
 window.__m12lStopCycle=()=>{clearInterval(timer);c.removeEventListener('webglcontextlost',lost);c.removeEventListener('webglcontextrestored',restored);try{d.last=snap()}catch(e){d.error=String(e)}return d};
 setTimeout(()=>{d.trigger=performance.now();try{ext.loseContext()}catch(e){d.error=String(e)}},0);return true}"""

def classify(d,old):
    if not d:return 'page-unresponsive/no-diagnostics'
    if d.get('error'):return 'extension-or-observer-error'
    kinds={v['type'] for v in d.get('events',[])};last=d.get('last') or (d.get('samples') or [{}])[-1]
    if 'webglcontextlost' not in kinds:return 'no-loss-event'
    if 'webglcontextrestored' not in kinds:return 'no-restore-event'
    if last.get('epoch',0)<=old:return 'app-epoch-not-advanced'
    if not last.get('ready') or not last.get('height') or not last.get('ice'):return 'app-texture-readiness-incomplete'
    if not last.get('full'):return 'ready-but-no-full-frame'
    return 'full-frame-observed-but-gate-incomplete'

async def restore(pg,c,row,cycles,browser):
 beforepix=await evaluate(pg,PIXELS);await c.set_offline(True)
 try:
  for i in range(cycles):
   # Cycle 2 starts immediately, reproducing the rapid previous sequence.
   # Other cycles settle 1 s; both variants use identical timings.
   if i!=1:await asyncio.sleep(1)
   start=len(requests);r0=len(row['criticalRequests']);old=await evaluate(pg,'()=>_fields.initEpoch')
   r={'cycle':i+1,'oldEpoch':old,'settleMs':0 if i==1 else 1000,'status':'running'};row['restore'].append(r);save()
   try:
    r['phase']='loss-trigger';await evaluate(pg,RESTORE_TRIGGER,12)
    r['phase']='wait-full';await pg.wait_for_function(f'()=>window.__m12lCycle?.error||(_fields.initEpoch>{old}&&({READY})())',timeout=args.restore_timeout*1000,polling=200)
    r['phase']='stop-observer';d=await evaluate(pg,'()=>window.__m12lStopCycle?.()',15 if args.software else 8);r['diagnostic']=d;save()
    if not d or d.get('error'):raise RuntimeError('restore trigger error: '+str(d.get('error') if d else d))
    r['phase']='snapshot';s=await evaluate(pg,SNAP,35 if args.software else 12);m=next(x for x in s['marks'][::-1] if x['name']=='w-m12k-full-submitted' and x['detail']['epoch']==s['epoch'])
    restored=next(e['t'] for e in d['events'] if e['type']=='webglcontextrestored')
    r.update({'epoch':s['epoch'],'fullSubmitted':m,'triggerToSubmitMs':m['t']-d['trigger'],'restoreToSubmitMs':m['t']-restored,'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:],'memory':{k:s.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer')}});save()
    r['phase']='pixel-readback';pix=await evaluate(pg,PIXELS,45 if args.software else 15);r.update({'pixelsEqual':pix==beforepix,'glError':pix['error']});save()
    assert s['epoch']>old and r['pixelsEqual'] and r['glError']==0 and not r['serverCritical'] and not r['pageCritical'] and m['detail']['step']==1
    r['phase']='validated';r['status']='complete'
    # Preserve the rapid second loss: no RSS query between cycles 1 and 2.
    if i!=0 or cycles==1:r['browserRSS']=await rss_snapshot(browser)
    print('restore',row['name'],i+1,'ms',round(r['triggerToSubmitMs']),flush=True);save()
   except Exception as e:
    if not r.get('diagnostic'):
     try:r['diagnostic']=await evaluate(pg,'()=>window.__m12lStopCycle?.()',8)
     except Exception as obs:r['observerError']=repr(obs)
    r.update({'status':'failed','failure':repr(e),'classification':classify(r.get('diagnostic'),old),'serverCritical':requests[start:],'pageCritical':row['criticalRequests'][r0:]});save();print('restore FAILED',row['name'],i+1,r['classification'],flush=True)
    return False # Do not pretend subsequent cycles are valid after failed recovery.
  return True
 finally:
  try:await asyncio.wait_for(c.set_offline(False),5)
  except Exception:pass


async def main():
 async with async_playwright() as pw:
  flags=['--no-proxy-server','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost']
  if platform.system()=='Linux':flags+=['--no-sandbox']
  if args.software:flags+=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
  dims={'width':160,'height':320} if args.software else {'width':393,'height':852}
  for i in range(0 if args.scene_only else 1 if args.software else 3):
   row={'name':f'{args.variant}-{i+1}','build':args.variant,'startup':[],'motion':[],'restore':[],'errors':[],'criticalRequests':[],'status':'running'}
   report['rows'].append(row);save()
   b=await pw.chromium.launch(executable_path=args.chrome,headless=args.software,args=flags)
   try:
    row['browserVersion']=b.version
    c=await b.new_context(viewport=dims,device_scale_factor=args.dpr,is_mobile=True,has_touch=True,reduced_motion='no-preference',service_workers='block' if args.software else 'allow')
    await c.add_init_script(INIT);pg=await c.new_page()
    pg.on('pageerror',lambda e:row['errors'].append(str(e)))
    pg.on('response',lambda r:row['errors'].append('HTTP '+str(r.status)+' '+urlparse(r.url).path) if r.url.startswith(BASE) and r.status>=400 else None)
    pg.on('request',lambda r:row['criticalRequests'].append(urlparse(r.url).path) if urlparse(r.url).path in CRITICAL else None)
    url=BASE+Q
    await startup(pg,url,'cold',row,b)
    if not args.software:
     await evaluate(pg,"async()=>{const r=await navigator.serviceWorker.register('/sw.js');return r.scope}",25)
     await pg.wait_for_function('()=>!!navigator.serviceWorker.controller',timeout=90000,polling=400)
     row['pixels']=await evaluate(pg,PIXELS);row['poses']=await evaluate(pg,POSES,65);save()
     await asyncio.sleep(.5)
     for m in await evaluate(pg,MOTION.replace('1800','5000'),65):
      ts=m.pop('ts');m['frameStats']=stats(ts);m['drawIntervalStats']=stats(m.pop('drawTS'));m['renderedFPS']=round(1000*m['rendered']/(ts[-1]-ts[0]),2) if len(ts)>1 else None
      row['motion'].append(m)
     await startup(pg,url,'warm',row,b)
     await c.set_offline(True)
     try:await startup(pg,url,'offline',row,b)
     finally:await c.set_offline(False)
     restored=await restore(pg,c,row,3,b)
     if restored:
      await asyncio.sleep(2);settle=await evaluate(pg,SNAP,20)
      row['settledMemory']={k:settle.get(k) for k in ('heap','heapTotal','jobs','blocks','bins','retainedSources','buffer','step')}
      row['settledMemory']['browserRSS']=await rss_snapshot(b)
    else:restored=True
    row['status']='complete' if restored and not row['errors'] else 'failed'
   except Exception as e:row['status']='failed';row['failure']=repr(e);print(row['name'],'FAIL',repr(e),flush=True)
   finally:
    save()
    try:await asyncio.wait_for(b.close(),20)
    except Exception as e:row['cleanupError']=repr(e);save()
  # Visual scene suite is isolated from timing, memory, pixel and restore runs.
  b=await pw.chromium.launch(executable_path=args.chrome,headless=args.software,args=flags)
  try:
   report['scenes']=await scenes(b,BASE,Q,INIT,root,args.software,args.scene_only,variant=args.variant);save()
  except Exception as e:report['sceneFailure']=repr(e);save();print('SCENES ERROR',repr(e),flush=True)
  finally:
   try:await asyncio.wait_for(b.close(),20)
   except Exception as e:report['sceneCleanupError']=repr(e);save()
 report['status']='complete';save()

def summary():
 rows=report['rows'];ss=[x for r in rows for x in r['startup']]
 native=not args.software and len(rows)==3 and len(ss)==9 and all('angle metal renderer: apple m4' in (s.get('renderer') or '').lower() and s.get('buffer')==[1179,2556] for s in ss)
 restored=[x for r in rows for x in r['restore']]
 def med(a):return statistics.median(a) if a and all(x is not None for x in a) else None
 vis=lambda x:(x.get('handoffVisible') or {}).get('secondFrameOpportunityMs')
 start={l:{'n':len(a),'baseMs':med([s['baseMs'] for s in a]),'reliefMs':med([s['reliefMs'] for s in a]),'fullSubmitMs':med([s['fullSubmitMs'] for s in a]),'visibleMs':med([vis(s) for s in a]),'visibleSamples':[vis(s) for s in a],'rssMedianKiB':med([s['browserRSS'].get('rssKiBSum') if s.get('browserRSS',{}).get('available') and not s['browserRSS'].get('partial') else None for s in a]),'heapMedianBytes':med([s.get('heap') for s in a])} for l in ('cold','warm','offline') if (a:=[s for s in ss if s['label']==l])}
 motion={n:[{'fps':m['renderedFPS'],'p95':m['drawIntervalStats'].get('p95'),'p99':m['drawIntervalStats'].get('p99'),'step':m['finalStep'],'allStep1':all(x==1 for x in m['steps']) and bool(m['steps']),'n':m['drawIntervalStats']['n']} for r in rows for m in r['motion'] if m['name']==n] for n in ('rotation','zoom')}
 scenarios=report.get('scenes',{});tests=scenarios.get('checks',[])
 gates={'nativeMacM4Evidence':native,'nineStartsComplete':len(ss)==9 and all(r['status']=='complete' for r in rows),
 'textureAndReliefWithinBudget':len(ss)==9 and all(s['baseMs']<=1500 and s['reliefMs']<=2000 and s['fullSubmitMs']<=2000 and s['beforeHandoff'] for s in ss),
 'visibleFullStartWithin2s':len(ss)==9 and all(vis(s) is not None and vis(s)<=2000 and (s['handoffVisible'] or {}).get('full') and (s['handoffVisible'] or {}).get('globeInteractive') and (s['handoffVisible'] or {}).get('buffer')==[1179,2556] for s in ss),
 'cacheWarmOffline':all(len([s for s in ss if s['label']==l and s['controlled'] and not s['serverCritical']])==3 for l in ('warm','offline')),
 'nineRestorePass':len(restored)==9 and all(r.get('status')=='complete' and r.get('pixelsEqual') and r.get('glError')==0 and r.get('triggerToSubmitMs',1e9)<=2000 for r in restored),
 'motionSamples':all(len(a)==3 and all(x['fps'] is not None and x['n']>=100 and x['step']==1 and x['allStep1'] for x in a) for a in motion.values()),
 'sceneChecks':not args.scene_only and len(tests)==14 and all(t['status']=='pass' for t in tests) and not scenarios.get('errors'),
 'fullSceneHumanApproval':False,'physicalIPhone':False,'metalGPUAllocations':False,'integrationRegression':False}
 return {'status':'software-diagnostic' if args.software else 'diagnostic-not-release-approval','build':args.variant,'gates':gates,'startup':start,'motion':motion,'scenes':tests,'targetedSoftwareOnly':args.scene_only,'note':'M14b derivative only. No M13 candidate, no approval. Run compare.py on the contemporaneous control and candidate reports; individual reports do not prove non-regression. Physical display presentation and GPU allocations not measured.'}

try:asyncio.run(main())
finally:
 save();srv.shutdown();srv.server_close();work.cleanup()
 result=summary();(root/'matrix.json').write_text(json.dumps(result,indent=2))
 lines=['# M14b — ' + args.variant + '',result['status'],'No Main changes / no activation.','## Gates']+['- '+k+': '+('PASS' if v else 'OPEN/FAIL') for k,v in result['gates'].items()]+['## Scenes']+['- '+x['name']+': '+x['status'] for x in result['scenes']]
 (root/'REPORT.md').write_text('\n'.join(lines)+'\n')
 archive=root.with_suffix('.zip')
 with zipfile.ZipFile(archive,'x',zipfile.ZIP_DEFLATED) as z:
  for f in root.rglob('*'):
   if f.is_file():z.write(f,f.relative_to(root))
 print('RESULT ZIP:',archive,flush=True)
 print(json.dumps(result['gates'],indent=2),flush=True)
