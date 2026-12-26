"""Actual local app, M11 isolated. No production user data. Software GPU timings are diagnostics."""
import asyncio,os,sys,json,hashlib,statistics,math,time,http.server,threading,functools
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve();assert (PREVIEW/'M11-PREVIEW.txt').is_file()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
REF=json.loads((ROOT/'experiments/overview/browser-results.json').read_text())['baseline']
OUT=ROOT/'.baseline-out'/'m11';OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
MODE=os.getenv('MODE','screen');DPR=int(os.getenv('DPR','1'));GPU=os.getenv('GPU','swiftshader');CANDIDATE=os.getenv('CANDIDATE','stream-pump')
FLAGS={'control':'','m10':'&m10cpu=1&m10relief=1','stream':'&m11stream=1','pump':'&m11pump=1','stream-pump':'&m11stream=1&m11pump=1','adaptive':'&m11stream=1&m11adaptive=1'}
M8=(ROOT/'experiments/m8/instrument.js').read_text()
INSTRUMENT="""(()=>{performance.mark('m10-init-script');window.__m10Long=[];
try{new PerformanceObserver(l=>{for(const e of l.getEntries())__m10Long.push([Math.round(e.startTime),Math.round(e.duration)])}).observe({type:'longtask',buffered:true})}catch{}
})()"""
TIMING="""()=>{const f=_fields,g=_dbg.globe,gl=f.gl,nav=performance.getEntriesByType('navigation')[0];
 const marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)]));
 const ext=gl.getExtension('WEBGL_debug_renderer_info');
 return {marks,nav:nav.toJSON(),fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime,
 sw:!!navigator.serviceWorker.controller,ready:f.ready,ice:f.iceOn,step:f.step,gl:gl.getError(),worldStarted:window.worldStarted,
 canvas:document.elementFromPoint(g.cx,g.cy)?.id,cpuUploads:f.m10CPUUploads||0,bootStrips:f.bootStrips||0,
 bootTasks:performance.getEntriesByName('w-m11-boot-task').length,streamStats:f.m11TransferStats??f.m11Stats?.(),streamUploads:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('w-m11-upload-')).length,
 estimatedPeakTextureBytes:__m8Stats.peakBytes,estimatedFinalTextureBytes:__m8Stats.textureBytes,
 frames:__visualFrames.slice(),long:__m10Long.slice(),
 renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),
 resources:performance.getEntriesByType('resource').filter(e=>/base.webp|hl6-2048-packed|borders-lo/.test(e.name)).map(e=>({path:e.name.split('/').pop(),transfer:e.transferSize,start:e.startTime,end:e.responseEnd}))}
}"""
POSES="""async()=>{const f=_fields,g=_dbg.globe,gl=f.gl;_dbg.ui.touched=true;_stepProbe.done=true;f.setStep(1);f.hlT0=-1e9;
 const out=[];for(const [lon,lat] of [[15,45],[-75,25],[150,-10]]){
   g.k=1;g.lon0=lon;g.lat0=lat;g.moving=false;g.interacting=false;g.dirty=true;g.render();
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,b=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,b);
   out.push({lon,lat,w,h,nonzero:b.some(x=>x!==0),error:gl.getError(),bytes:crypto.subtle.digest('SHA-256',b)});
 }for(const r of out)r.hash=Array.from(new Uint8Array(await r.bytes)).map(x=>x.toString(16).padStart(2,'0')).join('');return out.map(({bytes,...r})=>r);
}"""
def stats(frames):
    a=sorted(y-x for x,y in zip(frames,frames[1:]));n=len(a)
    return {'n':n,'p95':round(a[math.ceil(n*.95)-1],1),'max':round(a[-1],1),'over50':sum(x>50 for x in a)} if n else {'n':0}
