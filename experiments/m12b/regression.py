"""Focused real-app safety checks for M12b first-frame/cold prewarm.
Synthetic fixture on loopback only; actual native device gates still required."""
import asyncio,os,sys,json,hashlib,http.server,threading,functools
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[2];PREVIEW=Path(sys.argv[1]).resolve()
assert (PREVIEW/'M12B-PREVIEW.txt').exists()
sys.path.insert(0,str(ROOT/'tests'))
from visual_probe401 import INIT,until
from fields_memory401_browser import READBACK
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PREVIEW)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{srv.server_port}/'
Q='?demo=1&m4visual=1&m6visual=C&m7early=1&m8perf=1&m8ocean=1&m9shader=0&m11stream=1&m11adaptive=1&m11pump=1&m11sky=1&m10visual=1&m12relief=1&m12frame=1&m12coldnative=1&m12prewarm=1'
OUT=Path(os.getenv('OUT',str(Path(__file__).parent/'regression-results.json')))
results={}
MODE=os.getenv('MODE','all')
def save():OUT.write_text(json.dumps(results,indent=2))
async def read(pg):
    h=await pg.evaluate(READBACK);assert not h['glErrors'],h
    return {x:hashlib.sha256(h[x].encode()).hexdigest() for x in ['base','height']}
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(headless=True,executable_path=os.getenv('CHROME_PATH','/tmp/chromium'),args=['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        async def context(extra=''):
            c=await b.new_context(viewport={'width':393,'height':852},device_scale_factor=1,service_workers='block',is_mobile=True,has_touch=True)
            await c.add_init_script(INIT+';'+extra);await c.route(lambda u:not u.startswith(BASE),lambda r:r.abort())
            pg=await c.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));return c,pg,errors
        try:
            c,pg,err=await context()
            await pg.goto(BASE+Q,wait_until='domcontentloaded')
            await until(pg,"_fields?.ready&&_fields.tHL&&!document.querySelector('#splash')&&_fields.baseGen.every(x=>x===_fields.gen)",timeout=120000)
            r=await pg.evaluate("""()=>({initCount:performance.getEntriesByName('w-fields0').length,gate:!!_dbg.globe._m12FrameGate,hidden:document.documentElement.classList.contains('still-wait-surface'),visible:document.getElementById('globe').style.visibility!=='hidden',firstFrame:performance.getEntriesByName('w-m12b-ready-frame').at(-1)?.detail??null,gl:_fields.gl.getError()})""")
            assert r['initCount']==1 and not r['gate'] and not r['hidden'] and r['visible'] and r['gl']==0 and not err,r
            first=await read(pg);r['hashes']=first;results['first']=r;save()
            if MODE!='restore':
                # Deep zoom through the existing renderer. No new rendering technique.
                zoom=await pg.evaluate("""async()=>{const g=_dbg.globe,f=_fields;_dbg.ui.touched=true;const k=g.k,lon=g.lon0,lat=g.lat0;
                  const out=[];for(const z of [2,5,10,1]){g.k=z;g.lon0=15+z;g.lat0=45;g.dirty=true;g.render();out.push({z,ok:f.ok,ready:f.ready,err:f.gl.getError(),gate:!!g._m12FrameGate});}
                  g.k=k;g.lon0=lon;g.lat0=lat;g.dirty=true;g.render();return out;}""")
                assert all(x['ok'] and x['ready'] and not x['err'] and not x['gate'] for x in zoom),zoom
                results['zoom']=zoom;save()
            print('START context loss',flush=True)
            await pg.evaluate("()=>{window.__lc=_fields.gl.getExtension('WEBGL_lose_context');if(!__lc)throw Error('missing lose context');__lc.loseContext()}")
            await until(pg,"_fields.lost&&!_fields.ok&&_fields.gl.isContextLost()",timeout=20000)
            print('LOST confirmed',flush=True);await asyncio.sleep(.25)
            await pg.evaluate("()=>__lc.restoreContext()")
            print('RESTORE requested',flush=True)
            await until(pg,"_fields.ready&&_fields.tHL&&_fields.iceOn&&_fields.restoredN>0&&_fields.baseGen.every(x=>x===_fields.gen)",timeout=45000)
            restored=await read(pg);assert restored==first and not err,(restored,first,err)
            results['contextRestore']={'exact':True,'hashes':restored,'errors':err};save();await c.close()
            print('PASS context restore + no residual gate',flush=True)
            if MODE=='restore':return
            c,pg,err=await context()
            # Inject a controlled local delay to guarantee the hidden wait state.
            async def slow_base(route):
                await asyncio.sleep(3.2);await route.continue_()
            await c.route('**/img/fv4/base.webp',slow_base)
            # Click as soon as the actual still-intro waits for fields.
            await pg.goto(BASE+Q,wait_until='domcontentloaded')
            await until(pg,"document.querySelector('#splash')&&document.documentElement.classList.contains('still-wait-surface')",timeout=20000)
            await pg.evaluate("()=>document.querySelector('#splash').click()")
            await until(pg,"!document.querySelector('#splash')&&_fields.ready&&_fields.tHL",timeout=120000)
            r=await pg.evaluate("""()=>({gate:!!_dbg.globe._m12FrameGate,hidden:document.documentElement.classList.contains('still-wait-surface'),visible:document.getElementById('globe').style.visibility!=='hidden',skipMark:performance.getEntriesByName('w-intro-surface-skipped').length,gl:_fields.gl.getError()})""")
            assert not r['gate'] and not r['hidden'] and r['visible'] and r['skipMark'] and r['gl']==0 and not err,r
            results['skip']=r;save();await c.close();print('PASS skip',flush=True)
            # Force lack of WebGL on a synthetic isolated page; preserve fallback
            # rather than leaving a hidden scene or blocked UI after prewarm.
            c,pg,err=await context("""(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type==='webgl'||type==='experimental-webgl'||type==='webgl2')return null;return orig.call(this,type,...args)}})()""")
            await pg.goto(BASE+Q,wait_until='domcontentloaded')
            await until(pg,"window.worldStarted&&!document.querySelector('#splash')",timeout=120000)
            r=await pg.evaluate("""()=>({ok:!!_fields.ok,gate:!!_dbg.globe._m12FrameGate,hidden:document.documentElement.classList.contains('still-wait-surface'),visible:document.getElementById('globe').style.visibility!=='hidden',worldStarted:!!window.worldStarted})""")
            assert not r['ok'] and not r['gate'] and not r['hidden'] and r['visible'] and r['worldStarted'] and not err,r
            results['unsupportedWebGL']=r;save();await c.close();print('PASS WebGL fallback',flush=True)
        finally:await b.close()
try:asyncio.run(main())
finally:srv.shutdown();save()
