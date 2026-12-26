"""Actual Chromium comparison for M3. Temporary HTTP overlays only.

MODE=compare (M2 packed vs M3 early packed cold), MODE=cache (real SW), MODE=early.
REPS=2 alternates cold controls and candidates. No browser route on local assets.
"""
import asyncio, functools, hashlib, http.server, json, os, pathlib, sys, threading
from urllib.parse import urlsplit
from patch import ROOT,render,html
sys.path.insert(0,str(ROOT/'tests'))
ASSET='img/hl6-2048-packed-experiment.webp'
MODE=os.getenv('MODE','compare')
PACKED=os.getenv('PACKED','1')=='1'
DPR=int(os.getenv('DPR','1'))
PUMP=os.getenv('PUMP','0')=='1'
from hidden_pump import render_app,instrument_fields
OUT=ROOT/'.baseline-out'/'m3';OUT.mkdir(parents=True,exist_ok=True)
if PACKED:assert (ROOT/ASSET).is_file()
SOURCE=(ROOT/'js/fields.js').read_text();HTML=(ROOT/'index.html').read_text();SW=(ROOT/'sw.js').read_text()
if PACKED:
    a="const GLOBE_SHELL = ['img/fields_ids.json', 'img/fv4/blocks.json', 'img/fv4/base.webp', HL, 'img/ice6.webp'];"
    assert SW.count(a)==1;SW=SW.replace(a,a.replace("HL, 'img/ice6.webp'","HL, 'img/ice6.webp', '"+ASSET+"'"))
    a='hl6-2048|ice6)';assert SW.count(a)==1;SW=SW.replace(a,'hl6-2048|hl6-2048-packed-experiment|ice6)')
def overlay(early):
    js=render(SOURCE,early,PACKED)
    if PUMP:js=instrument_fields(js)
    if PACKED:
        a="new URLSearchParams(location.search).get('packedhl')==='1'";assert js.count(a)==1;js=js.replace(a,'true')
    page=html(HTML,early,PACKED)
    sw=SW
    if early:
        anchor="'js/fields-worker.js',"
        assert sw.count(anchor)==1
        sw=sw.replace(anchor,anchor+" 'js/fields-early-m3.js',")
    o={'/':(page,'text/html'),'/index.html':(page,'text/html'),'/js/fields.js':(js,'text/javascript'),'/sw.js':(sw,'text/javascript')}
    if early and PUMP:o['/js/app.js']=(render_app((ROOT/'js/app.js').read_text()),'text/javascript')
    if early:o['/js/fields-early-m3.js']=((ROOT/'experiments'/'early-start'/'early.js').read_text(),'text/javascript')
    return o
