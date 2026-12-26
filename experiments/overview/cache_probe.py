"""Real-SW isolated test of exact packed HL with original-data fallback.
Never edits production JS, HTML or SW. One temporary loopback origin serves a
test-only overlay of those three files; browser routing does not intercept them.
"""
import asyncio, functools, http.server, json, os, pathlib, sys, threading
from urllib.parse import urlsplit
from patch_height import render
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tests'))
ASSET='img/hl6-2048-packed-experiment.webp'
assert (ROOT/ASSET).is_file()
SOURCE=render((ROOT/'js/fields.js').read_text())
query="new URLSearchParams(location.search).get('packedhl')==='1'"
assert SOURCE.count(query)==1
# Force the option on for this test-only origin, including offline navigation.
SOURCE=SOURCE.replace(query,'true')
HTML=(ROOT/'index.html').read_text().replace('</head>',f'<link rel="preload" href="{ASSET}" as="fetch" crossorigin fetchpriority="low">\n</head>')
SW=(ROOT/'sw.js').read_text()
a="const GLOBE_SHELL = ['img/fields_ids.json', 'img/fv4/blocks.json', 'img/fv4/base.webp', HL, 'img/ice6.webp'];"
assert SW.count(a)==1
SW=SW.replace(a,a.replace("HL, 'img/ice6.webp'","HL, 'img/ice6.webp', '"+ASSET+"'"))
a='hl6-2048|ice6)';assert SW.count(a)==1
SW=SW.replace(a,'hl6-2048|hl6-2048-packed-experiment|ice6)')
OVERLAY={'/':(HTML,'text/html'),'/index.html':(HTML,'text/html'),'/js/fields.js':(SOURCE,'text/javascript'),'/sw.js':(SW,'text/javascript')}
class Overlay(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        hit=OVERLAY.get(urlsplit(self.path).path)
        if not hit:return super().do_GET()
        s,mime=hit;data=s.encode('utf-8')
        self.send_response(200);self.send_header('Content-Type',mime+'; charset=utf-8');self.send_header('Content-Length',str(len(data)));self.end_headers();self.wfile.write(data)
HTTP=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Overlay,directory=str(ROOT)))
threading.Thread(target=HTTP.serve_forever,daemon=True).start()
BASE=os.environ['BASE']=f'http://127.0.0.1:{HTTP.server_port}/'
from visual_probe401 import INIT,until
from fields_memory401_browser import launch,install
from playwright.async_api import async_playwright
OUT=ROOT/'.baseline-out'/'overview-1-height-only'
OUT.mkdir(parents=True,exist_ok=True)
async def main():
    only_virgin=os.getenv('CASE')=='install-only'
    existing=OUT/'cache.json'
    report=json.loads(existing.read_text()) if only_virgin and existing.exists() else {}
    errors=[];http=[]
    baseline_path=ROOT/'.baseline-out'/'overview-1'/'baseline.json'
    ref=json.loads(baseline_path.read_text()) if baseline_path.exists() else None
    async with async_playwright() as p:
        opts=dict(headless=True,args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist','--no-sandbox'])
        if os.getenv('CHROME_PATH'):opts['executable_path']=os.environ['CHROME_PATH']
        b=await p.chromium.launch(**opts)
        async def open_context():
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='allow',is_mobile=True,has_touch=True)
            await c.add_init_script(INIT)
            await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            pg=await c.new_page()
            pg.on('pageerror',lambda e:errors.append(str(e)))
            pg.on('response',lambda r:http.append(r.url) if r.status>=400 and r.url.startswith(BASE) else None)
            return c,pg
        async def check(pg,label,require_sw=False,packed=True):
            r=await launch(pg,label,report)
            if ref:
                assert r['baseHash']==ref['baseHash'] and r['heightHash']==ref['heightHash'],r
            if require_sw:assert r['sw'],r
            assert ('w-hl-uploaded' in r['marks'])==packed,r
            # A fresh document gets its own marks, not the preceding launch.
            report['pageErrors']=errors[:];report['httpErrors']=http[:]
            (OUT/'cache.json').write_text(json.dumps(report,indent=2))
            assert not errors and not http,(errors,http)
            return r
        async def installed(pg):
            files=await install(pg)
            assert ASSET in files,files
            return files
        try:
            if not only_virgin:
                c,pg=await open_context()
                await check(pg,'cold')
                files=await installed(pg)
                print('Installed original fallback assets + packed HL',flush=True)
                await check(pg,'warm',require_sw=True)
                await c.set_offline(True)
                await check(pg,'offline',require_sw=True)
                # Original cached pair remains a valid fallback if packed missing.
                await pg.evaluate(f"async()=>{{const c=await caches.open('world-globe-3');await c.delete('{ASSET}');}}")
                await check(pg,'offline-missing-packed',require_sw=True,packed=False)
                await c.close()
            c,pg=await open_context()
            await pg.goto(BASE+'tests/fixtures/trips_main.json')
            await pg.evaluate("async()=>{await navigator.serviceWorker.register('/sw.js');await navigator.serviceWorker.ready}")
            await until(pg,"navigator.serviceWorker.controller",timeout=120000)
            assert await pg.evaluate(f"async()=>!!(await (await caches.open('world-globe-3')).match('/{ASSET}'))")
            await c.set_offline(True)
            await check(pg,'install-only-offline',require_sw=True)
            await c.close()
        finally:await b.close()
    report['pageErrors']=errors;report['httpErrors']=http
    (OUT/'cache.json').write_text(json.dumps(report,indent=2))
    assert not errors and not http,(errors,http)
    print('PACKED HL CACHE PASS',flush=True)
if __name__=='__main__':asyncio.run(main())
