"""M12 isolated actual browser A/B; native Mac set GPU=native and CHROME_PATH.
No production data. Fresh contexts and local origin, synthetic fixtures."""
import asyncio,os,sys,json,hashlib,statistics,math,http.server,threading,functools,time
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve()
assert (PREVIEW/'M12-PREVIEW.txt').exists()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start();BASE=f'http://127.0.0.1:{srv.server_port}/'
GPU=os.getenv('GPU','swiftshader');DPR=int(os.getenv('DPR','1'));ROUNDS=int(os.getenv('ROUNDS','1'))
MODE=os.getenv('MODE','pair');OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'browser-results.json')))
# Compare same baseline settings, including prior M11 adaptive selection.
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1'
F={'control':'','parallel':'&m12relief=1','cache':'&m12relief=1&m12cache=1&m12hydrate=1'}
M8=(ROOT/'experiments/m8/instrument.js').read_text()
OBS="""(()=>{window.__m12Long=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())__m12Long.push(e.duration)}).observe({type:'longtask',buffered:true})}catch{}})()"""
METRIC="""()=>{const f=_fields,gl=f.gl,g=_dbg.globe;
const marks=Object.fromEntries(performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)]));
const h=performance.getEntriesByName('w-m12-handoff').at(-1)?.detail;
const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
const ext=gl.getExtension('WEBGL_debug_renderer_info');return {marks,handoff:h??null,fcp,sw:!!navigator.serviceWorker.controller,ready:f.ready,relief:!!f.tHL,ice:f.iceOn,gl:gl.getError(),step:f.step,cpu:f.m10CPUUploads||0,stream:f.m11TransferStats,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),peakTexture:__m8Stats.peakBytes,frames:__visualFrames.slice(),long:__m12Long.slice(),assets:performance.getEntriesByType('resource').filter(e=>/base.webp|hl6-2048-packed/.test(e.name)).map(e=>({name:e.name.split('/').pop(),transfer:e.transferSize,end:e.responseEnd})),visible:document.elementFromPoint(g.cx,g.cy)?.id};}"""
def frames(xs):
    a=sorted(y-x for x,y in zip(xs,xs[1:]));return {'count':len(a),'p95':round(a[math.ceil(len(a)*.95)-1],1),'over50':sum(x>50 for x in a)} if a else {'count':0}
def brief(r):
    m=r['marks'];return {k:r[k] for k in ['sw','cpu','handoff']}|{'base':m.get('w-fields'),'relief':m.get('w-hl'),'end':m.get('w-end'),'fullBeforeEnd':m.get('w-hl',10**9)+400<=m.get('w-end',0),'hit':sum(k.startswith('w-m3-m12-cache-hit-') for k in m),'fallback':sum(k.startswith('w-m3-fallback-') for k in m),'frames':r['splashFrames']}
report={'mode':MODE,'gpu':GPU,'dpr':DPR,'rounds':ROUNDS,'rows':{}}
def save():OUT.write_text(json.dumps(report,indent=2))
async def main():
    async with async_playwright() as p:
        args=['--no-sandbox']
        if GPU=='swiftshader':args+=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
        variants={'pair':['control','cache'],'parallel':['parallel'],'all':['control','parallel','cache'],'hint':['cache'],'cache':['cache']}.get(MODE,['cache'])
        for index in range(ROUNDS):
            for variant in (variants if index%2==0 else variants[::-1]):
                label=f'{variant}-{index+1}';row=report['rows'][label]={}
                b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=args)
                c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='allow',is_mobile=True,has_touch=True)
                await c.add_init_script(INIT+';'+OBS+';'+M8)
                await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
                errors=[]
                async def page():
                    pg=await c.new_page();pg.on('pageerror',lambda e:errors.append(str(e)));return pg
                pg=await page()
                async def launch(name,sw=None,hashes=False):
                    print('START',label,name,flush=True);await pg.goto(BASE+Q+F[variant],wait_until='domcontentloaded',timeout=90000)
                    await until(pg,"window._fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
                    r=await pg.evaluate(METRIC);m=r['marks'];r['splashFrames']=frames([x for x in r.pop('frames') if (r.get('fcp') or 0)<=x<=m['w-end']]);r['longCount']=len(r.pop('long'));r['pageErrors']=errors[:];r['nominalEnd']=r['handoff']['plannedEnd'] if r['handoff'] else (r['fcp']+3500 if r.get('fcp') is not None else None);row[name]=r;save()
                    assert r['ready'] and r['relief'] and r['ice'] and not r['gl'] and r['visible']=='globe',r
                    if sw is not None:assert r['sw']==sw,(name,r['sw'])
                    if hashes:
                        h=await pg.evaluate(READBACK);assert not h['glErrors'],h
                        r.update(baseHash=hashlib.sha256(h['base'].encode()).hexdigest(),heightHash=hashlib.sha256(h['height'].encode()).hexdigest());save()
                    print('RESULT',label,name,json.dumps(brief(r)),flush=True);return r
                try:
                    # Actual first new document with no preinstalled cache.
                    if MODE!='hint':await launch('cold',hashes=True)
                    await pg.goto(BASE+'tests/fixtures/trips_main.json')
                    await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                    await until(pg,'navigator.serviceWorker.controller',timeout=120000)
                    # Installed but planar cache absent: validates exact fallback.
                    await pg.close();pg=await page()
                    await launch('installed-miss',True,hashes=True)
                    if variant=='cache':
                        start=time.monotonic();row['hydrate']=await pg.evaluate('window.__m12Hydrate()');row['hydrate']['ms']=round((time.monotonic()-start)*1000);save();print('HYDRATE',row['hydrate'],flush=True)
                    await pg.close();pg=await page()
                    await launch('repeat-new-document',True,hashes=True)
                    await pg.close();pg=await page();await c.set_offline(True)
                    await launch('offline',True,hashes=True)
                    if variant=='cache':
                        assert row['offline']['marks'].get('w-m3-m12-cache-hit-0') and row['offline']['marks'].get('w-m3-m12-cache-hit-1'),row['offline']
                        # Corrupt a single cached strip, verify exact fallback in real browser offline.
                        await pg.evaluate("""async()=>{const c=await caches.open('travel-lights-m12-base-planar-v1');const keys=await c.keys();const x=keys.find(k=>k.url.includes('/.m12-cache/1?'));if(!x)throw Error('missing fixture key');await c.put(x,new Response(new Uint8Array(64)));}""")
                        await pg.close();pg=await page();await launch('offline-corrupt',True,hashes=True)
                        if MODE=='hint':
                            assert await pg.evaluate("localStorage.getItem('world-m12-planar-v1-975d0716')===null")
                            await pg.close();pg=await page();r=await launch('offline-after-corrupt',True,hashes=True)
                            assert not any(k.startswith('w-m3-m12-cache-attempt') for k in r['marks'])

                    if MODE in ('pair','cache','parallel'):
                        # Same-tab navigation is a distinct case, not retained resume.
                        await launch('hard-navigation',True,hashes=False)
                finally:
                    await b.close();save()
    rows=[r for group in report['rows'].values() for r in group.values() if isinstance(r,dict) and 'baseHash'in r]
    report['exactAcrossRows']=len(rows)>0 and len({(r['baseHash'],r['heightHash']) for r in rows})==1
    report['allFullWithinIntro']=all(brief(r)['fullBeforeEnd'] for r in rows)
    report['promotion']='BLOCKED until native device A/B, all cold/warm/offline timing gates and full release QA pass'
    save()
try:asyncio.run(main())
finally:srv.shutdown()