OVERLAY=overlay(True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        hit=OVERLAY.get(urlsplit(self.path).path)
        if not hit:return super().do_GET()
        s,mime=hit;data=s.encode('utf-8')
        self.send_response(200);self.send_header('Content-Type',mime+'; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
HTTP=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
threading.Thread(target=HTTP.serve_forever,daemon=True).start()
BASE=os.environ['BASE']=f'http://127.0.0.1:{HTTP.server_port}/'
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK,install
from playwright.async_api import async_playwright
REF=json.loads((ROOT/'experiments'/'overview'/'browser-results.json').read_text())['baseline']
TIMINGS=r"""()=>({fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null,marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)])),claimed:_fields.m3EarlyClaim??false,resources:performance.getEntriesByType('resource').filter(x=>/\/fv4\/base\.webp$|\/fv4\/blocks\.json$|\/fields_ids\.json$|hl6-2048|ice6|fields-worker\.js/.test(x.name)).map(x=>({url:x.name.split('/').pop(),start:Math.round(x.startTime),end:Math.round(x.responseEnd),transfer:x.transferSize,bytes:x.encodedBodySize})),canvas:document.elementFromPoint(_dbg.globe.cx,_dbg.globe.cy)?.id})"""
async def main():
    global OVERLAY
    report={}
    async with async_playwright() as p:
        opts=dict(headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        async def open_context(allow=True,break_worker=False):
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=DPR,service_workers='allow' if allow else 'block',is_mobile=True,has_touch=True)
            await c.add_init_script(INIT)
            if break_worker:
                # The first Worker constructor fails; actual Fields can create
                # its own original Worker. Test the capability fallback.
                await c.add_init_script("""(()=>{const W=window.Worker;let first=true;window.Worker=function(...a){if(first){first=false;throw Error('test early worker unavailable')}return new W(...a)};window.Worker.prototype=W.prototype;})()""")
            await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            pg=await c.new_page();err=[];http=[]
            pg.on('pageerror',lambda e:err.append(str(e)))
            pg.on('console',lambda m:err.append(m.text) if m.type=='error' and 'Content Security Policy' in m.text else None)
            pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
            return c,pg,err,http
        async def check(pg,label,early,err,http,require_sw=False,packed=PACKED,expect_claim=None,restore=False):
            print('START',label,flush=True)
            if not restore:await pg.goto(BASE,wait_until='domcontentloaded',timeout=90000)
            try:
                await until(pg,"_fields?.ready && _fields?.tHL && !document.querySelector('#splash') && _fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
            except Exception:
                detail=await pg.evaluate("""()=>{const f=window._fields,g=window._dbg?.globe;return {ok:f?.ok,ready:f?.ready,height:!!f?.tHL,hlSettled:f?.hlSettled,ice:f?.iceOn,gen:f?.gen,baseGen:f?.baseGen,restored:f?.restoredN,lost:f?.lost,jobs:f?.jobs?.map(j=>[j.type,j.i,j.parts.length]),lastErr:f?.lastErr,dirty:g?.dirty,marks:Object.fromEntries(performance.getEntriesByType('mark').filter(x=>x.name.startsWith('w-')).map(x=>[x.name,Math.round(x.startTime)]))}}""")
                report[label]={'failure':detail,'pageErrors':err[:],'httpErrors':http[:]}
                (OUT/(f'{MODE}-{DPR}'+('-pump' if PUMP else '')+'.json')).write_text(json.dumps(report,indent=2))
                print('TIMEOUT',label,json.dumps(detail),flush=True)
                raise
            r=await pg.evaluate(TIMINGS)
            h=await pg.evaluate(READBACK)
            r['baseHash']=hashlib.sha256(h['base'].encode()).hexdigest();r['heightHash']=hashlib.sha256(h['height'].encode()).hexdigest()
            for k in ('sw','bootStrips','ready','ice','glErrors','gen','baseGen'):r[k]=h[k]
            r['pageErrors']=err[:];r['httpErrors']=http[:]
            report[label]=r
            (OUT/(f'{MODE}-{DPR}'+('-pump' if PUMP else '')+'.json')).write_text(json.dumps(report,indent=2))
            print('RESULT',label,json.dumps(r),flush=True)
            assert r['baseHash']==REF['baseHash'] and r['heightHash']==REF['heightHash'],r
            assert r['ready'] and r['ice'] and r['canvas']=='globe' and not r['glErrors'] and not err and not http,r
            assert ('w-hl-uploaded' in r['marks'])==packed,r
            if require_sw:assert r['sw'],r
            if expect_claim is None:expect_claim=early
            assert r['claimed']==expect_claim,r
            if expect_claim and not restore:
                assert all('w-m3-'+k in r['marks'] for k in ('early','claim','post-0','post-1','decode-0','decode-1','take-0','take-1')),r
                assert not any('w-m3-fallback-' in k for k in r['marks']),r
            if not restore:
                for a in ('base.webp','blocks.json','fields_ids.json'):
                    assert len([x for x in r['resources'] if x['url']==a])==1,(a,r['resources'])
            return r
        try:
            if MODE in ('compare','early'):
                for j in range(int(os.getenv('REPS','1'))):
                    order=[False,True] if j%2==0 else [True,False]
                    if MODE=='early':order=[True]
                    for early in order:
                        OVERLAY=overlay(early)
                        c,pg,err,http=await open_context(False)
                        await check(pg,('m3' if early else 'm2')+f'-cold-{j+1}',early,err,http)
                        await c.close()
            elif MODE=='cache':
                c,pg,err,http=await open_context()
                await check(pg,'cold',True,err,http);files=await install(pg)
                if PACKED:assert ASSET in files
                await check(pg,'repeat',True,err,http,require_sw=True)
                await c.set_offline(True)
                await check(pg,'offline',True,err,http,require_sw=True)
                await c.close()
                c,pg,err,http=await open_context()
                await pg.goto(BASE+'tests/fixtures/trips_main.json')
                await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                await until(pg,"navigator.serviceWorker.controller",timeout=120000)
                await c.set_offline(True)
                await check(pg,'install-only-offline',True,err,http,require_sw=True)
                await c.close()
            elif MODE=='missing-packed':
                assert PACKED
                c,pg,err,http=await open_context()
                await pg.goto(BASE+'tests/fixtures/trips_main.json')
                await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
                await until(pg,"navigator.serviceWorker.controller",timeout=120000)
                removed=await pg.evaluate(f"async()=>await (await caches.open('world-globe-3')).delete('/{ASSET}')")
                assert removed,'packed resource absent before injection'
                await c.set_offline(True)
                await check(pg,'offline-missing-packed',True,err,http,require_sw=True,packed=False)
                await c.close()
            elif MODE=='fallback':
                c,pg,err,http=await open_context(False,True)
                await check(pg,'early-worker-unavailable',True,err,http,expect_claim=False)
                await c.close()
            elif MODE=='restore':
                c,pg,err,http=await open_context(False)
                await check(pg,'before-context-loss',True,err,http)
                await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('extension missing');__lc.loseContext();}")
                await until(pg,"_fields.lost && !_fields.ok && _fields.gl.isContextLost()",timeout=15000)
                await pg.evaluate("()=>__lc.restoreContext()")
                await until(pg,"_fields.restoredN>0 && !_fields.gl.isContextLost()",timeout=120000)
                await check(pg,'after-context-restore',True,err,http,expect_claim=False,restore=True)
                await c.close()
            elif MODE=='skip':
                c,pg,err,http=await open_context(False)
                async def hold(route):
                    await asyncio.sleep(4.5)
                    await route.continue_()
                await c.route('**/img/fv4/base.webp*',hold)
                await pg.goto(BASE,wait_until='domcontentloaded',timeout=90000)
                await until(pg,"window._dbg && document.querySelector('#splash') && performance.getEntriesByName('w-go').length",timeout=90000)
                await pg.evaluate("()=>document.querySelector('#splash')?.click()")
                await until(pg,"!document.querySelector('#splash') && !document.documentElement.classList.contains('still-wait-surface') && !document.body.classList.contains('intro')",timeout=90000)
                state=await pg.evaluate("()=>({visible:getComputedStyle(document.querySelector('#globe')).visibility,controls:['#topbar','#sheet','#tiles'].map(s=>+getComputedStyle(document.querySelector(s)).opacity)})")
                assert state['visible']=='visible',state
                report['skipHandoff']=state
                await check(pg,'skip-then-ready',True,err,http,restore=True,expect_claim=True)
                await c.close()
            else:raise ValueError(MODE)
        finally:await b.close()
    print('M3 PROBE PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