async def main():
    report={}
    def save(): (OUT/f'{MODE}-{CANDIDATE}-{DPR}.json').write_text(json.dumps(report,indent=2))
    async with async_playwright() as p:
        args=['--no-sandbox']
        if GPU=='swiftshader':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
        async def run(label,variant,installed=False,fault=False):
            b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='allow' if installed else 'block',is_mobile=True,has_touch=True)
            await c.add_init_script(INIT+';'+INSTRUMENT+';'+M8)
            await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            if fault:
                worker=(PREVIEW/'js/fields-worker.js').read_text()
                if fault=='partial':worker=worker.replace("if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');\n        ctx.drawImage", "if(m11stream&&y===512)throw Error('M11 forced partial');\n        if(m11stream&&cancelled.has(id))throw Error('M11 cancelled');\n        ctx.drawImage",1);assert 'M11 forced partial' in worker
                else:worker=worker.replace('if(m10cpu){','if(m10cpu){throw Error("forced M10 unsupported");',1)
                await c.route('**/js/fields-worker.js',lambda r:r.fulfill(body=worker,content_type='application/javascript'))
            errors=[];http=[]
            async def page():
                pg=await c.new_page()
                pg.on('pageerror',lambda e:errors.append(str(e)))
                pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
                return pg
            pg=await page()
            query='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0'+FLAGS[variant]
            row=report[label]={'variant':variant,'fault':fault};save()
            async def launch(name,hashes=False,require_sw=False):
                print('START',label,name,flush=True)
                await pg.goto(BASE+query,wait_until='domcontentloaded',timeout=90000)
                await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
                r=await pg.evaluate(TIMING);row[name]=r;save();m=r['marks']
                frames=r.pop('frames');r['splashFrames']=stats([x for x in frames if r.get('fcp',0)<=x<=m['w-end']])
                assert r['ready'] and r['ice'] and r['worldStarted'] and r['canvas']=='globe' and not r['gl'],r
                if require_sw:assert r['sw'],r
                if variant in ('stream','stream-pump','m10'):assert r['cpuUploads']==(2 if fault=='partial' else 0 if fault else 8),r
                if variant=='adaptive':
                    assert r['cpuUploads']==(0 if installed else 8),r
                    assert ('w-m3-m11-route-original' if installed else 'w-m3-m11-route-stream') in m,r
                if 'stream' in variant and not fault:assert r['streamUploads']==8 and r['streamStats']['peak']<=2 and r['streamStats']['held']==0,r
                if fault:assert 'w-m3-fallback-0' in m and 'w-m3-fallback-1' in m,r
                print('TIMING',label,name,json.dumps({'init':m['m10-init-script'],'app':m.get('w-app'),'base':m['w-fields'],'hl':m['w-hl'],'intro':m['w-end'],'cpu':r['cpuUploads'],'boot':r['bootStrips'],'tasks':r['bootTasks'],'stream':r.get('streamStats'),'uploads':r['streamUploads'],'peaktextureMiB':round(r['estimatedPeakTextureBytes']/1048576,2),'splash':r['splashFrames']}),flush=True);save()
                if hashes:
                    h=await pg.evaluate(READBACK)
                    for k in ('base','height'):
                        r[k+'Hash']=hashlib.sha256(h[k].encode()).hexdigest();assert r[k+'Hash']==REF[k+'Hash'],h
                    assert not h['glErrors'],h
                    r['poses']=await pg.evaluate(POSES)
                    assert all(x['nonzero'] and not x['error'] for x in r['poses']),r
                    save()
                return r
            try:
                if installed:
                    await pg.goto(BASE+'tests/fixtures/trips_main.json')
                    await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                    await until(pg,'navigator.serviceWorker.controller',timeout=120000)
                    await launch('installed-first',require_sw=True)
                    if MODE!='adaptive':await launch('same-tab',require_sw=True)
                    await pg.close();pg=await page();await c.set_offline(True)
                    r=await launch('offline',hashes=True,require_sw=True)
                    assert all(x['transfer']==0 for x in r['resources']),r
                    if MODE=='adaptive':
                        # Simulated retained PWA: no new document, no restart of the base pipeline.
                        cdp=await c.new_cdp_session(pg);initial=await pg.evaluate("()=>{window.__m11ResumeToken={};return {origin:performance.timeOrigin,n:performance.getEntriesByType('resource').filter(e=>e.name.includes('base.webp')).length}}")
                        await cdp.send('Page.setWebLifecycleState',{'state':'frozen'});await asyncio.sleep(.35);t=time.monotonic();await cdp.send('Page.setWebLifecycleState',{'state':'active'})
                        after=await pg.evaluate("()=>({origin:performance.timeOrigin,n:performance.getEntriesByType('resource').filter(e=>e.name.includes('base.webp')).length,token:!!window.__m11ResumeToken,ready:_fields.ready,relief:!!_fields.tHL,gl:_fields.gl.getError()})")
                        row['resume']={**after,'elapsedMs':round((time.monotonic()-t)*1000),'before':initial};assert initial['origin']==after['origin'] and initial['n']==after['n'] and after['token'] and after['ready'] and after['relief'] and not after['gl'],row['resume'];await cdp.detach();save();print('RESUME',row['resume'],flush=True)
                    if variant!='control':
                        await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('missing loss extension');__lc.loseContext()}")
                        await until(pg,'_fields.lost',timeout=20000);await pg.evaluate('()=>__lc.restoreContext()')
                        await until(pg,'_fields.ready&&_fields.tHL&&_fields.iceOn&&_fields.restoredN>0&&_fields.baseGen.every(x=>x===_fields.gen)',timeout=120000)
                        h=await pg.evaluate(READBACK);row['restore']={k:hashlib.sha256(h[k].encode()).hexdigest() for k in ('base','height')}
                        assert row['restore']['base']==REF['baseHash'] and row['restore']['height']==REF['heightHash'] and not h['glErrors'],h;save()
                else:
                    initial=await launch('cold',hashes=True)
                    if MODE=='mask':
                        # Change only a local in-memory fixture style; do not write user storage.
                        before=await pg.evaluate("""()=>{const g=_dbg.globe,f=_fields;const item=[...g.styles].find(([id,style])=>['visited','lived','wish'].includes(style));if(!item)throw Error('fixture has no styles');window.__m10OriginalStyles=g.styles;g.styles=new Map(g.styles);g.styles.set(item[0],item[1]==='wish'?'visited':'wish');const gen=f.gen;g.dirty=true;g.render();return {gen,key:String(item[0]),from:item[1],to:g.styles.get(item[0])}}""")
                        await until(pg,"_fields.baseGen.every(x=>x===_fields.gen)&&_fields.ready",timeout=120000)
                        assert await pg.evaluate("()=>_fields.gen")>before['gen'],before
                        h=await pg.evaluate(READBACK);newBase=hashlib.sha256(h['base'].encode()).hexdigest();assert newBase!=initial['baseHash'] and not h['glErrors'],h
                        await pg.evaluate("()=>{const g=_dbg.globe;g.styles=window.__m10OriginalStyles;g.dirty=true;g.render()}")
                        await until(pg,"_fields.baseGen.every(x=>x===_fields.gen)&&_fields.ready",timeout=120000)
                        h=await pg.evaluate(READBACK);back=hashlib.sha256(h['base'].encode()).hexdigest()
                        assert back==initial['baseHash'] and not h['glErrors'],h
                        row['mask']={'change':before,'before':initial['baseHash'],'changed':newBase,'reverted':back,'scratch':await pg.evaluate('()=>!!_fields.tScr')};save()
                        print('MASK',row['mask'],flush=True)
                assert not errors and not http,(errors,http)
                row['pageErrors']=errors;row['httpErrors']=http;save()
            finally:await b.close()
        if MODE=='screen':
            for label,v in [('A1','control'),('STREAM','stream'),('PUMP','pump'),('BOTH','stream-pump'),('A2','control')]:
                try:await run(label,v)
                except Exception as e:
                    report[label]['failure']=str(e)[:800];save();print('FAIL',label,str(e)[:200],flush=True)
                    if v=='control':raise
        elif MODE=='pair':
            for label,v in [('A1','control'),('B1',CANDIDATE),('B2',CANDIDATE),('A2','control')]:await run(label,v,installed=True)
        elif MODE=='cold':
            for label,v in [('A1','control'),('B1',CANDIDATE),('B2',CANDIDATE),('A2','control')]:await run(label,v)
        elif MODE=='fault':await run('fallback','stream-pump',fault=True)
        elif MODE=='mask':await run('mask','stream-pump')
        elif MODE=='partial':await run('partial','stream-pump',fault='partial')
        elif MODE=='adaptive':
            await run('cold','adaptive');await run('installed','adaptive',installed=True)
        elif MODE=='confirm':
            for label,v in [('A1','m10'),('B1','stream'),('B2','stream'),('A2','m10')]:await run(label,v)
        else:raise ValueError(MODE)
    save()
if __name__=='__main__':
    try:asyncio.run(main())
    finally:srv.shutdown()
